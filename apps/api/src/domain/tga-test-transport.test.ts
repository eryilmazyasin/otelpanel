import { describe, expect, it, vi } from "vitest";

import { sendTgaTestReport } from "./tga-test-transport.js";

const payload = { id: "550e8400-e29b-41d4-a716-446655440000", rapor_tarihi: "2025-10", il_kodu: "34", ilce_kodu: "1103", oda_sayisi: 1, yatak_sayisi: 2, tesisin_aylik_acik_oldugu_gun_sayisi: 0, data: [] };

describe("sendTgaTestReport", () => {
  it("does not fetch without an API key", async () => {
    const fetchImpl = vi.fn();
    await expect(sendTgaTestReport(payload, { apiKey: "", apiUrl: "https://example.test", timeoutMs: 10 }, fetchImpl)).rejects.toThrow("API anahtarı");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("accepts an official response without exposing the key", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "success", message: "queued", data: { request_id: "550e8400-e29b-41d4-a716-446655440000", errors: [] }, api_version: "1" }), { status: 200 }));
    const result = await sendTgaTestReport(payload, { apiKey: "secret", apiUrl: "https://example.test", timeoutMs: 1000 }, fetchImpl);
    expect(result.kind).toBe("accepted");
    expect(fetchImpl.mock.calls[0]?.[1]).toMatchObject({ headers: expect.objectContaining({ "X-API-Key": "secret" }) });
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it.each([401, 403, 422])("preserves an official %i error with a null request ID", async (status) => {
    const errors = status === 422 ? [{ alan: "ilce_kodu", tip: "il_ilce_uyumsuz", mesaj: "Geçersiz ilçe kodu" }] : [];
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "error", message: "TGA isteği reddetti", data: { request_id: null, errors }, api_version: "v6.0.0" }), { status }));
    const result = await sendTgaTestReport(payload, { apiKey: "secret", apiUrl: "https://example.test", timeoutMs: 1000 }, fetchImpl);
    expect(result).toMatchObject({ kind: "rejected", httpStatus: status, requestId: null, apiVersion: "v6.0.0", message: "TGA isteği reddetti", errors });
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it("does not accept a successful HTTP response with an error body", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "error", message: "İşlenemedi", data: { request_id: null, errors: [] }, api_version: "v6.0.0" }), { status: 200 }));
    const result = await sendTgaTestReport(payload, { apiKey: "secret", apiUrl: "https://example.test", timeoutMs: 1000 }, fetchImpl);
    expect(result.kind).toBe("outcome_unknown");
  });
});
