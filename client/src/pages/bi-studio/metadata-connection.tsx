import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Alert, Button, Checkbox, Descriptions, Form, Input, InputNumber, Modal, Progress, Segmented, Select, Spin, Tag, message } from "antd";
import StudioShell, { gqlError } from "./studio-shell";
import {
  BI_META_CONFIG,
  BI_APPLY_META_CONFIG,
  BI_SAVE_META_CONFIG,
  BI_TEST_META_DB,
  BI_TEST_META_REDIS,
  BI_META_MIGRATION_STATUS,
  BI_START_META_MIGRATION,
  BI_RESET_META_CONFIG,
} from "../../core/data/queries/bi-studio";

const SOURCE_LABEL: Record<string, string> = {
  cx: "Set in CX",
  "last-good": "Last working settings (the saved ones failed)",
  env: "Installation default",
};

const dbLabel = (db: any) =>
  db ? `${db.engine === "mysql" ? "MySQL" : "PostgreSQL"} · ${db.host}:${db.port}/${db.database}` : "-";

const sameDb = (a: any, b: any) =>
  !!a && !!b &&
  (a.engine || "postgresql") === (b.engine || "postgresql") &&
  String(a.host || "").toLowerCase() === String(b.host || "").toLowerCase() &&
  Number(a.port) === Number(b.port) &&
  a.database === b.database;

const DB_ENGINES = [
  { value: "postgresql", label: "PostgreSQL", port: 5432 },
  { value: "mysql", label: "MySQL / MariaDB", port: 3306 },
];
const CACHE_ENGINES = [
  { value: "redis", label: "Redis" },
  { value: "none", label: "In-memory (no Redis)" },
];
const SSL_MODES = [
  { value: "", label: "Default" },
  { value: "disable", label: "disable" },
  { value: "require", label: "require" },
  { value: "verify-ca", label: "verify-ca" },
  { value: "verify-full", label: "verify-full" },
];

type TestResult = { ok: boolean; message: string; ms?: number; [k: string]: any } | null;

const DEFAULTS = {
  metaDb: { engine: "postgresql", host: "", port: 5432, database: "superset_meta", username: "superset", password: "", sslmode: "" },
  cache: { engine: "redis", host: "redis", port: 6379, password: "", dbIndex: 1 },
};

