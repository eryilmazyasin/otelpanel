import { describe, expect, it } from "vitest";

import type { OpenBalanceReportItem } from "@otelpanel/contracts";

import { getOpenBalancesView } from "./openBalancesPresentation.js";

const items: OpenBalanceReportItem[] = [
  { folioId: "00000000-0000-4000-8000-000000000001", bookingId: "00000000-0000-4000-8000-000000000011", confirmationCode: "OP-ALACAK", bookingStatus: "checked_out", primaryGuestName: "Ayşe Yılmaz", roomNames: ["101"], checkIn: "2026-09-07", checkOut: "2026-09-09", balanceMinor: "250000" },
  { folioId: "00000000-0000-4000-8000-000000000002", bookingId: "00000000-0000-4000-8000-000000000012", confirmationCode: "OP-IADE", bookingStatus: "checked_in", primaryGuestName: "İpek Kaya", roomNames: ["202"], checkIn: "2026-09-08", checkOut: "2026-09-10", balanceMinor: "-50000" },
];

describe("open balances presentation", () => {
  it("separates receivables and guest credits", () => {
    expect(getOpenBalancesView(items, "all", "").counts).toEqual({ all: 2, receivable: 1, credit: 1 });
    expect(getOpenBalancesView(items, "receivable", "").items.map((item) => item.confirmationCode)).toEqual(["OP-ALACAK"]);
    expect(getOpenBalancesView(items, "credit", "").items.map((item) => item.confirmationCode)).toEqual(["OP-IADE"]);
  });

  it("searches by guest, room, and confirmation code", () => {
    expect(getOpenBalancesView(items, "all", "ipek").items).toHaveLength(1);
    expect(getOpenBalancesView(items, "all", "101").items).toHaveLength(1);
    expect(getOpenBalancesView(items, "all", "op-iade").items).toHaveLength(1);
  });
});
