import { afterEach, describe, expect, it, vi } from "vitest";

import { apiRequest } from "./api.js";

const createSuccessResponse = () => new Response(JSON.stringify({
  data: { ok: true },
  meta: { requestId: "test-request" },
}), {
  status: 200,
  headers: { "Content-Type": "application/json" },
});

describe("apiRequest", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not label an empty POST request as JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue(createSuccessResponse());
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/identity/reveal", { method: "POST" });

    const requestInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(requestInit.headers).has("Content-Type")).toBe(false);
  });

  it("adds the JSON content type when a request has a body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(createSuccessResponse());
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/bookings", { method: "POST", body: JSON.stringify({ status: "confirmed" }) });

    const requestInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(requestInit.headers).get("Content-Type")).toBe("application/json");
  });
});
