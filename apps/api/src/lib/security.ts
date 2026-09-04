import { createCipheriv, createHash, createHmac, randomBytes } from "node:crypto";

const keyFromSecret = (secret: string) => {
  try {
    const decoded = Buffer.from(secret, "base64");
    if (decoded.length === 32) return decoded;
  } catch {
    // Development secrets may not be base64; hashing still yields a stable 32-byte key.
  }
  return createHash("sha256").update(secret).digest();
};

export const encryptSensitiveValue = (value: string, secret: string) => {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFromSecret(secret), nonce);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([nonce, tag, encrypted]).toString("base64url");
};

export const hashSensitiveValue = (value: string, secret: string) =>
  createHmac("sha256", keyFromSecret(secret)).update(value.trim().toUpperCase()).digest("hex");

export const createRefreshToken = () => randomBytes(48).toString("base64url");
export const hashToken = (token: string, secret: string) => createHmac("sha256", secret).update(token).digest("hex");
