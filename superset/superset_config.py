"""
Superset configuration for running Superset as a HEADLESS engine behind CX.

- Metadata DB  : managed in CX (BI Studio -> Metadata Connection): PostgreSQL
                 or MySQL. CX pushes the settings to Superset through the API
                 (admin service account) and Superset restarts itself.
                 Start-up order: settings pushed by CX -> last settings that
                 worked -> SUPERSET_META_DB_* env vars. The first one that
                 actually connects is used, so a bad setting never takes
                 Superset down.
- Cache        : Redis (or in-memory), managed the same way.
- UI           : locked down. Superset's React UI and /login page are never
                 served to users. Only the REST API (used by the CX server),
                 static assets and the embedded endpoint are reachable.
- Auth         : users only ever log in to CX. The CX server talks to Superset
                 with one service account (SUPERSET_ADMIN_USERNAME/PASSWORD).
"""
import hashlib
import json
import logging
import os
from urllib.parse import quote_plus

_log = logging.getLogger("cx_superset")


def _env(name, default=""):
    return os.environ.get(name, default)


def _bool(name, default="true"):
    return _env(name, default).strip().lower() in ("1", "true", "yes", "on")


# ── Settings pushed by CX ────────────────────────────────────────────────
CX_STATE_DIR = _env("CX_STATE_DIR", "/app/cx_state")
CX_DESIRED_FILE = os.path.join(CX_STATE_DIR, "cx_meta_config.json")  # written by POST /api/v1/cx/apply
CX_GOOD_FILE = os.path.join(CX_STATE_DIR, "cx_meta_good.json")       # last settings that connected


def _load(path):
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) and data.get("metaDb") else None
    except (OSError, ValueError):
        return None


def _save(path, data):
    try:
        os.makedirs(CX_STATE_DIR, exist_ok=True)
        tmp = f"{path}.tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(data, fh)
        os.chmod(tmp, 0o600)
        os.replace(tmp, path)
    except OSError as exc:
        _log.warning("[cx-superset] Could not write %s: %s", path, exc)


def _env_settings():
    return {
        "hash": None,
        "metaDb": {
            "engine": _env("SUPERSET_META_DB_ENGINE", "postgresql").strip() or "postgresql",
            "host": _env("SUPERSET_META_DB_HOST", "localhost").strip(),
            "port": _env("SUPERSET_META_DB_PORT", "").strip(),
            "database": _env("SUPERSET_META_DB_NAME", "superset_meta").strip(),
            "username": _env("SUPERSET_META_DB_USER", "superset").strip(),
            "password": _env("SUPERSET_META_DB_PASSWORD", ""),
            "sslmode": _env("SUPERSET_META_DB_SSLMODE", "").strip(),
        },
        "cache": {
            "engine": _env("SUPERSET_CACHE_ENGINE", "redis").strip() or "redis",
            "host": _env("REDIS_HOST", "redis").strip(),
            "port": _env("REDIS_PORT", "6379").strip(),
            "password": _env("REDIS_PASSWORD", ""),
            "dbIndex": int(_env("REDIS_DB", "1") or 1),
        },
    }


def _default_port(db):
    return str(db.get("port") or ("3306" if db.get("engine") == "mysql" else "5432"))


def _can_connect(db):
    """Quick connectivity check (5 s) so a wrong setting falls back instead of crashing."""
    try:
        if db.get("engine") == "mysql":
            import pymysql

            conn = pymysql.connect(
                host=db.get("host"), port=int(_default_port(db)), user=db.get("username"),
                password=db.get("password") or "", database=db.get("database"), connect_timeout=5,
            )
        else:
            import psycopg2

            kwargs = dict(
                host=db.get("host"), port=int(_default_port(db)), dbname=db.get("database"),
                user=db.get("username"), password=db.get("password") or "", connect_timeout=5,
            )
            if db.get("sslmode"):
                kwargs["sslmode"] = db["sslmode"]
            conn = psycopg2.connect(**kwargs)
        conn.close()
        return True, ""
    except Exception as exc:  # noqa: BLE001
        text = str(exc).strip()
        return False, text.splitlines()[0] if text else exc.__class__.__name__


CX_MIGRATE_STATUS_FILE = os.path.join(CX_STATE_DIR, "cx_migrate_status.json")  # progress of a metadata copy
CX_MIGRATE_SCRIPT = "/app/cx_migrate.py"


