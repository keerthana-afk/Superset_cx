# ETL Scheduler — Implementation Plan

Module: **ETL Scheduler** (new sidebar section in the CX application)
Stack: Node.js (existing Express + Apollo GraphQL server), BullMQ + Redis, React + Ant Design (existing CX client)
Status: see "Phase status" at the end of this file.

---

## 1. What the existing Java ETL does (verified against source)

Source analysed: `D:\Downloads\WAR Files\MOI_Added_CallReasonDaily.zip` → `CustJourneyRept` (Spring Boot WAR `MOI_ETLScheduler_V2`, Nov 2026)
and its live config `D:\Downloads\PROJECTS (Backup)\ETL Process\MOI_ETL_Scheduler.properties`.
The older `MOI_ETL.zip` (Cache → CSV files) and the Python loaders (`AACC.py`, `CallReason.py`, …) were also read; the
newer Java build replaced the CSV hop with direct Cache → MSSQL inserts.

| Java job (cron) | Source → target | Window | Load behaviour | Tracking |
|---|---|---|---|---|
| `initiateScheduling` (cron1 `0 5 5 * * ?`) | Cache `CCMS_STAT` → BIReports | yesterday `[D-1 00:00, D 00:00)` | d-tables + `eAgentLoginStat`: insert only. i-tables + `eCSRStat`: delete yesterday then insert (one tx) | DataMovementLog per table |
| same job, weekly part | `w*Stat` | only on Sunday: the Sunday one week back (single day) | insert only | DataMovementLog |
| same job, monthly part | `m*Stat` | only on the 1st: the 1st of the previous month | insert only | DataMovementLog |
| `IntervalScheduler` ×5 (`0 0/15 * * * ?`) | Cache `i*Stat` → BIReports | **whole current day** `[today 00:00, tomorrow 00:00)` | delete today + insert, one tx | JobTableData upsert (SchedulingDate, LastMovedDate, LastRunDate, NextRunDate, RowsCopied) |
| `eCSR_5Min_Scheduling` (cron7 `0 0/5`) | Cache `eCSRStat` → BIReports | **whole current day** on `ApplicationStartStamp` | delete today + insert, one tx | JobTableData key `eCSRStat_5min` |
| `CustomerJourney_5Min_Scheduling` (cron2 `0 0/5`) | MSSQL `customer_journey.customer_journeys` → `ct_callreason_details` | **whole current day, by the source DB clock** (`SELECT GETDATE()`) | read first, then delete today + insert, one tx, with Call Reason row mapper | JobTableData via `CR_job_update_5min_query` / `CR_job_fail_5min_query` |
| `CallReason_Daily_Scheduling` (cron8 `0 22 6`) | same source → **same** `ct_callreason_details` | catch-up `[LastMovedDate+1, today)` by source clock | delete window + insert, one tx | JobTableData key `ct_callreason_daily` |
| `CH_Scheduling` (cron4 `0 10 6`) | `MOI_DB.call_history` → `ivr_call_history` | catch-up `[LastMovedDate+1 … yesterday]` | delete range + insert, creates table if missing | JobTableData `ivr_call_history` (only if row exists) + DataMovementLog |
| `SurveyHistory_Scheduling` (cron6 `0 17 6`) | `MOI_DB.Transactionhistory` → `Transactionhistory` | catch-up | same as above | JobTableData `Transactionhistory` |
| `SummaryReport_Scheduling` (cron5 `0 13 6`) | BIReports stored procedures `sp_IVRSumaryReport`, `sp_IVRSumaryReport_VDN` | catch-up, params `(start 00:00:00, end 23:59:59, sourceDB, targetDB, sourceTable)` | procedures + row count of `call_history_summary` / `vdn_summary_report` | JobTableData `ivr_call_history_summary` |
| `cleanupOldData` (cron3 `0 5 6`) | BIReports `dbo.data_retention_config` | `now - retention_days` | `DELETE TOP (batch_size)` loop; text date columns via `TRY_CONVERT(datetime, col, 101)` | writes last_run_* back to the config row |

**Confirmed:** the 5-minute (Call Reason, eCSRStat) and 15-minute (AACC interval) jobs refresh the **entire current day**,
not only the last 5/15 minutes. This is preserved as the `current_day_replace` strategy.

**Transformations preserved**

