"""
Copy the Superset metadata database to another database.

Started by POST /api/v1/cx/migrate (CX -> BI Studio -> Metadata Connection ->
"Copy data & switch") as a detached process:

    python /app/cx_migrate.py <job.json>

Steps:
  1. Check the target. Refuse if it already holds BI content, unless the job
     says "replace".
  2. Run "superset db upgrade" against the target. Same Superset version, so
     the target gets exactly the same tables as the source.
  3. Copy every table in foreign-key order, keeping the primary keys, so the
     chart / dashboard IDs CX refers to stay valid. Done in one transaction on
     the target: a failure leaves no partial data.
  4. PostgreSQL: move the ID sequences past the copied rows. Compare row counts.

The source database is only read. Switching Superset over is done afterwards
by CX (normal Save & Apply), only when this job reports "done".
Progress (no passwords) goes to the status file given in the job.
"""
import json
import os
import subprocess
import sys
import time
import traceback
import uuid

from sqlalchemy import MetaData, create_engine, func, inspect, select, text
from sqlalchemy import types as satypes

try:
    from sqlalchemy.dialects.postgresql import UUID as PG_UUID
except ImportError:  # pragma: no cover
    PG_UUID = ()

BATCH = 1000
STATE = {}
STATUS_FILE = None
CONTENT_TABLES = ("dbs", "tables", "slices", "dashboards")


def save(**kw):
    STATE.update(kw)
    STATE["updatedAt"] = time.time()
    if not STATUS_FILE:
        return
    tmp = f"{STATUS_FILE}.tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(STATE, fh, default=str)
    os.replace(tmp, STATUS_FILE)


class Stop(Exception):
    """Expected failure with a message for the user."""


def q(engine, name):
    """Quote an identifier for the given engine (names come from reflection)."""
    return engine.dialect.identifier_preparer.quote(name)


def count_rows(conn, table):
    return int(conn.execute(select(func.count()).select_from(table)).scalar() or 0)


# ── value conversion between PostgreSQL and MySQL ─────────────────────────
def _uuid_to_bytes(v):
    if isinstance(v, uuid.UUID):
        return v.bytes
    if isinstance(v, str) and len(v) in (32, 36):
        try:
            return uuid.UUID(v).bytes
        except ValueError:
            return v
    if isinstance(v, memoryview):
        return bytes(v)
    return v


def _uuid_to_str(v):
    if isinstance(v, memoryview):
        v = bytes(v)
    if isinstance(v, (bytes, bytearray)) and len(v) == 16:
        return str(uuid.UUID(bytes=bytes(v)))
    if isinstance(v, uuid.UUID):
        return str(v)
    return v


def _to_bool(v):
    return None if v is None else bool(v)


def _identity(v):
    return bytes(v) if isinstance(v, memoryview) else v


def converter(coltype):
    """Function that adapts a source value to the target column type."""
    if PG_UUID and isinstance(coltype, PG_UUID):
        return _uuid_to_str
    uuid_type = getattr(satypes, "Uuid", None)  # SQLAlchemy 2
    if uuid_type is not None and isinstance(coltype, uuid_type):
        return _uuid_to_str
    if isinstance(coltype, satypes.Boolean):
        return _to_bool
    if isinstance(coltype, (satypes.BINARY, satypes.VARBINARY)) and getattr(coltype, "length", None) == 16:
        return _uuid_to_bytes
    return _identity


# ── steps ─────────────────────────────────────────────────────────────────
def check_target(dst, replace):
    names = set(inspect(dst).get_table_names())
    if not names & set(CONTENT_TABLES):
        return
    with dst.connect() as conn:
        meta = MetaData()
        meta.reflect(bind=conn, only=[t for t in CONTENT_TABLES if t in names])
        counts = {t: count_rows(conn, meta.tables[t]) for t in CONTENT_TABLES if t in meta.tables}
    if any(counts.values()) and not replace:
        label = {"dbs": "connections", "tables": "datasets", "slices": "charts", "dashboards": "dashboards"}
        found = ", ".join(f"{n} {label[t]}" for t, n in counts.items() if n)
        raise Stop(
            f"The target database already contains BI data ({found}). Choose an empty database, "
            "or tick \"Replace the BI data in the target database\"."
        )