def _build_uri(db):
    """SQLAlchemy URI for a metadata DB settings dict (postgresql or mysql)."""
    user = quote_plus(str(db.get("username") or ""))
    password = quote_plus(str(db.get("password") or ""))
    host = str(db.get("host") or "localhost")
    port = _default_port(db)
    name = str(db.get("database") or "superset_meta")
    if db.get("engine") == "mysql":
        return f"mysql+pymysql://{user}:{password}@{host}:{port}/{name}?charset=utf8mb4"
    ssl = str(db.get("sslmode") or "")
    return f"postgresql+psycopg2://{user}:{password}@{host}:{port}/{name}" + (f"?sslmode={ssl}" if ssl else "")


_desired = _load(CX_DESIRED_FILE)
_good = _load(CX_GOOD_FILE)
_errors = []
_chosen, CX_META_SOURCE = None, None
# Used only by cx_migrate.py to run "superset db upgrade" against a target DB.
_override = _load(_env("CX_META_OVERRIDE_FILE")) if _env("CX_META_OVERRIDE_FILE") else None
if _override:
    _chosen, CX_META_SOURCE = _override, "override"
else:
    for _src, _cand in (("cx", _desired), ("last-good", _good), ("env", _env_settings())):
        if not _cand or (_src == "last-good" and _desired and _cand.get("hash") == _desired.get("hash")):
            continue
        _ok, _err = _can_connect(_cand["metaDb"])
        if _ok:
            _chosen, CX_META_SOURCE = _cand, _src
            break
        _errors.append(f"{_src}: {_err}")
        _log.warning("[cx-superset] Metadata DB (%s settings) not reachable: %s", _src, _err)
    if _chosen is None:  # nothing reachable: use the preferred settings and let Superset report the error
        _chosen = _desired or _env_settings()
        CX_META_SOURCE = "cx" if _desired else "env"
    elif CX_META_SOURCE == "cx" and (_good or {}).get("hash") != _desired.get("hash"):
        _save(CX_GOOD_FILE, _desired)
CX_META_ERROR = "; ".join(_errors)
CX_DESIRED_HASH = (_desired or {}).get("hash")
CX_ACTIVE_HASH = _chosen.get("hash")

# ── Metadata database (PostgreSQL / MySQL) ───────────────────────────────
_db = _chosen["metaDb"]
_cx_cache = _chosen.get("cache") or {}
_meta_engine = "mysql" if _db.get("engine") == "mysql" else "postgresql"
_meta_user = quote_plus(str(_db.get("username") or ""))
_meta_host = str(_db.get("host") or "localhost")
_meta_port = _default_port(_db)
_meta_name = str(_db.get("database") or "superset_meta")
_meta_ssl = str(_db.get("sslmode") or "")

SQLALCHEMY_DATABASE_URI = _build_uri(_db)
SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True, "pool_recycle": 1800}

# Fingerprint of the active metadata DB (no secrets). docker-start.sh uses it to
# run the one-time init (admin user + roles) whenever the target DB changes.
try:
    from importlib.metadata import version as _pkg_version

    _ss_version = _pkg_version("apache-superset")
except Exception:  # noqa: BLE001
    _ss_version = "unknown"
CX_META_FINGERPRINT = hashlib.sha256(
    f"{_meta_engine}|{_meta_host}|{_meta_port}|{_meta_name}|{_meta_user}|{_ss_version}".encode()
).hexdigest()[:16]

SECRET_KEY = _env("SUPERSET_SECRET_KEY")
if not SECRET_KEY:
    raise RuntimeError("SUPERSET_SECRET_KEY must be set")

# ── Cache (Redis or in-memory) ───────────────────────────────────────────
_cache_engine = "none" if _cx_cache.get("engine") == "none" else "redis"
REDIS_HOST = str(_cx_cache.get("host") or "redis")
REDIS_PORT = str(_cx_cache.get("port") or "6379")
_redis_pass = str(_cx_cache.get("password") or "")
_redis_db = int(_cx_cache.get("dbIndex") or 0)

_auth = f":{quote_plus(_redis_pass)}@" if _redis_pass else ""
_redis_url = f"redis://{_auth}{REDIS_HOST}:{REDIS_PORT}"


def _cache(prefix, offset):
    if _cache_engine == "none":
        return {"CACHE_TYPE": "SimpleCache", "CACHE_DEFAULT_TIMEOUT": 300, "CACHE_KEY_PREFIX": prefix}
    return {
        "CACHE_TYPE": "RedisCache",
        "CACHE_DEFAULT_TIMEOUT": 300,
        "CACHE_KEY_PREFIX": prefix,
        "CACHE_REDIS_URL": f"{_redis_url}/{_redis_db + offset}",
    }


