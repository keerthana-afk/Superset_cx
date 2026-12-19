import crypto from "crypto";
import { etlConfig } from "./config";

// AES-256-GCM with a random IV per value and the auth tag stored alongside.
// Format: v1:<iv b64>:<tag b64>:<ciphertext b64>
const PREFIX = "v1";

const key = (): Buffer => {
  if (!etlConfig.secretKey) {
    throw new Error(
      "ETL secret key is not configured. Set ETL_SECRET_KEY (or CRYPTO_SECRET_KEY) in the server .env.",
    );
  }
  return crypto.createHash("sha256").update(`cx-etl:${etlConfig.secretKey}`).digest();
};

export const encryptSecret = (value: Record<string, any>): string => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString("base64"), tag.toString("base64"), data.toString("base64")].join(":");
};

export const decryptSecret = (payload: string | null | undefined): Record<string, any> => {
  if (!payload) return {};
  const [prefix, ivB64, tagB64, dataB64] = payload.split(":");
  if (prefix !== PREFIX || !ivB64 || !tagB64 || dataB64 === undefined) {
    throw new Error("Stored connection secret has an unknown format");
  }
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const out = Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]);
    return JSON.parse(out.toString("utf8"));
  } catch {
    throw new Error(
      "Could not decrypt the stored connection secret. The ETL secret key may have changed; re-enter the password.",
    );
  }
};
