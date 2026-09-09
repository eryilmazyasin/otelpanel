import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "./Button.js";

describe("Button", () => {
  it("keeps its label in the layout while loading", () => {
    const markup = renderToStaticMarkup(<Button loading>Rezervasyonu kaydet</Button>);

    expect(markup).toContain("Rezervasyonu kaydet");
    expect(markup).toContain("opacity-0");
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain("disabled");
  });
});
