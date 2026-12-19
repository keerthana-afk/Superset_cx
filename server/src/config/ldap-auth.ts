import crypto from "crypto";
import dns from "dns";
import net from "net";
import tls from "tls";
import { buildSSLOptions } from "../utils/ssl-utils";

/**
 * LDAP login and Test Connection.
 * The URL decides encryption. Secure Connection decides whether an encrypted
 * connection checks the certificate against the trust store.
 * Passwords are never written to the log.
 */

const CONNECT_TIMEOUT_MS = 10000;
const PLAIN_PORT_TLS_PROBE_MS = 3000;
const TLS_ONLY_PORTS = [636, 3269];

export interface LDAPConfig {
  url: string;
  bindDN: string;
  bindCredentials: string;
  searchBase: string;
  searchFilter: string;
  secureConnectionEnabled?: boolean;
  use_secure_connection?: boolean;
}

export interface LDAPUserProfile {
  dn: string;
  mail?: string;
  cn?: string;
  sn?: string;
  givenName?: string;
  sAMAccountName?: string;
  userPrincipalName?: string;
}

export type LdapStepStatus = "ok" | "warn" | "fail" | "skip";

export interface LdapStep {
  step: string;
  status: LdapStepStatus;
  message: string;
  ms?: number;
  hint?: string;
  detail?: Record<string, unknown>;
}

export interface LdapTrace {
  traceId: string;
  mode: "login" | "test";
  startedAt: string;
  totalMs?: number;
  steps: LdapStep[];
}

export interface LDAPAuthResult {
  success: boolean;
  user?: LDAPUserProfile;
  error?: string;
  code?: string;
  hint?: string;
  traceId?: string;
  trace?: LdapTrace;
}

const LOG_LEVEL: Record<LdapStepStatus, "log" | "warn" | "error"> = {
  ok: "log",
  skip: "log",
  warn: "warn",
  fail: "error",
};

export function logLdapStep(trace: LdapTrace, step: LdapStep): void {
  trace.steps.push(step);
  const ms = step.ms != null ? ` (${step.ms}ms)` : "";
  const hint = step.hint ? ` | hint: ${step.hint}` : "";
  const line = `[LDAP][${trace.traceId}] ${step.step} ${step.status.toUpperCase()}${ms} ${step.message}${hint}`;
  console[LOG_LEVEL[step.status]](line);
}

class TraceRecorder {
  readonly trace: LdapTrace;
  private readonly t0 = Date.now();

  constructor(mode: "login" | "test") {
    this.trace = {
      traceId: crypto.randomBytes(4).toString("hex"),
      mode,
      startedAt: new Date().toISOString(),
      steps: [],
    };
  }

  record(
    step: string,
    status: LdapStepStatus,
    message: string,
    extra: Omit<LdapStep, "step" | "status" | "message"> = {},
  ) {
    logLdapStep(this.trace, { step, status, message, ...extra });
  }

  async time<T>(fn: () => Promise<T>): Promise<{ ms: number; value?: T; error?: unknown }> {
    const t = Date.now();
    try {
      const value = await fn();
      return { ms: Date.now() - t, value };
    } catch (error) {
      return { ms: Date.now() - t, error };
    }
  }

  finish(result: LDAPAuthResult): LDAPAuthResult {
    this.trace.totalMs = Date.now() - this.t0;
    this.record(
      "result",
      result.success ? "ok" : "fail",
      result.success
        ? `${this.trace.mode} succeeded`
        : `${this.trace.mode} failed code=${result.code} error=${result.error}`,
      { ms: this.trace.totalMs, hint: result.success ? undefined : result.hint },
    );
    return { ...result, traceId: this.trace.traceId, trace: this.trace };
  }
}

interface ParsedLdapUrl {
  scheme: "ldap" | "ldaps";
  host: string;
  port: number;
}

const isSecure = (config: LDAPConfig) =>
  !!(config.secureConnectionEnabled || config.use_secure_connection);

function parseLdapUrl(raw: string | undefined): ParsedLdapUrl | string {
  const value = (raw || "").trim();
  if (!value) return "LDAP URL is empty";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return `LDAP URL is not valid: ${value}`;
  }
  const scheme = url.protocol.replace(":", "").toLowerCase();
  if (scheme !== "ldap" && scheme !== "ldaps") {
    return `LDAP URL must start with ldap:// or ldaps:// (got ${scheme}://)`;
  }
  return {
    scheme: scheme as "ldap" | "ldaps",
    host: url.hostname.replace(/^\[|\]$/g, ""),
    port: Number(url.port) || (scheme === "ldaps" ? 636 : 389),
  };
}

