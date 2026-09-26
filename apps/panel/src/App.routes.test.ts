import { describe, expect, it } from "vitest";

import { isKnownPanelPath, shouldShowForcedPasswordChangeDialog } from "./App.routes.js";

describe("shouldShowForcedPasswordChangeDialog", () => {
  it("keeps business pages unmounted for a temporary password session", () => {
    expect(shouldShowForcedPasswordChangeDialog({ mustChangePassword: true } as never)).toBe(true);
    expect(shouldShowForcedPasswordChangeDialog({ mustChangePassword: false } as never)).toBe(false);
  });
});

describe("isKnownPanelPath", () => {
  it("keeps protected static and dynamic deep links available before login", () => {
    expect(isKnownPanelPath("/calendar")).toBe(true);
    expect(isKnownPanelPath("/reservations/123/confirmation")).toBe(true);
    expect(isKnownPanelPath("/settings/team")).toBe(true);
  });

  it("treats unknown routes as missing pages", () => {
    expect(isKnownPanelPath("/does-not-exist")).toBe(false);
    expect(isKnownPanelPath("/calendar/does-not-exist")).toBe(false);
  });
});
