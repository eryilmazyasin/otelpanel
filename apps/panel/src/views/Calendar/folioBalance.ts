import type { FolioBalanceSummary } from "./folioBalance.types.js";

const formatMoney = (amountMinor: bigint, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
}).format(Number(amountMinor) / 100);

export const getFolioBalanceSummary = (
  balanceMinorValue: string | null,
  currency: string,
): FolioBalanceSummary => {
  if (balanceMinorValue === null) return { kind: "unavailable", label: "Bakiye bilgisi yok" };

  const balanceMinor = BigInt(balanceMinorValue);
  if (balanceMinor === 0n) return { kind: "settled", label: "Ödeme tamamlandı" };

  const formattedAmount = formatMoney(balanceMinor < 0n ? -balanceMinor : balanceMinor, currency);
  return balanceMinor > 0n
    ? { kind: "due", label: `Tahsil edilecek ${formattedAmount}` }
    : { kind: "credit", label: `Fazla ödeme/iade ${formattedAmount}` };
};

export const hasNonZeroFolioBalance = (balanceMinorValue: string | null) => (
  balanceMinorValue !== null && BigInt(balanceMinorValue) !== 0n
);
