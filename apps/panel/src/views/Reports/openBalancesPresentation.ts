import type { BookingStatus, OpenBalanceReportItem } from "@otelpanel/contracts";

import type { OpenBalanceFilter } from "./Reports.types.js";

export const openBalanceStatusLabels: Record<BookingStatus, string> = {
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
};

const normalizeSearchValue = (value: string) => value.toLocaleLowerCase("tr-TR").replaceAll("ı", "i");

export const getOpenBalancesView = (items: OpenBalanceReportItem[], filter: OpenBalanceFilter, search: string) => {
  const normalizedSearch = normalizeSearchValue(search.trim());
  const counts = {
    all: items.length,
    receivable: items.filter((item) => BigInt(item.balanceMinor) > 0n).length,
    credit: items.filter((item) => BigInt(item.balanceMinor) < 0n).length,
  };
  const filteredItems = items.filter((item) => {
    const balance = BigInt(item.balanceMinor);
    if (filter === "receivable" && balance <= 0n) return false;
    if (filter === "credit" && balance >= 0n) return false;
    if (!normalizedSearch) return true;
    return [item.primaryGuestName ?? "", item.confirmationCode, ...item.roomNames]
      .some((value) => normalizeSearchValue(value).includes(normalizedSearch));
  });
  return { counts, items: filteredItems };
};

export const formatReportMoney = (amountMinor: string, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
  minimumFractionDigits: 2,
}).format(Number(amountMinor) / 100);
