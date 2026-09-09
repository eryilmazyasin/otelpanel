import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { FilterToolbar } from "./FilterToolbar.js";

describe("FilterToolbar", () => {
  it("renders search, filters, and contextual actions in one toolbar", () => {
    const markup = renderToStaticMarkup(
      <FilterToolbar
        options={[{ value: "all", label: "Tümü", count: 12 }]}
        value="all"
        onValueChange={vi.fn()}
        searchValue="Sedef"
        onSearchChange={vi.fn()}
        searchLabel="Rezervasyon ara"
        searchPlaceholder="Misafir ara"
        actions={<button type="button">Diğer filtreler</button>}
      />,
    );

    expect(markup).toContain("Diğer filtreler");
    expect(markup).toContain("Sedef");
    expect(markup).toContain("Aramayı temizle");
    expect(markup).toContain("12 kayıt");
  });
});
