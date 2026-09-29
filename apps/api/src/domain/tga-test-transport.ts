import { tgaMonthlyReportPayloadSchema } from "@otelpanel/contracts";

export type TgaTransportConfig = { apiKey: string; apiUrl: string; timeoutMs: number };
export type TgaTransportResult = { kind: "accepted" | "rejected" | "outcome_unknown"; httpStatus: number | null; requestId: string | null; apiVersion: string | null; message: string | null; errors: unknown[]; rawResponse: Record<string, unknown> | null };

const responseShape = (value: unknown) => {
  if (!value || typeof value !== "object") return null;
  const root = value as { status?: unknown; message?: unknown; data?: unknown; api_version?: unknown };
  const data = root.data && typeof root.data === "object" ? root.data as { request_id?: unknown; errors?: unknown } : null;
  // TGA returns a request ID on success, but explicitly uses null for validation and auth errors.
  if (!data || typeof root.status !== "string" || (data.request_id !== null && typeof data.request_id !== "string") || !Array.isArray(data.errors)) return null;
  return { status: root.status, message: typeof root.message === "string" ? root.message : null, requestId: data.request_id, errors: data.errors, apiVersion: typeof root.api_version === "string" ? root.api_version : null };
};

export const sendTgaTestReport = async (payload: unknown, config: TgaTransportConfig, fetchImpl: typeof fetch = fetch): Promise<TgaTransportResult> => {
  const body = tgaMonthlyReportPayloadSchema.parse(payload);
  if (!config.apiKey) throw new Error("TGA test API anahtarı sunucuda tanımlı değil.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    let response: Response;
    try { response = await fetchImpl(config.apiUrl, { method: "POST", headers: { "Content-Type": "application/json", "X-API-Key": config.apiKey }, body: JSON.stringify(body), signal: controller.signal }); }
    catch { return { kind: "outcome_unknown", httpStatus: null, requestId: null, apiVersion: null, message: "TGA test isteğinin sonucu alınamadı.", errors: [], rawResponse: null }; }
    const parsed = responseShape(await response.json().catch(() => null));
    if (!parsed) return { kind: "outcome_unknown", httpStatus: response.status, requestId: null, apiVersion: null, message: "TGA test yanıtı beklenen biçimde değil.", errors: [], rawResponse: null };
    const hasErrors = parsed.errors.length > 0;
    return { kind: response.ok && parsed.status === "success" && parsed.requestId !== null && !hasErrors ? "accepted" : response.status >= 400 && response.status < 500 ? "rejected" : "outcome_unknown", httpStatus: response.status, requestId: parsed.requestId, apiVersion: parsed.apiVersion, message: parsed.message, errors: parsed.errors, rawResponse: null };
  } finally { clearTimeout(timer); }
};
