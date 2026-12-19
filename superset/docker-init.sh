#!/usr/bin/env bash
# One-time / idempotent initialisation of the Superset metadata DB
# (external PostgreSQL) and the CX service account.
set -euo pipefail

echo "[cx-superset] Upgrading metadata database schema..."
superset db upgrade

echo "[cx-superset] Ensuring CX service account '${SUPERSET_ADMIN_USERNAME}' exists..."
superset fab create-admin \
  --username "${SUPERSET_ADMIN_USERNAME}" \
  --firstname "CX" \
  --lastname "Service" \
  --email "${SUPERSET_ADMIN_EMAIL:-cx-service@localhost}" \
  --password "${SUPERSET_ADMIN_PASSWORD}" || true

echo "[cx-superset] Syncing roles and permissions..."
superset init

echo "[cx-superset] Done."