* **Call Reason parsing** (`CallReasonRowMapper`): `contact_reason` is a JSON array; it is joined with `", "`, and only the
  first reason is split **from the end**: QRC = after the last `:`, Secondary = between the last two `:`, Primary = after
  the last `/` before that, Category = everything before (trailing `/` removed). Empty parts → `unknown`, QRC → `""`.
* **JSON field extraction:** `crm_id`, `pulse_survey_sent` from `additional_attributes`; `userSentiment` = raw
  `additional_attributes`; `outcome` = `chat_transcript`; `replied_status` = `interaction_flow`; `service_group` = `skill_name`.
* **Agent Login interval** (`eAgentLoginStat`): `prevtimestamp` = previous `Timestamp` of the same agent on the same day;
  `interval_15_min` = `Timestamp` floored to 15 minutes.
* **Type-aware insert:** target columns are read from the database; values are converted to the column type, text
  that is too long is cut to the column size, dates written into text columns use `MM/dd/yyyy HH:mm:ss`.
* **Cache NULL text → ""** for AACC tables.

**Gaps found in the Java code (fixed in Node, flagged here so behaviour changes are visible)**

1. No empty-result protection: if Cache/source returns 0 rows, the current-day jobs delete today's data and insert nothing.
   Node: `emptyResultProtection` (on by default) keeps existing rows when the source returns nothing.
2. d/w/m-tables are insert-only: a manual re-run duplicates a day. Node presets use delete-window + insert for these.
3. Credentials are in plain text in the properties file. Node stores them AES-256-GCM encrypted.
4. The weekly/monthly loaders only run when the daily trigger happens to fire on Sunday / the 1st; a missed day is never
   recovered. Node supports "run for date range" (backfill) from the UI.
5. The production `JobTableData` has more columns than the DDL in `MOI_TableStructure_Indexing.sql`
   (`LastRunDate`, `NextRunDate`, `RowsCopied`). Node detects which columns exist.

---

## 2. Architecture

```
CX client (React)                         CX server (Node, existing process)
 ETL Scheduler pages ── GraphQL ──►  src/schema/etl + src/resolvers/etl
                                         │
                                         ▼
                                     src/etl/
                                       crypto.ts          AES-256-GCM secrets
                                       connectors/        mssql · postgres · mysql · mongodb · opensearch · csv · cache(bridge)
                                       engine/            window · template · transforms · loader · runner · csv · retention
                                       scheduler/         BullMQ queue + worker + Redis locks
                                       presets/           MOI job templates (created disabled)
                                         │
                       ┌─────────────────┼────────────────────┐
                       ▼                 ▼                    ▼
                  Redis (BullMQ)   Metadata DB (etl_*)   Cache JDBC bridge (Java, localhost only)
```

* **One generic engine**; each job = one source query → transforms → one target table, with a loading strategy.
* **Connectors** implement the same interface: `test`, `listObjects`, `describe`, `preview`, `extract` (streamed batches);
  SQL targets also implement a transactional loader (`deleteWindow`, `deleteByKeys`, `deleteAll`, `insertBatch`, `exec`).
* **Scheduling:** BullMQ job schedulers (cron, timezone-aware). The worker runs inside the CX server by default
  (`ETL_WORKER_ENABLED=true`) or as a separate process (`npm run etl:worker`). Jobs keep running when no browser is open.
* **Overlap prevention:** per-job Redis lock (`SET NX PX`, renewed while running). A tick that finds the lock held is
  recorded as `skipped`, like the Java `AtomicBoolean` guard.
* **Metadata tables** (in the existing CX metadata DB, created by migration):
  `etl_projects`, `etl_connections`, `etl_jobs`, `etl_job_runs`, `etl_run_logs`, `etl_watermarks`, `etl_processed_files`,
  `etl_retention_policies`.
* **Legacy tracking (optional per job):** writes the same `JobTableData` and `DataMovementLog` rows the Java app wrote,
  and reads `LastMovedDate` from `JobTableData`, so a Node job can take over from the Java job without a gap.

### Loading strategies

| Strategy | Behaviour |
|---|---|
| `append` | insert every extracted row |
| `incremental` | source query filters on `{{last_value}}`; watermark = max of the incremental column |
| `upsert` | delete target rows with the same key columns, then insert (portable across MSSQL/PG/MySQL) |
| `current_day_replace` | window = today (app or source clock); delete window + insert |
| `previous_day_replace` | window = yesterday, or Sunday-one-week-back / 1st-of-previous-month anchors |
| `catch_up` | window = `[LastMovedDate+1, today)`; watermark moves only on success (missed-date recovery) |
| `full_refresh` | delete all target rows + insert (DELETE, so it stays inside the transaction) |
| `stored_procedure` | execute one or more procedures with window parameters, then optional count queries |

