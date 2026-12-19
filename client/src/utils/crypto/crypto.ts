import CryptoJS from "crypto-js";

const secretKey = import.meta.env.VITE_CRYPTO_SECRET_KEY || "";

export function encryptData(data: any) {
  return CryptoJS.AES.encrypt(JSON.stringify(data), secretKey).toString();
}

export function decryptData(encryptedText: string) {
  const bytes = CryptoJS.AES.decrypt(encryptedText, secretKey);
  return JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
}
