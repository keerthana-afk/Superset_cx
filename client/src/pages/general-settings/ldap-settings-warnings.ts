/** Warnings only. Saving is not blocked. */
const TLS_ONLY_PORTS = [636, 3269];
const PLAIN_PORTS = [389, 3268];

export function getLdapSettingsWarnings(rawUrl: string | undefined, secure: boolean): string[] {
  const value = (rawUrl || "").trim();
  if (!value) return [];
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return [];
  }
  const scheme = url.protocol.replace(":", "").toLowerCase();
  if (scheme !== "ldap" && scheme !== "ldaps") return [];
  const port = Number(url.port) || (scheme === "ldaps" ? 636 : 389);
  const warnings: string[] = [];
  if (scheme === "ldaps" && PLAIN_PORTS.includes(port)) {
    warnings.push(
      `ldaps:// on port ${port} will fail: that port speaks plain LDAP. Use ldaps://host:636, or ldap://host:${port}.`,
    );
  }
  if (scheme === "ldap" && TLS_ONLY_PORTS.includes(port)) {
    warnings.push(
      `ldap:// on port ${port} is a TLS port. Change the URL to ldaps://.`,
    );
  }
  if (secure && scheme === "ldap" && !TLS_ONLY_PORTS.includes(port)) {
    warnings.push(
      "Secure Connection is on, but the URL is ldap://, so the connection is not encrypted and the setting has no effect. Use ldaps://host:636, or turn Secure Connection off.",
    );
  }
  return warnings;
}