export default function BiMetaConnection() {
  const [form] = Form.useForm();
  const dbEngine = Form.useWatch(["metaDb", "engine"], form);
  const cacheEngine = Form.useWatch(["cache", "engine"], form);

  const { data, loading, refetch } = useQuery(BI_META_CONFIG, { fetchPolicy: "network-only" });
  const [saveCfg, { loading: saving }] = useMutation(BI_SAVE_META_CONFIG);
  const [testDb, { loading: testingDb }] = useMutation(BI_TEST_META_DB);
  const [testRedis, { loading: testingRedis }] = useMutation(BI_TEST_META_REDIS);
  const [applyCfg] = useMutation(BI_APPLY_META_CONFIG);
  const [startMigration] = useMutation(BI_START_META_MIGRATION);
  const [resetCfg] = useMutation(BI_RESET_META_CONFIG);
  const { data: migData, refetch: refetchMig } = useQuery(BI_META_MIGRATION_STATUS, { fetchPolicy: "network-only" });

  const [dbResult, setDbResult] = useState<TestResult>(null);
  const [redisResult, setRedisResult] = useState<TestResult>(null);
  const [applying, setApplying] = useState<string | null>(null);
  const [skipLogs, setSkipLogs] = useState(true);
  const [replaceTarget, setReplaceTarget] = useState(false);
  const [migration, setMigration] = useState<any>(null);
  const pollRef = useRef<number | null>(null);
  const migPollRef = useRef<number | null>(null);
  // Set when the copy was started from this page: switch over automatically when it is done.
  const switchAfterCopy = useRef<any>(null);

  const status = data?.biMetaConfig;
  const runtime = status?.runtime;
  const targetDb = Form.useWatch("metaDb", form);
  const targetIsCurrent = sameDb(targetDb, runtime?.metaDb);
  const copyRunning = ["starting", "running"].includes(migration?.state);

  // Fill the form once the saved settings arrive.
  useEffect(() => {
    if (!status) return;
    form.setFieldsValue(status.config ? status.config : DEFAULTS);
  }, [status?.hash]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => {
    if (pollRef.current) window.clearInterval(pollRef.current);
    if (migPollRef.current) window.clearInterval(migPollRef.current);
  }, []);

  // A copy already running (e.g. started before this page was opened): follow it.
  useEffect(() => {
    const m = migData?.biMetaMigrationStatus;
    if (!m) return;
    setMigration(m);
    if (["starting", "running"].includes(m.state) && !migPollRef.current) pollMigration();
  }, [migData]); // eslint-disable-line react-hooks/exhaustive-deps

  const onEngineChange = (engine: string) => {
    const port = form.getFieldValue(["metaDb", "port"]);
    if (!port || DB_ENGINES.some((e) => e.port === port)) {
      form.setFieldValue(["metaDb", "port"], DB_ENGINES.find((e) => e.value === engine)?.port);
    }
    if (engine !== "postgresql") form.setFieldValue(["metaDb", "sslmode"], "");
  };

  const runDbTest = async (): Promise<TestResult> => {
    const values = await form.validateFields([
      ["metaDb", "host"],
      ["metaDb", "port"],
      ["metaDb", "database"],
      ["metaDb", "username"],
    ]);
    setDbResult(null);
    try {
      const res = await testDb({ variables: { input: { ...form.getFieldValue("metaDb"), ...values.metaDb } } });
      const r = res.data?.biTestMetaDb as TestResult;
      setDbResult(r);
      return r;
    } catch (e) {
      const r = { ok: false, message: gqlError(e) };
      setDbResult(r);
      return r;
    }
  };

  const runRedisTest = async (): Promise<TestResult> => {
    await form.validateFields([["cache", "host"], ["cache", "port"]]);
    setRedisResult(null);
    try {
      const res = await testRedis({ variables: { input: form.getFieldValue("cache") } });
      const r = res.data?.biTestMetaRedis as TestResult;
      setRedisResult(r);
      return r;
    } catch (e) {
      const r = { ok: false, message: gqlError(e) };
      setRedisResult(r);
      return r;
    }
  };

  /** Warn before pointing Superset at a different database. */
  const confirmDbSwitch = (values: any) =>
    new Promise<boolean>((resolve) => {
      const prev = status?.config?.metaDb;
      const next = values.metaDb;
      const changed =
        prev && (prev.engine !== next.engine || prev.host !== next.host || Number(prev.port) !== Number(next.port) || prev.database !== next.database);
      if (!changed) return resolve(true);
      Modal.confirm({
        title: "Switch the BI engine to a different metadata database?",
        content: (
          <div className="text-sm">
            <p>
              The BI engine will now use <b>{next.host}:{next.port}/{next.database}</b>.
            </p>
            <p>
              Data sources, datasets, charts and dashboards stored in the current database are <b>not copied</b>. They stay in{" "}
              <b>{prev.host}:{prev.port}/{prev.database}</b> and come back if you switch back.
            </p>
            <p>An empty database is initialised automatically on the first start (this can take a few minutes).</p>
          </div>
        ),
        okText: "Switch",
        onOk: () => resolve(true),
        onCancel: () => resolve(false),
      });
    });

  const save = async (skipConfirm = false): Promise<boolean> => {
    const values = await form.validateFields();
    if (!skipConfirm && !(await confirmDbSwitch(values))) return false;
    try {
      await saveCfg({ variables: { input: values } });
      await refetch();
      return true;
    } catch (e) {
      message.error(gqlError(e));
      return false;
    }
  };

  const onSave = async () => {
    if (await save()) message.success("Saved. Click \"Save & Apply\" when you want the BI engine to use it.");
  };

  const onSaveAndRestart = async () => {
    const values = await form.validateFields();
    setApplying("Testing the metadata database...");
    const db = await runDbTest();
    if (!db?.ok) {
      setApplying(null);
      return message.error("Could not connect to the metadata database. Check the details and try again.");
    }
    if (values.cache.engine === "redis") {
      setApplying("Testing Redis...");
      const r = await runRedisTest();
      if (!r?.ok) {
        setApplying(null);
        return message.error("Could not connect to Redis. Check the details and try again.");
      }
    }
    setApplying("Saving...");
    if (!(await save())) return setApplying(null);
    await applyAndWait();
  };

  /** Pushes the saved settings to the BI engine and waits until it runs with them. */
  const applyAndWait = async () => {
    setApplying("Applying to the BI engine...");
    try {
      const res = await applyCfg();
      const r = res.data?.biApplyMetaConfig;
      if (!r?.ok) {
        setApplying(null);
        return message.error(r?.message || "Could not apply the settings");
      }
    } catch (e) {
      setApplying(null);
      return message.error(gqlError(e));
    }

    // Poll until Superset is back with the new settings (up to 6 minutes).
    const started = Date.now();
    setApplying("The BI engine is restarting with the new settings. This usually takes under a minute (a few minutes for a new, empty database)...");
    if (pollRef.current) window.clearInterval(pollRef.current);
    pollRef.current = window.setInterval(async () => {
      const { data: d } = await refetch().catch(() => ({ data: null as any }));
      const s = d?.biMetaConfig;
      if (s?.applied) {
        window.clearInterval(pollRef.current!);
        pollRef.current = null;
        setApplying(null);
        message.success("Done. The BI engine is now using the new connection.");
      } else if (s?.fellBack) {
        window.clearInterval(pollRef.current!);
        pollRef.current = null;
        setApplying(null);
        message.error("The BI engine could not connect with the new settings and kept the previous ones. See the status above.");
      } else if (Date.now() - started > 6 * 60 * 1000) {
        window.clearInterval(pollRef.current!);
        pollRef.current = null;
        setApplying(null);
        message.warning("The BI engine is taking longer than expected. Refresh this page in a few minutes.");
      }
    }, 5000);
  };

  // ── Copy the BI data to another database ───────────────────
  const pollMigration = () => {
    if (migPollRef.current) window.clearInterval(migPollRef.current);
    migPollRef.current = window.setInterval(async () => {
      const { data: d } = await refetchMig().catch(() => ({ data: null as any }));
      const m = d?.biMetaMigrationStatus;
      if (!m) return;
      setMigration(m);
      if (["starting", "running"].includes(m.state)) return;
      window.clearInterval(migPollRef.current!);
      migPollRef.current = null;
      const target = switchAfterCopy.current;
      switchAfterCopy.current = null;
      if (m.state === "done" && target) {
        // Switch over with the values the copy was started with.
        form.setFieldsValue(target);
        message.success("All BI data copied. Switching the BI engine to the new database...");
        setApplying("Saving...");
        if (!(await save(true))) return setApplying(null);
        await applyAndWait();
      } else if (m.state === "failed") {
        message.error("The copy failed. The BI engine still uses the current database.");
      }
    }, 3000);
  };

  const onMigrate = async () => {
    const values = await form.validateFields();
    const next = values.metaDb;
    if (sameDb(next, runtime?.metaDb)) return message.warning("Enter a different database than the one in use.");

    const ok = await new Promise<boolean>((resolve) =>
      Modal.confirm({
        title: "Copy all BI data and switch to the new database?",
        width: 560,
        content: (
          <div className="text-sm">
            <p>
              From <b>{dbLabel(runtime?.metaDb)}</b>
              <br />
              To <b>{dbLabel(next)}</b>
            </p>
            <p>
              Data sources, datasets, charts, dashboards, saved queries, users and settings are copied with the same IDs. When the copy is
              complete the BI engine switches to the new database and restarts.
            </p>
            <p>The current database is not changed. It stays as a backup.</p>
            {replaceTarget && (
              <p className="text-red-600">
                <b>Any BI data already in the target database will be deleted.</b>
              </p>
            )}
            <p>Do not create or edit charts and dashboards until it is finished.</p>
          </div>
        ),
        okText: "Copy & switch",
        okButtonProps: { danger: replaceTarget },
        onOk: () => resolve(true),
        onCancel: () => resolve(false),
      }),
    );
    if (!ok) return;

    const db = await runDbTest();
    if (!db?.ok) return message.error("Could not connect to the target database. Check the details and try again.");
    if (db.supersetSchema && (db.dashboards || db.charts) && !replaceTarget) {
      return message.error("The target database already contains BI data. Choose an empty database or tick \"Replace\".");
    }
    if (values.cache.engine === "redis") {
      const r = await runRedisTest();
      if (!r?.ok) return message.error("Could not connect to Redis. Check the cache details and try again.");
    }

    try {
      const res = await startMigration({ variables: { input: { metaDb: next, replace: replaceTarget, skipLogs } } });
      const r = res.data?.biStartMetaMigration;
      if (!r?.ok) return message.error(r?.message || "Could not start the copy");
    } catch (e) {
      return message.error(gqlError(e));
    }
    switchAfterCopy.current = values;
    setMigration({ state: "starting", step: "Starting" });
    pollMigration();
  };

  const onReset = () => {
    const d = runtime?.defaults?.metaDb;
    Modal.confirm({
      title: "Switch back to the installation default?",
      content: (
        <div className="text-sm">
          <p>
            The BI engine will use <b>{dbLabel(d)}</b> again (from <code>superset/.env</code>) and restart.
          </p>
          <p>The connection saved in CX is removed. BI data in other databases is not deleted or copied.</p>
        </div>
      ),
      okText: "Switch back",
      onOk: async () => {
        try {
          const res = await resetCfg();
          const r = res.data?.biResetMetaConfig;
          if (!r?.ok) return message.error(r?.message || "Could not switch back");
        } catch (e) {
          return message.error(gqlError(e));
        }
        setApplying("The BI engine is restarting with the installation default...");
        const started = Date.now();
        if (pollRef.current) window.clearInterval(pollRef.current);
        pollRef.current = window.setInterval(async () => {
          const { data: dd } = await refetch().catch(() => ({ data: null as any }));
          const rt = dd?.biMetaConfig?.runtime;
          const back = rt?.source === "env" && !dd?.biMetaConfig?.configured;
          if (back || Date.now() - started > 4 * 60 * 1000) {
            window.clearInterval(pollRef.current!);
            pollRef.current = null;
            setApplying(null);
            if (dd?.biMetaConfig) form.setFieldsValue(dd.biMetaConfig.config || DEFAULTS);
            if (back) message.success("The BI engine is using the installation default again.");
            else message.warning("The BI engine is taking longer than expected. Refresh this page in a few minutes.");
          }
        }, 5000);
      },
    });
  };

  /** Fills the form with the installation default (password must be typed). */
  const useDefaultValues = () => {
    const d = runtime?.defaults;
    if (!d) return;
    form.setFieldsValue({
      metaDb: { ...d.metaDb, port: Number(d.metaDb.port), password: "" },
      cache: { ...d.cache, port: Number(d.cache.port) || 6379, dbIndex: Number(d.cache.dbIndex ?? 1), password: "" },
    });
    message.info("Default values filled in. Enter the password to test or save.");
  };

  const busy = !!applying || saving || copyRunning;

  return (
    <StudioShell
      title="Metadata Connection"
      actions={
        <>
          <Button onClick={onSave} loading={saving && !applying} disabled={busy || loading}>
            Save
          </Button>
          <Button type="primary" icon={<i className="ti ti-refresh" />} onClick={onSaveAndRestart} loading={!!applying} disabled={loading}>
            Save &amp; Apply
          </Button>
        </>
      }
    >
      <Spin spinning={loading && !status}>
        <StatusPanel status={status} runtime={runtime} applying={applying} />
        <ConnectionsPanel runtime={runtime} busy={busy} onUseDefaults={useDefaultValues} onReset={onReset} />

        <Form form={form} layout="vertical" initialValues={DEFAULTS} disabled={busy} requiredMark={false}>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))" }}>
            {/* ── Metadata database ─────────────────────── */}
            <div className="bi-card p-4">
              <div className="flex justify-between items-center mb-2">
                <div>
                  <div className="font-semibold text-base">
                    <i className="ti ti-database me-1" /> Metadata database
                  </div>
                  <div className="text-xs text-gray-500">Where the BI engine stores data sources, datasets, charts and dashboards.</div>
                </div>
                <Button icon={<i className="ti ti-plug-connected" />} loading={testingDb} onClick={runDbTest}>
                  Test
                </Button>
              </div>

              <Form.Item name={["metaDb", "engine"]} label="Database type">
                <Segmented block options={DB_ENGINES.map((e) => ({ value: e.value, label: e.label }))} onChange={(v) => onEngineChange(String(v))} />
              </Form.Item>
              <div className="grid gap-x-3" style={{ gridTemplateColumns: "1fr 120px" }}>
                <Form.Item name={["metaDb", "host"]} label="Host" rules={[{ required: true, message: "Host is required" }]}>
                  <Input placeholder="192.168.1.10 or db.example.com" />
                </Form.Item>
                <Form.Item name={["metaDb", "port"]} label="Port" rules={[{ required: true }]}>
                  <InputNumber min={1} max={65535} className="w-full" />
                </Form.Item>
              </div>
              <Form.Item name={["metaDb", "database"]} label="Database name" rules={[{ required: true, message: "Database name is required" }]}>
                <Input placeholder="superset_meta" />
              </Form.Item>
              <div className="grid gap-x-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
                <Form.Item name={["metaDb", "username"]} label="Username" rules={[{ required: true, message: "Username is required" }]}>
                  <Input autoComplete="off" />
                </Form.Item>
                <Form.Item name={["metaDb", "password"]} label="Password" extra={status?.config?.metaDb?.password ? "Leave as is to keep the saved password" : undefined}>
                  <Input.Password autoComplete="new-password" />
                </Form.Item>
              </div>
              {dbEngine === "postgresql" && (
                <Form.Item name={["metaDb", "sslmode"]} label="SSL mode">
                  <Select options={SSL_MODES} />
                </Form.Item>
              )}
              <TestResultView result={dbResult} kind="db" />
            </div>

            {/* ── Cache ─────────────────────────────────── */}
            <div className="bi-card p-4">
              <div className="flex justify-between items-center mb-2">
                <div>
                  <div className="font-semibold text-base">
                    <i className="ti ti-bolt me-1" /> Cache
                  </div>
                  <div className="text-xs text-gray-500">Query results, filter state and chart cache.</div>
                </div>
                {cacheEngine === "redis" && (
                  <Button icon={<i className="ti ti-plug-connected" />} loading={testingRedis} onClick={runRedisTest}>
                    Test
                  </Button>
                )}
              </div>

              <Form.Item name={["cache", "engine"]} label="Cache type">
                <Segmented block options={CACHE_ENGINES} />
              </Form.Item>
              {cacheEngine === "redis" ? (
                <>
                  <div className="grid gap-x-3" style={{ gridTemplateColumns: "1fr 120px" }}>
                    <Form.Item
                      name={["cache", "host"]}
                      label="Host"
                      rules={[{ required: true, message: "Host is required" }]}
                      extra={
                        <span>
                          <a onClick={() => form.setFieldValue(["cache", "host"], "redis")}>redis</a> = the Redis installed with the BI engine ·{" "}
                          <a onClick={() => form.setFieldValue(["cache", "host"], "host.docker.internal")}>host.docker.internal</a> = a Redis
                          or Memurai running on the BI engine's own server
                        </span>
                      }
                    >
                      <Input placeholder="redis" />
                    </Form.Item>
                    <Form.Item name={["cache", "port"]} label="Port" rules={[{ required: true }]}>
                      <InputNumber min={1} max={65535} className="w-full" />
                    </Form.Item>
                  </div>
                  <div className="grid gap-x-3" style={{ gridTemplateColumns: "1fr 160px" }}>
                    <Form.Item name={["cache", "password"]} label="Password (optional)">
                      <Input.Password autoComplete="new-password" />
                    </Form.Item>
                    <Form.Item name={["cache", "dbIndex"]} label="First DB index" extra="Uses 4 DBs from here. Keep DB 0 reserved">
                      <InputNumber min={0} max={12} className="w-full" />
                    </Form.Item>
                  </div>
                  <TestResultView result={redisResult} kind="redis" />
                  <div className="text-xs text-gray-500">
                    The Test button connects from the CX server. If CX runs outside Docker, the bundled host name <code>redis</code> cannot be tested
                    from here, but the BI engine can still use it. <code>host.docker.internal</code> is tested as 127.0.0.1 on the CX server.
                  </div>
                </>
              ) : (
                <Alert
                  type="warning"
                  showIcon
                  message="In-memory cache"
                  description="Each BI engine worker keeps its own cache and it is lost on restart. Fine for testing; use Redis in production."
                />
              )}
            </div>
          </div>
        </Form>

        {/* ── Copy BI data to another database ───────── */}
        {runtime?.endpoint && (
          <div className="bi-card p-4 mt-3">
            <div className="flex justify-between items-start gap-3 flex-wrap">
              <div style={{ maxWidth: 720 }}>
                <div className="font-semibold text-base">
                  <i className="ti ti-database-export me-1" /> Move BI data to another database
                </div>
                <div className="text-xs text-gray-500">
                  Copies everything from the database in use ({dbLabel(runtime.metaDb)}) to the database entered above, keeping the same IDs, then
                  switches the BI engine to it. PostgreSQL and MySQL in either direction. The current database is only read and stays as a backup.
                </div>
                <div className="mt-2 flex flex-col gap-1">
                  <Checkbox checked={skipLogs} onChange={(e) => setSkipLogs(e.target.checked)} disabled={busy}>
                    Skip the activity log (recommended, it can be very large)
                  </Checkbox>
                  <Checkbox checked={replaceTarget} onChange={(e) => setReplaceTarget(e.target.checked)} disabled={busy}>
                    <span className={replaceTarget ? "text-red-600" : undefined}>Replace the BI data in the target database</span>
                  </Checkbox>
                </div>
              </div>
              <Button
                type="primary"
                icon={<i className="ti ti-arrows-exchange" />}
                onClick={onMigrate}
                disabled={busy || loading || targetIsCurrent}
                loading={copyRunning}
                title={targetIsCurrent ? "Enter a different database above first" : undefined}
              >
                Copy data &amp; switch
              </Button>
            </div>
            {targetIsCurrent && !copyRunning && (
              <div className="text-xs text-gray-500 mt-2">Enter the new database in the form above (and test it) to enable this.</div>
            )}
            <MigrationView migration={migration} />
          </div>
        )}
      </Spin>
    </StudioShell>
  );
}