def upgrade_target(job):
    """superset db upgrade with the target as metadata DB (see CX_META_OVERRIDE_FILE in superset_config.py)."""
    override = os.path.join(job["state_dir"], f"cx_migrate_target_{os.getpid()}.json")
    with open(override, "w", encoding="utf-8") as fh:
        json.dump({"hash": None, "metaDb": job["target"], "cache": {"engine": "none"}}, fh)
    os.chmod(override, 0o600)
    exe = os.path.join(os.path.dirname(sys.executable), "superset")
    try:
        res = subprocess.run(  # noqa: S603
            [exe if os.path.exists(exe) else "superset", "db", "upgrade"],
            env=dict(os.environ, CX_META_OVERRIDE_FILE=override),
            capture_output=True, text=True, timeout=3600,
        )
    finally:
        try:
            os.remove(override)
        except OSError:
            pass
    if res.returncode != 0:
        tail = "\n".join((res.stderr or res.stdout or "").strip().splitlines()[-6:])
        raise Stop(f"Could not create the BI tables in the target database:\n{tail}")


def alembic_version(engine):
    with engine.connect() as conn:
        try:
            return conn.execute(text("select version_num from alembic_version")).scalar()
        except Exception:  # noqa: BLE001
            return None


def fix_sequences(conn, engine, tables):
    """
    PostgreSQL: move every ID sequence past the highest ID in its table.

    Superset's own tables use SERIAL columns (found with pg_get_serial_sequence),
    but the Flask-AppBuilder security tables (ab_user, ab_permission_view, ...)
    use a separate Sequence("<table>_id_seq") that is not linked to the column,
    so that name is checked too. Sequences are only moved forward.
    Returns [(sequence, new_value)] for the ones changed.
    """
    existing = {
        r[0] for r in conn.execute(text("select sequence_name from information_schema.sequences where sequence_schema = current_schema()"))
    }
    changed = []
    for t in tables:
        for c in t.primary_key.columns:
            if not isinstance(c.type, satypes.Integer):
                continue
            seq = conn.execute(text("select pg_get_serial_sequence(:t, :c)"), {"t": q(engine, t.name), "c": c.name}).scalar()
            if not seq and f"{t.name}_{c.name}_seq" in existing:
                seq = q(engine, f"{t.name}_{c.name}_seq")
            if not seq:
                continue
            top = conn.execute(text(f"select max({q(engine, c.name)}) from {q(engine, t.name)}")).scalar()
            if top is None:
                continue
            last, called = conn.execute(text(f"select last_value, is_called from {seq}")).one()
            if int(top) > int(last) or (int(top) == int(last) and not called):
                conn.execute(text("select setval(:s, :v, true)"), {"s": seq, "v": int(top)})
                changed.append((seq, int(top)))
    return changed


def repair_sequences(uri):
    """python cx_migrate.py --fix-sequences [uri]: repair a metadata DB copied by an older version."""
    engine = create_engine(uri)
    if engine.dialect.name != "postgresql":
        print("Only needed for PostgreSQL.")
        return
    meta = MetaData()
    meta.reflect(bind=engine)
    with engine.begin() as conn:
        changed = fix_sequences(conn, engine, meta.sorted_tables)
    for seq, v in changed:
        print(f"{seq} -> {v}")
    print(f"{len(changed)} sequence(s) fixed.")


