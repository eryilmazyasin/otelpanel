import { BedDouble, DoorOpen } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TabBar } from "./TabBar.js";

describe("TabBar", () => {
  it("uses the same selected tab and mobile choice for every page", () => {
    const markup = renderToStaticMarkup(<TabBar
      tabs={[
        { value: "rooms", label: "Odalar", icon: DoorOpen, panelId: "rooms-panel" },
        { value: "types", label: "Oda tipleri", icon: BedDouble, panelId: "types-panel" },
      ]}
      value="rooms"
      onValueChange={() => undefined}
      ariaLabel="Envanter bölümü"
    />);

    expect(markup).toContain('role="tablist"');
    expect(markup).toContain('aria-label="Envanter bölümü"');
    expect(markup).toMatch(/aria-selected="true"[^>]*aria-controls="rooms-panel"/);
    expect(markup).toMatch(/aria-selected="false"[^>]*aria-controls="types-panel"/);
    expect(markup).toContain("Odalar");
    expect(markup).toContain("Oda tipleri");
  });
});
