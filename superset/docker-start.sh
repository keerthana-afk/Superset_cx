#!/usr/bin/env bash
# Start-up for the CX headless Superset.
#  1. superset_config.py picks the metadata DB / cache settings: the ones
#     pushed by CX (BI Studio -> Metadata Connection), else the last ones that
#     worked, else .env - whichever connects first.
#  2. The metadata schema is upgraded (creates all tables on an empty DB).
#  3. The first time a given metadata DB is used, the CX service account and
#     roles are created (fingerprint marker per DB + Superset version).
#  4. The normal Superset web server is started.
set -eo pipefail

echo "[cx-superset] Upgrading metadata database schema..."
superset db upgrade

FINGERPRINT="$(python - <<'PY'
import superset_config as c
print(f"{c.CX_META_FINGERPRINT} {c.CX_META_SOURCE} {c._meta_engine}://{c._meta_host}:{c._meta_port}/{c._meta_name}")
PY
)" || FINGERPRINT=""
FP="${FINGERPRINT%% *}"
echo "[cx-superset] Metadata DB: ${FINGERPRINT#* }"

MARKER="${CX_STATE_DIR:-/app/cx_state}/.cx_init_${FP:-unknown}"
if [ -n "$FP" ] && [ -f "$MARKER" ]; then
  echo "[cx-superset] Service account and roles already initialised for this DB."
else
  echo "[cx-superset] Ensuring CX service account '${SUPERSET_ADMIN_USERNAME}' exists..."
  superset fab create-admin \
    --username "${SUPERSET_ADMIN_USERNAME}" \
    --firstname "CX" \
    --lastname "Service" \
    --email "${SUPERSET_ADMIN_EMAIL:-cx-service@localhost}" \
    --password "${SUPERSET_ADMIN_PASSWORD}" || true
  echo "[cx-superset] Syncing roles and permissions..."
  superset init
  [ -n "$FP" ] && touch "$MARKER" || true
fi

echo "[cx-superset] Starting web server..."
exec /app/docker/entrypoints/run-server.sh
