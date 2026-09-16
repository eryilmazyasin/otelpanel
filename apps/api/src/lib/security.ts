import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

const keyFromSecret = (secret: string) => {
  try {
    const decoded = Buffer.from(secret, "base64");
    if (decoded.length === 32) return decoded;
  } catch {
    // Development secrets may not be base64; hashing still yields a stable 32-byte key.
  }
  return createHash("sha256").update(secret).digest();
};

export const encryptSensitiveValue = (value: string, secret: string, aad?: string) => {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFromSecret(secret), nonce);
  if (aad) cipher.setAAD(Buffer.from(aad, "utf8"));
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([nonce, tag, encrypted]).toString("base64url");
};

export const decryptSensitiveValue = (value: string, secret: string, aad?: string) => {
  const payload = Buffer.from(value, "base64url");
  if (payload.length < 29) throw new Error("Encrypted value is malformed");
  const nonce = payload.subarray(0, 12);
  const tag = payload.subarray(12, 28);
  const encrypted = payload.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", keyFromSecret(secret), nonce);
  if (aad) decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
};

export const hashSensitiveValue = (value: string, secret: string) =>
  createHmac("sha256", keyFromSecret(secret)).update(value.trim().toUpperCase()).digest("hex");

export const createRefreshToken = () => randomBytes(48).toString("base64url");
export const hashToken = (token: string, secret: string) => createHmac("sha256", secret).update(token).digest("hex");