CACHE_CONFIG = _cache("cx_superset_", 0)
DATA_CACHE_CONFIG = _cache("cx_data_", 1)
FILTER_STATE_CACHE_CONFIG = _cache("cx_filter_", 2)
EXPLORE_FORM_DATA_CACHE_CONFIG = _cache("cx_explore_", 3)

# ── Features ─────────────────────────────────────────────────────────────
FEATURE_FLAGS = {
    "EMBEDDED_SUPERSET": True,      # kept for the legacy embedded report pages
    "DASHBOARD_RBAC": True,
    "ENABLE_TEMPLATE_PROCESSING": True,
}

# No anonymous access, no self registration.
PUBLIC_ROLE_LIKE = None
AUTH_USER_REGISTRATION = False

# Guest tokens (only used by the legacy embedded report pages).
GUEST_ROLE_NAME = "Gamma"
GUEST_TOKEN_JWT_SECRET = _env("SUPERSET_GUEST_TOKEN_SECRET", SECRET_KEY)
GUEST_TOKEN_JWT_EXP_SECONDS = 300

# SQL Lab via API: synchronous execution, sensible limits.
SQLLAB_TIMEOUT = int(_env("SUPERSET_SQLLAB_TIMEOUT", "120"))
SQL_MAX_ROW = int(_env("SUPERSET_SQL_MAX_ROW", "100000"))
ROW_LIMIT = int(_env("SUPERSET_ROW_LIMIT", "50000"))
SUPERSET_WEBSERVER_TIMEOUT = int(_env("SUPERSET_WEBSERVER_TIMEOUT", "120"))

# CX server is the only API client. Allow it (and the CX web origin, for the
# legacy embedded pages) through CORS.
# CORS is only needed when a browser calls Superset directly (legacy embedded
# pages). The CX server calls Superset server-side, so leave CX_ALLOWED_ORIGINS
# empty to switch CORS off. Needs the flask-cors package (installed in Dockerfile).
_cors_origins = [o.strip() for o in _env("CX_ALLOWED_ORIGINS", "").split(",") if o.strip()]
ENABLE_CORS = bool(_cors_origins)
CORS_OPTIONS = {
    "supports_credentials": True,
    "allow_headers": ["*"],
    "resources": ["*"],
    "origins": _cors_origins,
}

TALISMAN_ENABLED = _bool("SUPERSET_TALISMAN_ENABLED", "false")
WTF_CSRF_ENABLED = True
WTF_CSRF_TIME_LIMIT = None

# ── UI lockdown ──────────────────────────────────────────────────────────
# With CX_LOCKDOWN_UI=true every Superset UI route (/, /login, /superset/*,
# /explore, /dashboard/list, /sqllab ...) returns 404. Only these stay open:
#   /api/v1/*       REST API used by the CX server
#   /static/*       assets (needed by the embedded iframe)
#   /embedded/*     legacy embedded dashboards (guest token protected)
#   /health         liveness probe
# /api/v1/security/login is additionally restricted to CX_TRUSTED_IPS (the CX
# server) when set. The HTML /login/ page is only ever served to CX_TRUSTED_IPS.
CX_LOCKDOWN_UI = _bool("CX_LOCKDOWN_UI", "true")
CX_TRUSTED_IPS = {ip.strip() for ip in _env("CX_TRUSTED_IPS", "").split(",") if ip.strip()}

_OPEN_PREFIXES = ("/api/v1/", "/static/", "/embedded/", "/health", "/healthcheck")
# API login: restricted to CX_TRUSTED_IPS when set, otherwise open (API only, no UI).
_TRUSTED_ONLY = ("/api/v1/security/login", "/api/v1/security/refresh")
# Superset's HTML login page: NEVER served, except to explicitly trusted IPs
# (the CX server uses it as a fallback to sync the legacy dashboard catalog).
_LOGIN_PAGE = ("/login/", "/login")


def _client_ip(request):
    forwarded = request.headers.get("X-Forwarded-For", "")
    return forwarded.split(",")[0].strip() if forwarded else (request.remote_addr or "")


