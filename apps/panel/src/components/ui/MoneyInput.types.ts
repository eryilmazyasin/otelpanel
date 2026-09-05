import type { ComponentPropsWithoutRef } from "react";

export type MoneyInputValue = number | "";

export type MoneyInputProps = Omit<ComponentPropsWithoutRef<"input">, "defaultValue" | "onChange" | "type" | "value"> & {
  value: MoneyInputValue;
  currency: string;
  locale?: string;
  onValueChange: (value: MoneyInputValue) => void;
};

export type ParsedMoneyInput = {
  displayValue: string;
  numericValue: MoneyInputValue;
};
