import crypto from "crypto";
import fs from "fs";
import path from "path";
import { reloadTrustStore } from "../utils/ssl-utils";

export interface CertificateInfo {
  filename: string;
  subject: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  fingerprint: string;
  isCA: boolean;
}

const TRUST_STORE_DIR = path.resolve("uploads", "trust-store");

function ensureTrustStoreDir() {
  if (!fs.existsSync(TRUST_STORE_DIR)) {
    fs.mkdirSync(TRUST_STORE_DIR, { recursive: true });
  }
}

function formatDistinguishedName(value?: unknown): string {
  if (value == null) return "Unknown";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "Unknown";
    if (trimmed.includes("\n")) {
      return trimmed
        .split("\n")
        .map((part) => part.trim())
        .filter(Boolean)
        .join(", ");
    }
    return trimmed;
  }
  if (typeof value === "object") {
    const formatted = Object.entries(value as Record<string, unknown>)
      .map(([key, entry]) => `${key}=${String(entry)}`)
      .join(", ");
    return formatted || "Unknown";
  }
  return String(value);
}

function getCertificateSubject(x509: crypto.X509Certificate): string {
  const subject = formatDistinguishedName(x509.subject);
  if (subject !== "Unknown") return subject;

  const subjectAltName = x509.subjectAltName?.trim();
  if (subjectAltName) return subjectAltName;

  return "Unknown";
}

function mapX509ToCertificateInfo(
  filename: string,
  x509: crypto.X509Certificate,
): CertificateInfo {
  return {
    filename,
    subject: getCertificateSubject(x509),
    issuer: formatDistinguishedName(x509.issuer),
    validFrom: x509.validFrom || "Unknown",
    validTo: x509.validTo || "Unknown",
    fingerprint:
      x509.fingerprint256?.replace(/:/g, "").toUpperCase() || "Unknown",
    isCA: x509.ca ?? false,
  };
}

function normalizePem(pem: string): string {
  const trimmed = pem.trim();
  if (!trimmed) {
    throw new Error("Certificate content is empty");
  }

  if (trimmed.includes("-----BEGIN CERTIFICATE-----")) {
    return trimmed.endsWith("\n") ? trimmed : `${trimmed}\n`;
  }

  const body = trimmed.replace(/\s+/g, "");
  const lines = body.match(/.{1,64}/g) || [];
  return `-----BEGIN CERTIFICATE-----\n${lines.join("\n")}\n-----END CERTIFICATE-----\n`;
}

function parseX509FromPem(pem: string): crypto.X509Certificate {
  const normalized = normalizePem(pem);

  try {
    return new crypto.X509Certificate(normalized);
  } catch {
    const body = normalized
      .replace(/-----BEGIN CERTIFICATE-----/g, "")
      .replace(/-----END CERTIFICATE-----/g, "")
      .replace(/\s+/g, "");
    return new crypto.X509Certificate(Buffer.from(body, "base64"));
  }
}

export class TrustStoreService {
  constructor() {
    ensureTrustStoreDir();
  }

  public async listCertificates(): Promise<CertificateInfo[]> {
    ensureTrustStoreDir();
    const files = fs.readdirSync(TRUST_STORE_DIR);
    const certs: CertificateInfo[] = [];

    for (const filename of files) {
      if (filename === ".keep") continue;
      const filePath = path.join(TRUST_STORE_DIR, filename);
      try {
        if (fs.statSync(filePath).isFile()) {
          const certBuffer = fs.readFileSync(filePath);
          const x509 = parseX509FromPem(certBuffer.toString("utf8"));
          certs.push(mapX509ToCertificateInfo(filename, x509));
        }
      } catch (e: any) {
        console.warn(
          `[TrustStoreService] Failed to parse ${filename}: ${e.message}`,
        );
      }
    }
    return certs;
  }

  public async getCertificatePem(filename: string): Promise<{
    filename: string;
    pem: string;
    subject: string;
    fingerprint: string;
    isCA: boolean;
  }> {
    ensureTrustStoreDir();
    const safeFilename = path.basename(filename);
    const filePath = path.join(TRUST_STORE_DIR, safeFilename);

    if (!fs.existsSync(filePath)) {
      throw new Error(`Certificate "${safeFilename}" was not found.`);
    }

    const certBuffer = fs.readFileSync(filePath);
    const pem = certBuffer.toString("utf8");
    const x509 = parseX509FromPem(pem);
    const info = mapX509ToCertificateInfo(safeFilename, x509);

    return {
      filename: info.filename,
      pem,
      subject: info.subject,
      fingerprint: info.fingerprint,
      isCA: info.isCA,
    };
  }

  public async importFromPEM(
    filename: string,
    pem: string,
  ): Promise<CertificateInfo> {
    ensureTrustStoreDir();
    const safeFilename = filename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    let x509: crypto.X509Certificate;
    let normalizedPem: string;

    try {
      normalizedPem = normalizePem(pem);
      x509 = parseX509FromPem(normalizedPem);
    } catch (e: any) {
      throw new Error(`Invalid certificate file "${filename}": ${e.message}`);
    }

    const filePath = path.join(TRUST_STORE_DIR, safeFilename);

    try {
      fs.writeFileSync(filePath, normalizedPem, "utf8");
      await reloadTrustStore();
    } catch (e: any) {
      throw new Error(
        `Failed to save certificate to trust store: ${e.message}`,
      );
    }

    return mapX509ToCertificateInfo(safeFilename, x509);
  }

  public async deleteCertificate(filename: string): Promise<boolean> {
    ensureTrustStoreDir();
    const safeFilename = path.basename(filename);
    const filePath = path.join(TRUST_STORE_DIR, safeFilename);

    if (!fs.existsSync(filePath)) {
      return false;
    }

    fs.unlinkSync(filePath);
    await reloadTrustStore();
    return true;
  }

  public async renameCertificate(
    oldFilename: string,
    newFilename: string,
  ): Promise<boolean> {
    ensureTrustStoreDir();
    const safeOldFilename = path.basename(oldFilename);
    const safeNewFilename = newFilename.replace(/[^a-zA-Z0-9.\-_]/g, "_");

    const oldPath = path.join(TRUST_STORE_DIR, safeOldFilename);
    const newPath = path.join(TRUST_STORE_DIR, safeNewFilename);

    if (!fs.existsSync(oldPath) || fs.existsSync(newPath)) {
      return false;
    }

    fs.renameSync(oldPath, newPath);
    await reloadTrustStore();
    return true;
  }
}

export const trustStoreService = new TrustStoreService();
