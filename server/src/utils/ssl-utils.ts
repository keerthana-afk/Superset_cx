import https from "https";
import tls from "tls";
import crypto from "crypto";
import fs from "fs";
import path from "path";

export interface SSLOptions {
  ca?: Buffer[];
  rejectUnauthorized: boolean;
  checkServerIdentity?: (host: string, cert: any) => Error | undefined;
}

let loadedCAs: Buffer[] = [];
let loadedX509CAs: crypto.X509Certificate[] = [];
let loadedLeafFingerprints: Set<string> = new Set();
let isTrustStoreLoaded = false;

const TRUST_STORE_DIR = path.resolve("uploads", "trust-store");

const ingestCertificateBuffer = (filename: string, certBuffer: Buffer) => {
  try {
    const x509 = new crypto.X509Certificate(certBuffer);

    if (x509.ca) {
      loadedCAs.push(certBuffer);
      loadedX509CAs.push(x509);
      console.log(`[SSL Trust Store] Loaded Root/Intermediate CA: ${filename}`);
      return;
    }

    const fingerprint = x509.fingerprint256?.replace(/:/g, "").toUpperCase();
    if (fingerprint) {
      loadedLeafFingerprints.add(fingerprint);
      console.log(
        `[SSL Trust Store] Loaded Trusted Leaf: ${filename} (Fingerprint: ${fingerprint.substring(0, 16)}...)`,
      );
    }
  } catch (e: any) {
    console.warn(
      `[SSL Trust Store] Failed to parse cert ${filename}: ${e.message}`,
    );
  }
};

const loadTrustStoreFromStorage = async () => {
  loadedCAs = [];
  loadedX509CAs = [];
  loadedLeafFingerprints = new Set();

  if (!fs.existsSync(TRUST_STORE_DIR)) {
    fs.mkdirSync(TRUST_STORE_DIR, { recursive: true });
    return;
  }

  const files = fs.readdirSync(TRUST_STORE_DIR);
  for (const file of files) {
    if (file === ".keep") continue;
    const filePath = path.join(TRUST_STORE_DIR, file);
    try {
      if (fs.statSync(filePath).isFile()) {
        const certBuffer = fs.readFileSync(filePath);
        ingestCertificateBuffer(file, certBuffer);
      }
    } catch (e: any) {
      console.warn(`[SSL Trust Store] Failed to read ${file}: ${e.message}`);
    }
  }
};

export const reloadTrustStore = async () => {
  isTrustStoreLoaded = false;
  await loadTrustStoreFromStorage();
  isTrustStoreLoaded = true;
};

export const initializeTrustStore = async () => {
  await reloadTrustStore();
};

export const buildSSLOptions = (
  prefix: string,
  rejectUnauthorized: boolean,
  checkHostname: boolean,
): SSLOptions => {
  if (!isTrustStoreLoaded) {
    // Initial sync load if not loaded yet
    try {
      loadTrustStoreFromStorage();
      isTrustStoreLoaded = true;
    } catch (err: any) {
      console.warn(`[SSL Trust Store] Initial load warning: ${err.message}`);
    }
  }

  if (!rejectUnauthorized) {
    return {
      ca: loadedCAs.length > 0 ? loadedCAs : undefined,
      rejectUnauthorized: false,
      checkServerIdentity: checkHostname ? undefined : () => undefined,
    };
  }

  const hasLeafCerts = loadedLeafFingerprints.size > 0;
  const hasCACerts = loadedCAs.length > 0;

  const checkServerIdentity = (
    host: string,
    peerCert: any,
  ): Error | undefined => {
    if (checkHostname) {
      const err = tls.checkServerIdentity(host, peerCert);
      if (err) return err;
    }

    if (hasLeafCerts && peerCert && peerCert.fingerprint256) {
      const serverFingerprint = peerCert.fingerprint256
        .replace(/:/g, "")
        .toUpperCase();
      if (loadedLeafFingerprints.has(serverFingerprint)) {
        return undefined;
      }
    }

    if (hasCACerts && peerCert) {
      let currentNode = peerCert;
      while (currentNode && currentNode.raw) {
        try {
          const currentX509 = new crypto.X509Certificate(currentNode.raw);
          for (const caX509 of loadedX509CAs) {
            if (
              currentX509.checkIssued(caX509) &&
              currentX509.verify(caX509.publicKey)
            ) {
              return undefined;
            }
          }
        } catch {
          // Ignore parsing errors
        }

        if (
          currentNode.issuerCertificate &&
          currentNode.issuerCertificate !== currentNode
        ) {
          currentNode = currentNode.issuerCertificate;
        } else {
          break;
        }
      }
    }

    return new Error(
      `[SSL] ${prefix} -> Certificate is unauthorized. Connection rejected.`,
    );
  };

  return {
    ca: hasCACerts ? loadedCAs : undefined,
    rejectUnauthorized: hasLeafCerts ? false : true,
    checkServerIdentity,
  };
};

export const getSSLOptions = (prefix: string = "LDAP"): SSLOptions => {
  const rejectUnauthorizedString = process.env[
    `${prefix}_SSL_REJECT_UNAUTHORIZED`
  ]
    ?.replace(/['"]/g, "")
    .trim();
  const checkHostnameString = process.env[`${prefix}_SSL_CHECK_HOSTNAME`]
    ?.replace(/['"]/g, "")
    .trim();

  const rejectUnauthorized = rejectUnauthorizedString === "true";
  const checkHostname = checkHostnameString === "true";

  return buildSSLOptions(prefix, rejectUnauthorized, checkHostname);
};

export const createHttpsAgent = (prefix: string): https.Agent => {
  const options = getSSLOptions(prefix);
  return new https.Agent(options);
};
