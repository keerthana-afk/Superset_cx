# CX BI Engine (headless Superset)

Superset runs **only as a backend engine** for CX. Users never see Superset:
there is no Superset login page and no Superset UI. Everything (data sources,
datasets, SQL Lab, charts, dashboards) is built in **CX → BI Studio**.

```
Browser ──(CX login / JWT)──> CX client (React, BI Studio pages)
                                   │ GraphQL  (biDatabases, biSaveChart, biDashboard ...)
                                   ▼
                              CX server  ── checks CX permissions
                                   │ REST + service account (server-side only)
                                   ▼
                     Superset (headless, UI locked) ──> data sources
                                   │
                                   ▼
                    External PostgreSQL (Superset metadata DB)
```

## Where things are stored

| What | Where |
|---|---|
| Connections, datasets, charts, dashboards | Superset metadata DB (your external PostgreSQL) |
| CX chart definition (`cx_spec`) | inside each chart's `params` |
| CX dashboard layout and filters (`CX_LAYOUT`) | inside each dashboard's `position_json` |
| Who can view or build | CX permissions: `viewDashboardReports` (view published dashboards), `manageDashboardReports` (build everything) |

## Setup

1. Create the metadata database on your PostgreSQL server:
   ```sql
   CREATE DATABASE superset_meta;
   CREATE USER superset WITH PASSWORD '...';
   GRANT ALL PRIVILEGES ON DATABASE superset_meta TO superset;
   \c superset_meta
   GRANT ALL ON SCHEMA public TO superset;
   ```
2. `cp .env.example .env` and fill in the values (secret key, metadata DB, service account, `CX_TRUSTED_IPS`).
3. Initialise and start:
   ```bash
   docker compose build
   docker compose run --rm superset-init
   docker compose up -d
   ```
4. In CX, open **General Settings → BI Tools** and set:
   - Superset URL: `http://<superset-host>:8088` (as reached from the CX server)
   - Username / password: `SUPERSET_ADMIN_USERNAME` / `SUPERSET_ADMIN_PASSWORD`
5. Open **CX → Analytics → BI Studio → Data Sources** and add your first connection.

## Metadata connection managed in CX

**BI Studio → Metadata Connection** (needs the `updateGeneralSettings` permission)
sets Superset's metadata database (PostgreSQL or MySQL/MariaDB) and its cache
(Redis or in-memory), with Test buttons. Nothing else needs configuring.

How it works:
- CX stores the settings (passwords are never sent back to the browser).
- **Save & Apply** tests both connections, then pushes the settings to Superset
  over the normal CX → Superset API connection (service account, Admin role):
  `POST /api/v1/cx/apply`. Superset stores them in `/app/cx_state` and restarts.
- On start Superset uses, in order, the first that actually connects:
  pushed settings → last settings that worked → `.env`. A wrong value never
  takes Superset down; the page shows the error instead.
- `docker-start.sh` runs `superset db upgrade` on every start and, the first time
  a database is used, creates the service account and roles, so an empty
  database is ready automatically.

Switching with Save & Apply alone does **not** copy existing connections,
datasets, charts or dashboards. They stay in the old database.

### Moving the BI data to another database

The page shows the connection **in use now** and the **installation default**
(`.env`, no passwords). "Switch back to default" forgets the CX settings and
restarts Superset on the `.env` values.

**Move BI data to another database** → "Copy data & switch":
1. Superset runs `cx_migrate.py` in the background (`/app/cx_state/cx_migrate.log`).
2. It refuses a target that already holds BI data, unless "Replace" is ticked.
3. `superset db upgrade` creates the tables in the target (same Superset version).
4. Every table is copied with the **same IDs**, in one transaction. CX keeps
   Superset chart and dashboard IDs, so they must not change. PostgreSQL ↔
   MySQL works in both directions. The `logs` table is skipped by default.
5. Row counts are checked, then CX saves the new connection and restarts
   Superset on it.

The old database is only read and stays as a backup. Don't edit charts or
dashboards while the copy runs. Needs the image rebuilt once:
`docker compose build && docker compose up -d`.

## Shared Redis

The bundled `redis` container is shared: Superset uses it, and other apps can
use it too. Each app uses its own DB index:

| DB | Used by |
|---|---|
| 0 | CX server: ETL scheduler (`REDIS_URL` in `server/.env`, default `redis://127.0.0.1:6379`) |
| 1-4 | Superset: cache, chart data, filter state, explore state ("First DB index" in Metadata Connection) |
| 5-15 | Free for other apps, e.g. `redis://:<password>@<host>:6379/5` |

Where to change things:

| Setting | Where | Then |
|---|---|---|
| Memory limit, eviction, persistence, any `redis.conf` option | `redis/redis.conf` | `docker compose restart redis` |
| Password | `REDIS_PASSWORD` in `.env` | `docker compose up -d redis`, then enter the same password in **Metadata Connection → Cache** → Save & Apply, and in `REDIS_URL` of every other app |
| Who can connect from outside Docker | `REDIS_BIND` (127.0.0.1 or the host's private IP) and `REDIS_PUBLISH_PORT` in `.env` | `docker compose up -d redis` |

Notes:
- Superset always reaches it as host `redis`, port `6379`, inside Docker. Apps
  outside Docker use `127.0.0.1:<REDIS_PUBLISH_PORT>`, or `<host-ip>:<port>`
  when `REDIS_BIND` is the private IP.
- If `REDIS_BIND` is anything other than 127.0.0.1 and `REDIS_PASSWORD` is
  empty, Redis does not start. Never expose this port publicly.
- `maxmemory-policy volatile-lru` evicts only keys that expire (cache entries).
  Queue and lock keys (no expiry) are never evicted. Keep it that way while
  caches and queues share this Redis.
- Do not run `FLUSHALL`: it clears every app's data. Use `FLUSHDB` on your own DB.
- The bundled Redis starts only with `COMPOSE_PROFILES=bundled-redis` in `.env`.
- **The host already runs Redis or Memurai on 6379** ("ports are not available"
  on `docker compose up`): leave `COMPOSE_PROFILES` empty, so the bundled Redis
  does not start, and use the existing one. In **Metadata Connection → Cache**
  set Host `host.docker.internal`, Port `6379`, First DB index `1` (DB 0 is
  the ETL scheduler), then Save & Apply. Also set `REDIS_HOST=host.docker.internal`
  in `.env` as the fallback. The Test button checks `127.0.0.1` on the CX server.
  Or keep the bundled one on another port with `REDIS_PUBLISH_PORT`.

## Lockdown

With `CX_LOCKDOWN_UI=true`, every Superset UI route (`/`, `/login`, `/superset/*`,
`/explore`, `/sqllab`, ...) returns 404. Only `/api/v1/*`, `/static/*`,
`/embedded/*` and `/health` stay reachable.

Also:
- Keep port 8088 on a private network or firewall it so only the CX server can reach it.
- Set `CX_TRUSTED_IPS` to the CX server's IP.
