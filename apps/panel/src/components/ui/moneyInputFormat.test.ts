import { describe, expect, it } from "vitest";

import { formatMoneyInputValue, parseMoneyInput } from "./moneyInputFormat.js";

describe("money input formatting", () => {
  it("formats Turkish currency values with grouping and decimal separators", () => {
    expect(formatMoneyInputValue(12_500, "tr-TR", true)).toBe("12.500,00");
    expect(formatMoneyInputValue(12_500.5, "tr-TR", true)).toBe("12.500,50");
  });

  it("keeps a numeric form value while formatting typed digits", () => {
    expect(parseMoneyInput("12500", "tr-TR")).toEqual({ displayValue: "12.500", numericValue: 12_500 });
    expect(parseMoneyInput("12.500,75", "tr-TR")).toEqual({ displayValue: "12.500,75", numericValue: 12_500.75 });
  });

  it("keeps the generated grouping separator when another digit is typed", () => {
    expect(parseMoneyInput("1.2500", "tr-TR")).toEqual({ displayValue: "12.500", numericValue: 12_500 });
    expect(parseMoneyInput("12.5000", "tr-TR")).toEqual({ displayValue: "125.000", numericValue: 125_000 });
  });

  it("supports dot decimal input consistently across keyboards", () => {
    expect(parseMoneyInput("12500.5", "tr-TR")).toEqual({ displayValue: "12.500,5", numericValue: 12_500.5 });
  });
});