function usesTls(parsed: ParsedLdapUrl): boolean {
  return parsed.scheme === "ldaps" || TLS_ONLY_PORTS.includes(parsed.port);
}

export function splitDomainLogin(
  login: string | undefined,
): { domain: string; username: string } | null {
  const m = String(login || "")
    .trim()
    .match(/^([^\\/\s@]+)[\\/]([^\\/\s]+)$/);
  return m ? { domain: m[1], username: m[2] } : null;
}

function escapeLDAPFilter(input: string): string {
  return input
    .replace(/\\/g, "\\5c")
    .replace(/\*/g, "\\2a")
    .replace(/\(/g, "\\28")
    .replace(/\)/g, "\\29")
    .replace(/\0/g, "\\00")
    .replace(/\//g, "\\2f");
}

function buildSearchFilter(config: LDAPConfig, username: string): string {
  let searchFilter = config.searchFilter || "(sAMAccountName={{username}})";
  if (!searchFilter.includes("{{username}}") && !searchFilter.includes("=")) {
    searchFilter = `(${searchFilter}={{username}})`;
  }
  searchFilter = searchFilter.replace("{{username}}", escapeLDAPFilter(username));
  if (!searchFilter.trim().startsWith("(")) {
    searchFilter = `(${searchFilter.trim()})`;
  }
  return searchFilter;
}

function getTlsOptions(config: LDAPConfig): tls.ConnectionOptions {
  return isSecure(config)
    ? (buildSSLOptions("LDAP", true, false) as tls.ConnectionOptions)
    : { rejectUnauthorized: false };
}

function stillCiphertext(value: string | undefined): boolean {
  return !!value && value.replace(/ /g, "+").startsWith("U2FsdGVkX1");
}

function bindIdentityKind(bindDN: string | undefined): string {
  const dn = (bindDN || "").trim();
  if (!dn) return "empty";
  if (dn.includes("=")) return "dn";
  if (dn.includes("@")) return "upn";
  if (dn.includes("\\")) return "down-level";
  return "bare-username";
}

const AD_SUBSTATUS: Record<string, { code: string; error: string }> = {
  "525": { code: "USER_NOT_FOUND", error: "LDAP account was not found" },
  "52e": { code: "INVALID_CREDENTIALS", error: "Invalid username or password" },
  "530": { code: "LOGON_TIME_RESTRICTED", error: "Account is not permitted to log on at this time" },
  "531": { code: "WORKSTATION_RESTRICTED", error: "Account is not permitted to log on from this workstation" },
  "532": { code: "PASSWORD_EXPIRED", error: "LDAP password has expired" },
  "533": { code: "ACCOUNT_DISABLED", error: "LDAP account is disabled" },
  "701": { code: "ACCOUNT_EXPIRED", error: "LDAP account has expired" },
  "773": { code: "PASSWORD_MUST_CHANGE", error: "LDAP password must be changed before logon" },
  "775": { code: "ACCOUNT_LOCKED", error: "LDAP account is locked" },
};

const CONNECTION_ERROR =
  /econnreset|econnrefused|enotfound|eai_again|ehostunreach|enetunreach|epipe|socket hang up|connection closed|socket disconnected|tls|ssl|wrong version number|certificate|cert_|self.signed/i;
const TIMEOUT_ERROR = /timeout|timed out|etimedout/i;

function describeLdapError(error: unknown) {
  const err = error as { message?: string; name?: string; code?: unknown };
  const message = String(err?.message || error || "Unknown LDAP error");
  const dataMatch = message.match(/data ([0-9a-f]{3,})/i);
  return {
    message,
    dataCode: dataMatch?.[1]?.toLowerCase(),
    name: err?.name || "Error",
    resultCode: typeof err?.code === "number" ? err.code : undefined,
    errno: typeof err?.code === "string" ? err.code : undefined,
  };
}

function connectionHint(config: LDAPConfig, message: string): string {
  const parsed = parseLdapUrl(config.url);
  const scheme = typeof parsed !== "string" && usesTls(parsed) ? "ldaps" : "ldap";
  if (/certificate|cert_|self.signed|unable to verify|altname/i.test(message)) {
    return 'The server certificate is not trusted. Add the issuing CA to the trust store, or turn off Secure Connection to skip certificate verification.';
  }
  if (/wrong version number|packet length/i.test(message)) {
    return "The port speaks plain LDAP, not TLS. Use ldap:// on this port, or ldaps:// with port 636.";
  }
  if (/econnrefused/i.test(message)) {
    return "Nothing is listening on that host/port, or a firewall rejects it.";
  }
  if (/enotfound|eai_again/i.test(message)) {
    return "The host name does not resolve from this server. Check DNS or use the IP address.";
  }
  return scheme === "ldaps"
    ? "The server closed the TLS connection. Confirm LDAPS on the directory server, or test with ldap://host:389."
    : "The server closed the connection before replying. Check that ldap:// uses port 389 and ldaps:// uses port 636.";
}

type Stage = "service_bind" | "search" | "user_bind";

function classifyLdapError(stage: Stage, error: unknown, config: LDAPConfig) {
  const info = describeLdapError(error);
  const detail = {
    errorName: info.name,
    resultCode: info.resultCode,
    adDataCode: info.dataCode,
    errno: info.errno,
    rawMessage: info.message,
  };
  if (info.resultCode == null && TIMEOUT_ERROR.test(info.message)) {
    return {
      code: "CONNECTION_TIMEOUT",
      error: `LDAP server did not respond in time (${info.message})`,
      hint: "Check that the host and port are reachable from this server.",
      detail,
    };
  }
  if (info.resultCode == null && CONNECTION_ERROR.test(info.message)) {
    return {
      code: "CLIENT_ERROR",
      error: `LDAP connection failed (${info.message})`,
      hint: connectionHint(config, info.message),
      detail,
    };
  }
  const ad = info.dataCode ? AD_SUBSTATUS[info.dataCode] : undefined;
  const invalidCredentials =
    info.resultCode === 49 || /invalid credentials/i.test(info.message) || !!ad;
  if (info.resultCode === 8) {
    return {
      code: stage === "service_bind" ? "SERVICE_BIND_FAILED" : "LDAP_ERROR",
      error: "LDAP server requires a stronger authentication (signing or TLS)",
      hint: "Use ldaps:// on port 636.",
      detail,
    };
  }
  if (stage === "service_bind") {
    const kind = bindIdentityKind(config.bindDN);
    return {
      code: "SERVICE_BIND_FAILED",
      error: `LDAP service account bind failed: ${ad?.error || (invalidCredentials ? "invalid bind DN or password" : info.message)}`,
      hint: invalidCredentials
        ? kind === "bare-username"
          ? "Bind DN must be a distinguished name (CN=...,DC=...) or user@domain, not a bare username."
          : "Check the bind DN and bind password of the service account."
        : undefined,
      detail,
    };
  }
  if (stage === "user_bind") {
    if (ad) return { code: ad.code, error: ad.error, detail };
    if (invalidCredentials) {
      return { code: "INVALID_CREDENTIALS", error: "Invalid username or password", detail };
    }
    return { code: "LDAP_ERROR", error: info.message || "LDAP authentication failed", detail };
  }
  if (info.resultCode === 32) {
    return {
      code: "SEARCH_ERROR",
      error: `Search base does not exist: ${config.searchBase}`,
      hint: "Check the search base DN.",
      detail,
    };
  }
  return {
    code: "SEARCH_ERROR",
    error: `LDAP user search failed: ${info.message}`,
    detail,
  };
}

function checkConfig(rec: TraceRecorder, config: LDAPConfig): ParsedLdapUrl | LDAPAuthResult {
  const parsed = parseLdapUrl(config?.url);
  const secure = isSecure(config);
  const bindKind = bindIdentityKind(config?.bindDN);
  if (typeof parsed === "string") {
    rec.record("config", "fail", parsed);
    return { success: false, code: "CONFIG_ERROR", error: parsed, hint: "Use ldap://host:389 or ldaps://host:636." };
  }
  const warnings: string[] = [];
  if (parsed.scheme === "ldap" && TLS_ONLY_PORTS.includes(parsed.port)) {
    warnings.push(`ldap:// on port ${parsed.port} is connected with TLS. Change the URL to ldaps://.`);
  }
  if (parsed.scheme === "ldaps" && [389, 3268].includes(parsed.port)) {
    warnings.push(`ldaps:// on port ${parsed.port} will fail. Use port 636 or ldap://.`);
  }
  if (secure && !usesTls(parsed)) {
    warnings.push("Secure Connection is on, but the URL is ldap://, so the setting has no effect.");
  }
  if (bindKind === "bare-username") {
    warnings.push("Bind DN is a bare username. Active Directory needs CN=...,DC=... or user@domain.");
  }
  if (!config.searchBase?.trim()) warnings.push("Search base is empty.");
  rec.record(
    "config",
    warnings.length ? "warn" : "ok",
    `${parsed.scheme}://${parsed.host}:${parsed.port} secure=${secure}${warnings.length ? ` - ${warnings.join(" ")}` : ""}`,
  );
  return parsed;
}

function checkSecrets(rec: TraceRecorder, config: LDAPConfig, password: string | undefined): LDAPAuthResult | null {
  if (stillCiphertext(config.bindDN) || stillCiphertext(config.bindCredentials)) {
    const r = {
      success: false,
      code: "CONFIG_DECRYPT_FAILED",
      error: "LDAP bind secret could not be decrypted",
      hint: "Re-enter the bind password and save the LDAP configuration.",
    };
    rec.record("secrets", "fail", r.error, { hint: r.hint });
    return r;
  }
  if (password && stillCiphertext(password)) {
    const r = {
      success: false,
      code: "PASSWORD_DECRYPT_FAILED",
      error: "Login password could not be decrypted",
      hint: "The client encryption key does not match the server.",
    };
    rec.record("secrets", "fail", r.error, { hint: r.hint });
    return r;
  }
  if (!config.bindDN?.trim() || !config.bindCredentials?.trim()) {
    const r = {
      success: false,
      code: "SERVICE_BIND_FAILED",
      error: "LDAP bind DN or bind password is empty",
      hint: "Enter the service account bind DN and password.",
    };
    rec.record("secrets", "fail", r.error, { hint: r.hint });
    return r;
  }
  rec.record("secrets", "ok", "bind DN and password present");
  return null;
}

function tcpConnect(host: string, port: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const s = net.connect({ host, port, timeout: CONNECT_TIMEOUT_MS });
    s.once("connect", () => {
      const addr = `${s.remoteAddress}:${s.remotePort}`;
      s.destroy();
      resolve(addr);
    });
    s.once("timeout", () => {
      s.destroy();
      reject(new Error(`connect timeout after ${CONNECT_TIMEOUT_MS}ms`));
    });
    s.once("error", reject);
  });
}