function ConnectionsPanel({ runtime, busy, onUseDefaults, onReset }: { runtime: any; busy: boolean; onUseDefaults: () => void; onReset: () => void }) {
  if (!runtime?.endpoint) return null;
  const d = runtime.defaults;
  const onDefault = runtime.source === "env";
  return (
    <div className="grid gap-3 mb-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))" }}>
      <div className="bi-card p-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="font-semibold">In use now</span>
          <Tag color={runtime.source === "last-good" ? "red" : onDefault ? "blue" : "green"}>{SOURCE_LABEL[runtime.source] || runtime.source || "-"}</Tag>
        </div>
        <Descriptions size="small" column={1}>
          <Descriptions.Item label="Metadata database">{dbLabel(runtime.metaDb)}</Descriptions.Item>
          <Descriptions.Item label="User">{runtime.metaDb?.username || "-"}</Descriptions.Item>
          <Descriptions.Item label="Cache">
            {runtime.cache?.engine === "none" ? "In-memory" : `Redis · ${runtime.cache?.host}:${runtime.cache?.port} (DB ${runtime.cache?.dbIndex}+)`}
          </Descriptions.Item>
        </Descriptions>
      </div>
      <div className="bi-card p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="font-semibold">
            Installation default <span className="text-xs text-gray-500 font-normal">(superset/.env)</span>
          </span>
          {d && (
            <span className="flex gap-2">
              <Button size="small" onClick={onUseDefaults} disabled={busy}>
                Fill form
              </Button>
              {!onDefault && (
                <Button size="small" onClick={onReset} disabled={busy}>
                  Switch back to default
                </Button>
              )}
            </span>
          )}
        </div>
        {d ? (
          <Descriptions size="small" column={1}>
            <Descriptions.Item label="Metadata database">
              {dbLabel(d.metaDb)}
              {sameDb(d.metaDb, runtime.metaDb) && <Tag className="ms-2">in use</Tag>}
            </Descriptions.Item>
            <Descriptions.Item label="User">
              {d.metaDb?.username || "-"}
              {d.metaDb?.sslmode ? ` · SSL ${d.metaDb.sslmode}` : ""} · password {d.metaDb?.hasPassword ? "set" : "not set"}
            </Descriptions.Item>
            <Descriptions.Item label="Cache">
              {d.cache?.engine === "none" ? "In-memory" : `Redis · ${d.cache?.host}:${d.cache?.port} (DB ${d.cache?.dbIndex}+)`}
            </Descriptions.Item>
          </Descriptions>
        ) : (
          <div className="text-sm text-gray-500">Update the BI engine once to see the installation default here.</div>
        )}
      </div>
    </div>
  );
}