def _register_cx_endpoints(app):
    """Endpoints used by the CX server (BI Studio -> Metadata Connection).

    All require the CX service account's JWT (Authorization: Bearer ...) and
    the Admin role - the same login CX already uses for every other API call.

    GET  /api/v1/cx/status          which metadata DB / cache this process is using,
                                    and the installation defaults (.env, no passwords)
    POST /api/v1/cx/apply           {"config": {...}, "hash": "..."}: store and restart
    POST /api/v1/cx/restart         restart only
    POST /api/v1/cx/reset           forget the CX settings, restart on the .env defaults
    POST /api/v1/cx/migrate         {"target": {metaDb}, "replace": bool, "skipLogs": bool}:
                                    copy the metadata DB in use to target (background job)
    GET  /api/v1/cx/migrate/status  progress of that job
    """
    import signal
    import subprocess
    import sys
    import threading
    import time

    from flask import abort, jsonify, request

    def _require_admin():
        try:
            from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request

            verify_jwt_in_request()
            identity = get_jwt_identity()
        except Exception:  # noqa: BLE001
            abort(401)
        from superset import security_manager

        try:
            user = security_manager.get_user_by_id(int(identity))
        except (TypeError, ValueError):
            user = None
        if not user or not any(r.name == "Admin" for r in (user.roles or [])):
            abort(403)

    def _schedule_restart():
        # Stop the gunicorn master shortly after answering; the container exits
        # and Docker (restart: unless-stopped) starts it again with the new settings.
        parent = os.getppid()
        threading.Timer(1.0, lambda: os.kill(parent, signal.SIGTERM)).start()

    def _public_settings(cfg):
        db, cache = cfg.get("metaDb") or {}, cfg.get("cache") or {}
        return {
            "metaDb": {
                "engine": "mysql" if db.get("engine") == "mysql" else "postgresql",
                "host": db.get("host"),
                "port": _default_port(db),
                "database": db.get("database"),
                "username": db.get("username"),
                "sslmode": db.get("sslmode") or "",
                "hasPassword": bool(db.get("password")),
            },
            "cache": {
                "engine": "none" if cache.get("engine") == "none" else "redis",
                "host": cache.get("host"),
                "port": cache.get("port"),
                "dbIndex": cache.get("dbIndex"),
            },
        }

    def _migration_state():
        try:
            with open(CX_MIGRATE_STATUS_FILE, encoding="utf-8") as fh:
                st = json.load(fh)
        except (OSError, ValueError):
            return {"state": "idle"}
        if st.get("state") in ("starting", "running"):
            alive = False
            try:
                os.kill(int(st.get("pid") or 0), 0)
                alive = bool(st.get("pid"))
            except (OSError, ValueError):
                alive = False
            # "starting" has no pid for a moment; allow 60 s before calling it dead.
            if not alive and not (st.get("state") == "starting" and time.time() - float(st.get("updatedAt") or 0) < 60):
                st.update(state="failed", error="The copy stopped unexpectedly (was the BI engine restarted?). Nothing was switched; start it again.")
        return st

    def cx_status():
        _require_admin()
        return jsonify(
            defaults=_public_settings(_env_settings()),
            migration=_migration_state().get("state"),
            source=CX_META_SOURCE,
            activeHash=CX_ACTIVE_HASH,
            desiredHash=CX_DESIRED_HASH,
            error=CX_META_ERROR,
            metaDb={
                "engine": _meta_engine,
                "host": _meta_host,
                "port": _meta_port,
                "database": _meta_name,
                "username": _db.get("username"),
                "sslmode": _meta_ssl,
            },
            cache={
                "engine": _cache_engine,
                "host": REDIS_HOST,
                "port": REDIS_PORT,
                "dbIndex": _redis_db,
            },
        )

    def cx_apply():
        _require_admin()
        body = request.get_json(silent=True) or {}
        cfg = body.get("config") or {}
        db, cache = cfg.get("metaDb") or {}, cfg.get("cache") or {}
        if db.get("engine") not in ("postgresql", "mysql") or not db.get("host") or not db.get("database"):
            return jsonify(ok=False, message="Invalid metadata database settings"), 400
        if cache.get("engine") not in ("redis", "none"):
            return jsonify(ok=False, message="Invalid cache settings"), 400
        _save(CX_DESIRED_FILE, {"hash": str(body.get("hash") or ""), "metaDb": db, "cache": cache})
        if body.get("restart", True):
            _schedule_restart()
        return jsonify(ok=True, message="saved; restarting" if body.get("restart", True) else "saved")

    def cx_restart():
        _require_admin()
        _schedule_restart()
        return jsonify(ok=True, message="restarting")

    def cx_reset():
        _require_admin()
        if _migration_state().get("state") in ("starting", "running"):
            return jsonify(ok=False, message="A metadata copy is running. Wait until it finishes."), 409
        for path in (CX_DESIRED_FILE, CX_GOOD_FILE):
            try:
                os.remove(path)
            except FileNotFoundError:
                pass
        _schedule_restart()
        return jsonify(ok=True, message="restarting with the installation defaults")

    def cx_migrate():
        _require_admin()
        body = request.get_json(silent=True) or {}
        target = body.get("target") or {}
        if target.get("engine") not in ("postgresql", "mysql") or not target.get("host") or not target.get("database"):
            return jsonify(ok=False, message="Invalid target database settings"), 400
        same = (
            target.get("engine") == _meta_engine
            and str(target.get("host")).lower() == _meta_host.lower()
            and _default_port(target) == str(_meta_port)
            and target.get("database") == _meta_name
        )
        if same:
            return jsonify(ok=False, message="That is the metadata database already in use. Enter a different database."), 400
        if _migration_state().get("state") in ("starting", "running"):
            return jsonify(ok=False, message="A metadata copy is already running."), 409

        os.makedirs(CX_STATE_DIR, exist_ok=True)
        job_path = os.path.join(CX_STATE_DIR, f"cx_migrate_job_{int(time.time())}.json")
        job = {
            "source_uri": SQLALCHEMY_DATABASE_URI,
            "source": {"engine": _meta_engine, "host": _meta_host, "port": _meta_port, "database": _meta_name},
            "target": target,
            "target_uri": _build_uri(target),
            "replace": bool(body.get("replace")),
            "skip": ["logs"] if body.get("skipLogs", True) else [],
            "status_file": CX_MIGRATE_STATUS_FILE,
            "state_dir": CX_STATE_DIR,
        }
        _save(job_path, job)  # 0600, holds passwords; the job deletes it as soon as it starts
        _save(CX_MIGRATE_STATUS_FILE, {"state": "starting", "updatedAt": time.time(), "step": "Starting"})
        log = open(os.path.join(CX_STATE_DIR, "cx_migrate.log"), "ab")  # noqa: SIM115
        proc = subprocess.Popen(  # noqa: S603
            [sys.executable, CX_MIGRATE_SCRIPT, job_path],
            stdout=log, stderr=subprocess.STDOUT, start_new_session=True, close_fds=True,
        )
        log.close()
        threading.Thread(target=proc.wait, daemon=True).start()  # reap it, no zombie
        return jsonify(ok=True, message="started")

    def cx_migrate_status():
        _require_admin()
        return jsonify(_migration_state())

    app.add_url_rule("/api/v1/cx/status", "cx_status", cx_status, methods=["GET"])
    app.add_url_rule("/api/v1/cx/apply", "cx_apply", cx_apply, methods=["POST"])
    app.add_url_rule("/api/v1/cx/restart", "cx_restart", cx_restart, methods=["POST"])
    app.add_url_rule("/api/v1/cx/reset", "cx_reset", cx_reset, methods=["POST"])
    app.add_url_rule("/api/v1/cx/migrate", "cx_migrate", cx_migrate, methods=["POST"])
    app.add_url_rule("/api/v1/cx/migrate/status", "cx_migrate_status", cx_migrate_status, methods=["GET"])
    try:
        # Bearer-token API calls: CSRF does not apply (browsers never send the JWT).
        from superset.extensions import csrf

        csrf.exempt(cx_apply)
        csrf.exempt(cx_restart)
        csrf.exempt(cx_reset)
        csrf.exempt(cx_migrate)
    except Exception as exc:  # noqa: BLE001
        _log.warning("[cx-superset] Could not CSRF-exempt CX endpoints: %s", exc)


def FLASK_APP_MUTATOR(app):
    _register_cx_endpoints(app)
    if not CX_LOCKDOWN_UI:
        return

    from flask import abort, request

    @app.before_request
    def _cx_lockdown():
        path = request.path or "/"
        if path in _LOGIN_PAGE:
            if CX_TRUSTED_IPS and _client_ip(request) in CX_TRUSTED_IPS:
                return None
            abort(404)
        if path.startswith(_TRUSTED_ONLY):
            if CX_TRUSTED_IPS and _client_ip(request) not in CX_TRUSTED_IPS:
                abort(404)
            return None
        if path.startswith(_OPEN_PREFIXES):
            return None
        abort(404)