SQL Server query loads run in one target transaction for table creation, deletes, inserts and optional legacy JobTableData updates. A load error rolls back that transaction. The application watermark advances after the target commits.
Empty-result protection, batch size, row-error policy (`fail` / `skip`) and timeouts are configurable per job.

### Query placeholders

`{{window_start}}`, `{{window_end}}` (exclusive), `{{window_end_inclusive}}`, `{{window_start_date}}`,
`{{window_end_date}}`, `{{last_value}}`, `{{today}}`, `{{yesterday}}`, `{{now}}`. In SQL sources they are sent as bound
parameters (never string-concatenated). In MongoDB (Extended JSON) and OpenSearch (DSL) queries they are substituted as values.

### AACC Cache DB connectivity

* No InterSystems ODBC driver is installed on this machine, and the `odbc` npm package needs a native build plus that
  driver. **Direct Node connectivity is therefore not available here.**
* Implemented the fallback: `server/etl-bridge/cache/CacheBridge.java`, a single-file Java HTTP service that uses the
  existing `cache-jdbc-2.0.0.jar`, listens on `127.0.0.1` only, requires a shared token, holds no credentials (Node sends
  the decrypted credentials per request) and streams rows as NDJSON. Extraction, transforms, loading and scheduling stay
  in Node. The CX server can start it automatically (`ETL_CACHE_BRIDGE_AUTOSTART=true`).
* If the InterSystems ODBC driver is installed later, an ODBC connector can be added behind the same interface.

---

## 3. Phases

### Common ETL foundation

Apply the ETL metadata migrations from `server/` with `npm run db:migrate`. The project migration adds optional project links to jobs and connections. Existing records appear in the unfiltered lists and can be assigned in their edit forms.

Open **ETL Scheduler → Projects** to create or edit a project. Projects are shown as folder cards (same layout as Historical Report) with a folder colour and job / connection counts. **Open Folder** shows the project's jobs and connections, with shortcuts to create a job or connection already assigned to that project. Inside a folder, **Open Job Management** and **Open Connections** lead to the lists filtered to that project. Creating a job or connection from either list preselects the project. Project assignments organize records under the existing ETL permissions. A job can reuse a connection from any project. Move or unassign a project's jobs and connections before deleting the project.

Use **Database Connections** to save encrypted credentials, test the connection, and browse available objects and columns. Use **Create ETL Job** to configure the project, source, target, mappings, load strategy and schedule.

### Database-to-database ETL

1. Save and test a PostgreSQL connection and a Microsoft SQL Server connection under **Database Connections**.
2. Create a **Query / table** job. Select a PostgreSQL table or enter a read-only query. Choose the SQL Server schema and table, or enable table creation.
3. Under **Mapping**, match columns by name or define an explicit mapping. Use **Check compatibility** to see the types, mapping errors, conversion warnings, and results from up to 20 source rows. The dry run reads both databases and leaves the target data and schema untouched.
4. Save the configuration and use **Run now**. The job checks the current schema again, validates values batch by batch, and commits the target changes together. SQL Server applies indexes and constraints during the load. An error in a later batch rolls back earlier batches and temporary changes to the target table.

The PostgreSQL source streams through a read-only cursor. PostgreSQL BIGINT and NUMERIC values retain their digits when loaded into compatible SQL Server columns. For a new table, unconstrained or oversized PostgreSQL NUMERIC columns are proposed as Unicode text, and timestamps transfer at millisecond precision. Full refresh and window replacement keep existing rows when the source returns an empty result and empty-result protection is enabled.

| Phase | Scope |
|---|---|
| 1 | Analysis, plan, metadata tables, encrypted connections, connectors, engine, strategies, transforms, BullMQ scheduler, GraphQL API, Cache bridge |
| 2 | ETL Scheduler UI: Overview, Connections, Create ETL Job (wizard), Job Management, Schedules, Execution History, File Management, Data Retention |
| 3 | MOI presets (all Java jobs as disabled templates), parallel-run comparison against the Java output on a dev DB |
| 4 | Cut-over (needs approval): enable Node jobs one at a time and disable the matching Java cron entries |