function MigrationView({ migration }: { migration: any }) {
  if (!migration || ["idle", undefined].includes(migration.state)) return null;
  if (migration.supported === false) return null;
  const running = ["starting", "running"].includes(migration.state);
  const pct = migration.totalRows ? Math.min(100, Math.round((100 * (migration.copiedRows || 0)) / migration.totalRows)) : running ? 0 : 100;
  const tables: any[] = (migration.tables || []).filter((t: any) => t.rows > 0 || t.skipped);
  const when = (s?: number) => (s ? new Date(s * 1000).toLocaleString() : "");

  return (
    <div className="mt-3">
      {migration.state === "failed" ? (
        <Alert type="error" showIcon message="The copy failed. Nothing was switched." description={<span style={{ whiteSpace: "pre-wrap" }}>{migration.error}</span>} />
      ) : migration.state === "done" ? (
        <Alert
          type="success"
          showIcon
          message={`Copy finished ${when(migration.finishedAt)}`}
          description={`${(migration.copiedRows || 0).toLocaleString()} rows copied to ${dbLabel(migration.target)}.`}
        />
      ) : (
        <>
          <div className="text-sm mb-1">
            <Spin size="small" className="me-2" />
            {migration.step || "Working"}...
          </div>
          <Progress percent={pct} status="active" />
          <div className="text-xs text-gray-500">
            {(migration.copiedRows || 0).toLocaleString()} / {(migration.totalRows || 0).toLocaleString()} rows
            {migration.target ? ` → ${dbLabel(migration.target)}` : ""}
          </div>
        </>
      )}
      {tables.length > 0 && (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer text-gray-500">Tables ({tables.length})</summary>
          <div className="grid gap-x-4 mt-1" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
            {tables.map((t) => (
              <div key={t.name} className="flex justify-between">
                <span>{t.name}</span>
                <span className="text-gray-500">{t.skipped ? "skipped" : `${t.copied.toLocaleString()} / ${t.rows.toLocaleString()}`}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function TestResultView({ result, kind }: { result: TestResult; kind: "db" | "redis" }) {
  if (!result) return null;
  if (!result.ok) return <Alert className="mb-3" type="error" showIcon message="Connection failed" description={result.message} />;
  return (
    <Alert
      className="mb-3"
      type="success"
      showIcon
      message={`${result.message}${result.ms != null ? ` (${result.ms} ms)` : ""}`}
      description={
        kind === "db" ? (
          <div className="text-xs">
            <div>{result.serverVersion}</div>
            {result.supersetSchema && (
              <div>
                Existing BI data found
                {result.dashboards != null && `: ${result.dashboards} dashboards, ${result.charts} charts`}
              </div>
            )}
          </div>
        ) : undefined
      }
    />
  );
}

function StatusPanel({ status, runtime, applying }: { status: any; runtime: any; applying: string | null }) {
  if (!status) return null;
  if (applying) return <Alert className="mb-3" type="info" showIcon icon={<Spin size="small" />} message={applying} />;

  let state: { color: string; text: string };
  if (!runtime) state = { color: "default", text: "Unknown" };
  else if (runtime.notConfigured) state = { color: "orange", text: "BI engine not connected" };
  else if (!runtime.reachable) state = { color: "red", text: "BI engine not responding" };
  else if (!runtime.endpoint) state = { color: "orange", text: "BI engine needs an update" };
  else if (status.fellBack) state = { color: "red", text: "New settings failed - previous ones kept" };
  else if (status.applied) state = { color: "green", text: "Active" };
  else if (status.configured) state = { color: "gold", text: "Saved, not applied yet" };
  else state = { color: "blue", text: "Using the installation defaults" };

  return (
    <div className="bi-card p-3 mb-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="font-semibold">BI engine status</span>
        <Tag color={state.color}>{state.text}</Tag>
      </div>
      {status.fellBack && runtime?.error && (
        <Alert className="mt-2" type="error" showIcon message="Why the new settings were not used" description={runtime.error} />
      )}
      {runtime?.notConfigured && (
        <div className="text-sm text-gray-500">Set the BI engine address and login in General Settings → BI Tools first.</div>
      )}
      {runtime && !runtime.reachable && !runtime.notConfigured && (
        <div className="text-sm text-gray-500">
          The BI engine did not answer ({runtime.message}). If it was just restarted, wait a minute and refresh.
        </div>
      )}
      {runtime?.reachable && !runtime.endpoint && (
        <div className="text-sm text-gray-500">
          The installed BI engine is an older version without this feature. Ask your administrator to update it once.
        </div>
      )}
      {!status.configured && runtime?.endpoint && (
        <div className="text-sm text-gray-500 mt-1">
          The form below shows the current connection. Enter the password and click “Save &amp; Apply” to manage it from here.
        </div>
      )}
      {status.configured && !status.applied && !status.fellBack && runtime?.endpoint && (
        <div className="text-sm text-gray-500 mt-1">Click “Save &amp; Apply” to switch the BI engine to the saved settings.</div>
      )}
    </div>
  );
}