function tlsProbe(host: string, port: number, options: tls.ConnectionOptions, timeoutMs: number) {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const s = tls.connect({
      ...options,
      host,
      port,
      servername: net.isIP(host) ? undefined : host,
      timeout: timeoutMs,
    });
    s.once("secureConnect", () => {
      const cert = s.getPeerCertificate(false);
      const result = {
        protocol: s.getProtocol(),
        cipher: s.getCipher()?.name,
        authorized: s.authorized,
        subject: cert?.subject?.CN,
        issuer: cert?.issuer?.CN,
        validTo: cert?.valid_to,
      };
      s.destroy();
      resolve(result);
    });
    s.once("timeout", () => {
      s.destroy();
      reject(new Error(`TLS handshake timeout after ${timeoutMs}ms`));
    });
    s.once("error", reject);
  });
}

async function probeNetwork(rec: TraceRecorder, config: LDAPConfig, parsed: ParsedLdapUrl): Promise<boolean> {
  const { host, port } = parsed;
  if (net.isIP(host)) {
    rec.record("dns", "skip", `${host} is an IP address`);
  } else {
    const r = await rec.time(() => dns.promises.lookup(host, { all: true }));
    if (r.error) {
      rec.record("dns", "fail", `cannot resolve ${host}: ${describeLdapError(r.error).message}`, {
        ms: r.ms,
        hint: "The host name does not resolve from this server. Use the IP address or fix DNS.",
      });
      return false;
    }
    rec.record("dns", "ok", `${host} -> ${r.value!.map((a) => a.address).join(", ")}`, { ms: r.ms });
  }
  const tcp = await rec.time(() => tcpConnect(host, port));
  if (tcp.error) {
    const msg = describeLdapError(tcp.error).message;
    rec.record("tcp", "fail", `cannot connect to ${host}:${port}: ${msg}`, {
      ms: tcp.ms,
      hint: connectionHint(config, msg),
    });
    return false;
  }
  rec.record("tcp", "ok", `connected to ${tcp.value}`, { ms: tcp.ms });
  if (usesTls(parsed)) {
    const t = await rec.time(() => tlsProbe(host, port, getTlsOptions(config), CONNECT_TIMEOUT_MS));
    if (t.error) {
      const msg = describeLdapError(t.error).message;
      rec.record("tls", "fail", `TLS handshake failed: ${msg}`, {
        ms: t.ms,
        hint: connectionHint(config, msg),
      });
      return false;
    }
    rec.record("tls", "ok", `${t.value?.protocol || "TLS"} certificate ${isSecure(config) ? "verified" : "not verified"}`, { ms: t.ms });
    return true;
  }
  rec.record("tls", "skip", "plain LDAP, no TLS");
  return true;
}

