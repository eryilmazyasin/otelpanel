import type { ParsedMoneyInput } from "./MoneyInput.types.js";

const getSeparators = (locale: string) => {
  const parts = new Intl.NumberFormat(locale).formatToParts(12_345.6);
  return {
    decimal: parts.find((part) => part.type === "decimal")?.value ?? ",",
    group: parts.find((part) => part.type === "group")?.value ?? ".",
  };
};

export const getCurrencySymbol = (currency: string, locale: string) => (
  new Intl.NumberFormat(locale, { style: "currency", currency })
    .formatToParts(0)
    .find((part) => part.type === "currency")?.value ?? currency
);

export const formatMoneyInputValue = (value: number | "", locale: string, fixedFractionDigits = false) => {
  if (value === "" || !Number.isFinite(value)) return "";
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: fixedFractionDigits ? 2 : 0,
    maximumFractionDigits: 2,
    useGrouping: true,
  }).format(value);
};

export const parseMoneyInput = (rawValue: string, locale: string): ParsedMoneyInput => {
  const { decimal, group } = getSeparators(locale);
  const sanitized = rawValue.replace(/[^\d.,]/g, "");
  if (!sanitized) return { displayValue: "", numericValue: "" };

  const lastLocaleDecimal = sanitized.lastIndexOf(decimal);
  const alternateDecimal = decimal === "," ? "." : ",";
  const lastAlternateDecimal = sanitized.lastIndexOf(alternateDecimal);
  let decimalIndex = Math.max(lastLocaleDecimal, lastAlternateDecimal);

  // Live formatting inserts a grouping separator while the user types. Three or more trailing
  // digits mean that separator must remain grouping when the next digit is appended.
  if (lastLocaleDecimal < 0 && lastAlternateDecimal >= 0 && alternateDecimal === group) {
    const digitsAfterSeparator = sanitized.length - lastAlternateDecimal - 1;
    if (digitsAfterSeparator >= 3) decimalIndex = -1;
  }

  const integerPart = (decimalIndex >= 0 ? sanitized.slice(0, decimalIndex) : sanitized).replace(/\D/g, "") || "0";
  const fractionPart = decimalIndex >= 0 ? sanitized.slice(decimalIndex + 1).replace(/\D/g, "").slice(0, 2) : "";
  const normalizedInteger = integerPart.replace(/^0+(?=\d)/, "");
  const groupedInteger = new Intl.NumberFormat(locale, { maximumFractionDigits: 0, useGrouping: true }).format(BigInt(normalizedInteger));
  const hasDecimalSeparator = decimalIndex >= 0;
  const displayValue = `${groupedInteger}${hasDecimalSeparator ? decimal : ""}${fractionPart}`;
  const numericValue = Number(`${normalizedInteger}.${fractionPart || "0"}`);

  return { displayValue, numericValue };
};
