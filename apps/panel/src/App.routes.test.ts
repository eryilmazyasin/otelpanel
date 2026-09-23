import { describe, expect, it } from "vitest";

import { shouldShowForcedPasswordChangeDialog } from "./App.routes.js";

describe("shouldShowForcedPasswordChangeDialog", () => {
  it("keeps business pages unmounted for a temporary password session", () => {
    expect(shouldShowForcedPasswordChangeDialog({ mustChangePassword: true } as never)).toBe(true);
    expect(shouldShowForcedPasswordChangeDialog({ mustChangePassword: false } as never)).toBe(false);
  });
});
