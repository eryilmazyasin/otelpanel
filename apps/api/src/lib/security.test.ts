import { describe, expect, it } from "vitest";

import { decryptSensitiveValue, encryptSensitiveValue } from "./security.js";

describe("sensitive value encryption", () => {
  it("decrypts an encrypted identity value with the same key", () => {
    const secret = "test-encryption-secret";
    const ciphertext = encryptSensitiveValue("12345678901", secret);

    expect(ciphertext).not.toContain("12345678901");
    expect(decryptSensitiveValue(ciphertext, secret)).toBe("12345678901");
  });

  it("rejects ciphertext decrypted with a different key", () => {
    const ciphertext = encryptSensitiveValue("12345678901", "correct-key");

    expect(() => decryptSensitiveValue(ciphertext, "wrong-key")).toThrow();
  });

  it("binds integration credentials to their tenant and property context", () => {
    const secret = "integration-encryption-secret";
    const ciphertext = encryptSensitiveValue("tga-test-key", secret, "tga:tenant-a:property-a:test");

    expect(decryptSensitiveValue(ciphertext, secret, "tga:tenant-a:property-a:test")).toBe("tga-test-key");
    expect(() => decryptSensitiveValue(ciphertext, secret, "tga:tenant-a:property-b:test")).toThrow();
  });
});