def copy_all(src, dst, skip):
    smeta, dmeta = MetaData(), MetaData()
    smeta.reflect(bind=src)
    dmeta.reflect(bind=dst)
    tables = [t for t in dmeta.sorted_tables if t.name != "alembic_version" and t.name in smeta.tables]

    with src.connect() as sconn:
        plan = []
        for t in tables:
            rows = 0 if t.name in skip else count_rows(sconn, smeta.tables[t.name])
            plan.append({"name": t.name, "rows": rows, "copied": 0, "skipped": t.name in skip})
    save(step="Copying data", tables=plan, totalRows=sum(p["rows"] for p in plan), copiedRows=0)

    mysql = dst.dialect.name == "mysql"
    copied_total = 0
    with dst.begin() as dconn:
        if mysql:
            dconn.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        # Empty the target first (rows added by migrations, or "replace").
        for t in reversed(tables):
            dconn.execute(t.delete())

        for entry, t in zip(plan, tables):
            if entry["skipped"]:
                continue
            st = smeta.tables[t.name]
            cols = [c.name for c in t.columns if c.name in st.c]
            conv = [converter(t.c[c].type) for c in cols]
            query = select(*[st.c[c] for c in cols])
            if st.primary_key.columns:
                query = query.order_by(*st.primary_key.columns)
            save(step=f"Copying {t.name}")
            with src.connect() as sconn:
                result = sconn.execution_options(stream_results=True).execute(query)
                while True:
                    rows = result.fetchmany(BATCH)
                    if not rows:
                        break
                    dconn.execute(t.insert(), [{c: f(r[i]) for i, (c, f) in enumerate(zip(cols, conv))} for r in rows])
                    entry["copied"] += len(rows)
                    copied_total += len(rows)
                    save(copiedRows=copied_total)

        if mysql:
            dconn.execute(text("SET FOREIGN_KEY_CHECKS=1"))
        elif dst.dialect.name == "postgresql":
            save(step="Updating ID sequences")
            fix_sequences(dconn, dst, tables)

    # Verify
    save(step="Checking row counts")
    mismatched = []
    with dst.connect() as dconn:
        for entry, t in zip(plan, tables):
            if entry["skipped"]:
                continue
            n = count_rows(dconn, t)
            if n != entry["rows"]:
                mismatched.append(f"{t.name}: {n} of {entry['rows']}")
    if mismatched:
        raise Stop("Row counts differ after the copy: " + ", ".join(mismatched))
    return plan


def main(job_path):
    global STATUS_FILE
    with open(job_path, encoding="utf-8") as fh:
        job = json.load(fh)
    os.remove(job_path)  # holds passwords
    STATUS_FILE = job["status_file"]
    target = job["target"]
    save(
        state="running",
        pid=os.getpid(),
        startedAt=time.time(),
        step="Checking the target database",
        source=job.get("source"),
        target={k: target.get(k) for k in ("engine", "host", "port", "database", "username")},
        skipped=job.get("skip") or [],
        tables=[],
        totalRows=0,
        copiedRows=0,
        error=None,
    )
    try:
        src = create_engine(job["source_uri"], pool_pre_ping=True)
        dst = create_engine(job["target_uri"], pool_pre_ping=True)
        try:
            with dst.connect():
                pass
        except Exception as exc:  # noqa: BLE001
            raise Stop(f"Cannot connect to the target database: {str(exc).strip().splitlines()[0]}") from exc

        check_target(dst, job.get("replace"))

        save(step="Creating the BI tables in the target database (can take a few minutes)")
        upgrade_target(job)
        dst.dispose()

        sv, dv = alembic_version(src), alembic_version(dst)
        if sv != dv:
            raise Stop(f"Schema versions differ (current {sv}, target {dv}). Restart the BI engine once and try again.")

        copy_all(src, dst, set(job.get("skip") or []))
        save(state="done", step="Done", finishedAt=time.time())
    except Stop as exc:
        save(state="failed", error=str(exc), finishedAt=time.time())
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        text_ = str(exc).strip().splitlines()
        save(state="failed", error=(text_[0] if text_ else exc.__class__.__name__)[:500], finishedAt=time.time())


if __name__ == "__main__":
    if sys.argv[1] == "--fix-sequences":
        if len(sys.argv) > 2:
            repair_sequences(sys.argv[2])
        else:
            sys.path.insert(0, "/app/pythonpath")
            import superset_config  # noqa: E402

            repair_sequences(superset_config.SQLALCHEMY_DATABASE_URI)
    else:
        main(sys.argv[1])