function clientUrl(config: LDAPConfig, parsed: ParsedLdapUrl): string {
  if (usesTls(parsed) && parsed.scheme === "ldap") {
    return `ldaps://${parsed.host}:${parsed.port}`;
  }
  return config.url.trim();
}

function createLdapClient(config: LDAPConfig, parsed: ParsedLdapUrl) {
  const ldap = require("ldapjs");
  const tlsOn = usesTls(parsed);
  const client = ldap.createClient({
    url: clientUrl(config, parsed),
    timeout: CONNECT_TIMEOUT_MS,
    connectTimeout: CONNECT_TIMEOUT_MS,
    tlsOptions: tlsOn ? getTlsOptions(config) : undefined,
  });
  client.on("error", (err: any) => {
    console.log(`[LDAP] socket event (handled): ${err?.message || err}`);
  });
  return client;
}

function ldapBind(client: any, dn: string, password: string) {
  return new Promise<void>((resolve, reject) => {
    client.bind(dn, password, (err: any) => (err ? reject(err) : resolve()));
  });
}

function ldapSearch(client: any, base: string, filter: string): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    client.search(
      base,
      {
        filter,
        scope: "sub",
        attributes: ["dn", "cn", "mail", "sn", "givenName", "sAMAccountName", "userPrincipalName"],
        sizeLimit: 1,
      },
      (err: any, res: any) => {
        if (err) return reject(err);
        const entries: Record<string, unknown>[] = [];
        res.on("searchEntry", (entry: any) => {
          const obj: Record<string, unknown> = {
            dn: entry?.pojo?.objectName || entry?.objectName || entry?.dn?.toString?.() || "",
          };
          const attrs = entry?.pojo?.attributes || [];
          if (Array.isArray(attrs)) {
            attrs.forEach((attr: any) => {
              const values = attr.values || [];
              obj[attr.type] = values.length <= 1 ? values[0] : values;
            });
          } else if (entry?.object) {
            Object.assign(obj, entry.object);
          }
          entries.push(obj);
        });
        res.on("error", reject);
        res.on("end", () => resolve(entries));
      },
    );
  });
}

