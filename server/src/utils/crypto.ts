import crypto from "crypto";
import CryptoJS from "crypto-js";
import dotenv from "dotenv";

dotenv.config();

const secretKey = process.env.CRYPTO_SECRET_KEY || "";
const iv = crypto.randomBytes(16); // Initialization vector

export function encrypt(text: string): string {
  const cipher = crypto.createCipheriv("aes-256-gcm", secretKey, iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  return iv.toString("hex") + ":" + encrypted; // Store IV with the encrypted data
}

export function decrypt(encryptedData: string): string {
  const parts = encryptedData.split(":");
  const iv = Buffer.from(parts[0], "hex");
  const encryptedText = parts[1];

  const decipher = crypto.createDecipheriv("aes-256-gcm", secretKey, iv);
  let decrypted = decipher.update(encryptedText, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

export function encryptData(data: any) {
  return CryptoJS.AES.encrypt(JSON.stringify(data), secretKey).toString();
}

export function decryptData(encryptedText: string) {
  try {
    const bytes = CryptoJS.AES.decrypt(encryptedText, secretKey);
    return JSON.parse(CryptoJS.enc.Utf8.stringify(bytes) || "{}");
  } catch (err) {
    console.log(err);
    return null;
  }
}