## 4. Configuration (server `.env`)

```
REDIS_URL=redis://127.0.0.1:6379
ETL_WORKER_ENABLED=true            # run the BullMQ worker inside the CX server
ETL_WORKER_CONCURRENCY=4
ETL_TIMEZONE=                      # default: server local time zone
ETL_SECRET_KEY=                    # optional; falls back to CRYPTO_SECRET_KEY. Changing it makes saved passwords unreadable
ETL_CACHE_BRIDGE_AUTOSTART=false
ETL_CACHE_BRIDGE_URL=http://127.0.0.1:7071
ETL_CACHE_BRIDGE_TOKEN=            # shared secret between Node and the bridge
CACHE_JDBC_JAR=                    # path to cache-jdbc-2.0.0.jar
ETL_CACHE_BRIDGE_PORT=7071
ETL_ENABLED=true                   # false = API only, no scheduler in this process
ETL_EXTERNAL_WORKER=false          # true on API nodes when `npm run etl:worker` runs elsewhere
ETL_LOCAL_FALLBACK=true            # Redis down: run schedules with in-process timers (single instance only)
ETL_CSV_ALLOWED_ROOTS=             # optional ';'-separated folders CSV jobs may use
ETL_RUN_HISTORY_DAYS=90            # run history / logs kept this long (daily cleanup 03:30)
ETL_BATCH_SIZE=500
```

Standalone worker: `npm run etl:worker` (in `server/`).

## 5. Phase status (2026-12-12)

| Phase | Status |
|---|---|
| Common ETL foundation | Project management (folder view, folder colour), metadata migrations, sidebar entry, connection and job assignment implemented |
| Database-to-database ETL | PostgreSQL to SQL Server mapping, compatibility preview and transactional loading implemented and exercised on local databases |
| 1 Backend engine, API, scheduler, Cache bridge | Done — tested on local dev SQL Server, Redis and the Cache JDBC driver |
| 2 ETL Scheduler UI (8 pages) | Done — type check clean, production build passes; not yet clicked through in a browser |
| 3 MOI presets | Done (installed disabled from Job Management → "MOI job templates"). Parallel comparison with the Java output still to do on a dev copy of BIReports |
| 4 Cut-over | Not started — needs approval. Stop the Java job for a table before activating the matching CX job |

### Tests run (local dev only — no production server was contacted)

* `etl_sandbox` database on the local SQL Server: 41/41 engine checks — connection encrypt/test/browse/preview,
  read-only query guard, Call Reason 5-min (parsing, JSON fields, truncation, non-numeric → NULL, no duplicates on
  re-run), JobTableData + DataMovementLog writes, empty-result protection, rollback on a failing batch, catch-up from
  JobTableData, backfill window, eAgentLoginStat prevtimestamp / 15-min interval, incremental, upsert, full refresh,
  create-table, stored procedure + count query, overlap guard, CSV folder (duplicate lines, duplicate file hash,
  failed file, reprocess, quiet empty polls), retention preview + batched delete with text dates.
* BullMQ on local Redis (isolated test queue): 24/24 — Java window rules (current / previous day, weekly Sunday,
  monthly 1st, catch-up), Quartz cron, scheduled execution, pause, Run now, backfill, failure + retry, cancel.
* Cache bridge: starts with `cache-jdbc-2.0.0.jar` (driver 2017.2), token enforced, clear error on an unreachable host.
  Real AACC extraction was not tested (no dev Cache server).
* GraphQL on the running dev server: queries answer, unauthenticated calls are rejected.
* AACC sample feed → `SampleBIReports` (local copy of the BI schema, 36 tables): CSV files from
  `ETL Process\SampleBIReports\generate-aacc-sample.js` (12 tables, real AACC column names) loaded with exact row counts,
  table from file name `^([A-Za-z]+)_[0-9]{8}`; the same job on a 1-minute cron was fired by BullMQ and executed by the
  running CX server's worker. Found and fixed: a large CSV abandoned part-way (e.g. missing target table) hung the run
  (`connectors/csv.ts` pump waited for `drain` on a destroyed parser).

### Not covered yet

* PostgreSQL as a target, MySQL, MongoDB and OpenSearch were outside the PostgreSQL-to-SQL Server verification.
* Java vs Node output comparison per table on a copy of BIReports.
* MongoDB targets have no multi-document transaction (documented limitation).
