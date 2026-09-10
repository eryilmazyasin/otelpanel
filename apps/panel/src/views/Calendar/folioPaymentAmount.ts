import type { MoneyInputValue } from "../../components/ui/MoneyInput.types.js";

export const getDefaultFolioPaymentAmount = (balanceMinor: string): MoneyInputValue => {
  const parsedBalanceMinor = Number(balanceMinor);
  return Number.isSafeInteger(parsedBalanceMinor) && parsedBalanceMinor > 0 ? parsedBalanceMinor / 100 : "";
};
