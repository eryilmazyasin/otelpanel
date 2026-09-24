import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CalendarHeader } from "./CalendarHeader.js";

describe("CalendarHeader", () => {
  it("disables new reservations when there are no available rooms", () => {
    const markup = renderToStaticMarkup(<CalendarHeader onNew={() => undefined} newReservationDisabled />);

    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>.*Yeni rezervasyon/s);
  });
});