function mapSearchEntry(entry: Record<string, unknown>): LDAPUserProfile {
  const read = (key: string) => {
    const value = entry[key];
    if (Array.isArray(value)) return value[0];
    return value;
  };
  return {
    dn: String(entry.dn || ""),
    mail: read("mail") as string | undefined,
    cn: read("cn") as string | undefined,
    sn: read("sn") as string | undefined,
    givenName: read("givenName") as string | undefined,
    sAMAccountName: read("sAMAccountName") as string | undefined,
    userPrincipalName: read("userPrincipalName") as string | undefined,
  };
}

function closeClient(client: any) {
  try {
    client?.unbind?.();
  } catch {
    /* ignore */
  }
}

interface FlowOptions {
  mode: "login" | "test";
  username?: string;
  password?: string;
  probe: "always" | "on_failure";
}

async function runLdapFlow(rawConfig: LDAPConfig, opts: FlowOptions): Promise<LDAPAuthResult> {
  const rec = new TraceRecorder(opts.mode);
  const username = opts.username?.trim() || "";
  rec.record("start", "ok", `${opts.mode}${username ? ` user=${username}` : " (service account only)"}`);
  const config = {
    ...rawConfig,
    url: String(rawConfig.url || "").trim(),
    bindDN: String(rawConfig.bindDN || "").trim(),
    searchBase: String(rawConfig.searchBase || "").trim(),
    searchFilter: rawConfig.searchFilter,
    bindCredentials: rawConfig.bindCredentials,
  };
  const parsed = checkConfig(rec, config);
  if ("success" in parsed) return rec.finish(parsed);
  if (opts.mode === "login" && (!username || !opts.password?.trim())) {
    return rec.finish({ success: false, error: "Username and password are required", code: "INVALID_CREDENTIALS" });
  }
  const secretError = checkSecrets(rec, config, opts.password);
  if (secretError) return rec.finish(secretError);
  if (opts.probe === "always" && !(await probeNetwork(rec, config, parsed))) {
    const failed = rec.trace.steps[rec.trace.steps.length - 1];
    return rec.finish({
      success: false,
      code: "CLIENT_ERROR",
      error: `LDAP connection failed at ${failed.step}: ${failed.message}`,
      hint: failed.hint,
    });
  }

  let client: any;
  let userClient: any;
  const fail = async (stage: Stage, error: unknown, ms: number) => {
    const c = classifyLdapError(stage, error, config);
    rec.record(stage, "fail", c.error, { ms, hint: c.hint });
    return rec.finish({ success: false, code: c.code, error: c.error, hint: c.hint });
  };

  try {
    client = createLdapClient(config, parsed);
    const bind = await rec.time(() => ldapBind(client, config.bindDN, config.bindCredentials));
    if (bind.error) return await fail("service_bind", bind.error, bind.ms);
    rec.record("service_bind", "ok", `bound as ${config.bindDN}`, { ms: bind.ms });
    if (!username) {
      rec.record("search", "skip", "no test user given");
      return rec.finish({ success: true });
    }
    if (!config.searchBase) {
      return rec.finish({
        success: false,
        code: "SEARCH_ERROR",
        error: "Search base is empty",
        hint: "Enter the search base before testing a user.",
      });
    }
    const runSearch = (name: string) => {
      const filter = buildSearchFilter(config, name);
      return rec.time(() => ldapSearch(client, config.searchBase, filter)).then((r) => ({ ...r, filter }));
    };
    let search = await runSearch(username);
    if (search.error) return await fail("search", search.error, search.ms);
    const domainLogin = splitDomainLogin(username);
    const found = (rows?: Record<string, unknown>[]) => !!rows?.length && !!rows[0].dn;
    if (!found(search.value) && domainLogin) {
      rec.record("search", "warn", `no entry for "${username}", retrying as "${domainLogin.username}"`, { ms: search.ms });
      search = await runSearch(domainLogin.username);
      if (search.error) return await fail("search", search.error, search.ms);
    }
    if (!found(search.value)) {
      rec.record("search", "fail", "no entry matched", {
        ms: search.ms,
        hint: "The user is not under the search base, or the filter does not match the typed name.",
      });
      return rec.finish({
        success: false,
        error: "User not found",
        code: "USER_NOT_FOUND",
        hint: "Check the search base and search filter.",
      });
    }
    const userProfile = mapSearchEntry(search.value![0]);
    rec.record("search", "ok", `found ${userProfile.dn}`, { ms: search.ms });
    if (!opts.password) {
      rec.record("user_bind", "skip", "no test password given");
      return rec.finish({ success: true, user: userProfile });
    }
    userClient = createLdapClient(config, parsed);
    const ubind = await rec.time(() => ldapBind(userClient, userProfile.dn, opts.password!));
    if (ubind.error) return await fail("user_bind", ubind.error, ubind.ms);
    rec.record("user_bind", "ok", `password accepted for ${userProfile.dn}`, { ms: ubind.ms });
    return rec.finish({ success: true, user: userProfile });
  } catch (error) {
    return await fail("search", error, 0);
  } finally {
    closeClient(userClient);
    closeClient(client);
  }
}

export const safeLDAPAuthentication = async (
  config: LDAPConfig,
  username: string,
  password: string,
): Promise<LDAPAuthResult> => {
  try {
    return await runLdapFlow(config, { mode: "login", username, password, probe: "on_failure" });
  } catch (error: any) {
    console.error("[LDAP] unexpected error in authentication flow:", error?.message || error);
    return { success: false, error: "Authentication service temporarily unavailable", code: "SERVICE_UNAVAILABLE" };
  }
};

export const diagnoseLDAP = (
  config: LDAPConfig,
  user: { username?: string; password?: string } = {},
): Promise<LDAPAuthResult> =>
  runLdapFlow(config, {
    mode: "test",
    username: user.username,
    password: user.password,
    probe: "always",
  });
