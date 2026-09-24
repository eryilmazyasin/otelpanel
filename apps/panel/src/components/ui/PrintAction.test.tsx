import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { PrintAction } from "./PrintAction.js";

describe("PrintAction", () => {
  it("disables printing until the document is ready", () => {
    const markup = renderToStaticMarkup(<PrintAction disabled />);

    expect(markup).toContain("Yazdır");
    expect(markup).toContain("disabled");
  });

  it("opens a print document in a new tab using the same control style", () => {
    const markup = renderToStaticMarkup(<MemoryRouter><PrintAction href="/cashier/print" label="Yazdır" /></MemoryRouter>);

    expect(markup).toContain('href="/cashier/print"');
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain("border-slate-300");
  });
});
