import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TapeChart } from "./TapeChart.js";

describe("TapeChart empty rooms", () => {
  it("shows non-interactive preview rows without presenting fake rooms", () => {
    const markup = renderToStaticMarkup(<TapeChart
      dates={[new Date("2026-09-24T12:00:00")]}
      businessDate="2026-09-24"
      rooms={[]}
      bookings={[]}
      outOfServiceEntries={[]}
      onSelectBooking={() => undefined}
      onSelectCell={() => undefined}
    />);

    expect(markup).toContain("0 oda");
    expect(markup.match(/aria-hidden="true"/g)).toHaveLength(3);
    expect(markup).not.toContain("<button");
  });
});
