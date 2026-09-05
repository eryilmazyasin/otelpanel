import { forwardRef, useEffect, useMemo, useRef, useState } from "react";

import { cn } from "../../lib/cn.js";
import type { MoneyInputProps } from "./MoneyInput.types.js";
import { formatMoneyInputValue, getCurrencySymbol, parseMoneyInput } from "./moneyInputFormat.js";

export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(function MoneyInput({
  value,
  currency,
  locale = "tr-TR",
  onValueChange,
  className,
  onBlur,
  onFocus,
  ...inputProps
}, forwardedRef) {
  const [displayValue, setDisplayValue] = useState(() => formatMoneyInputValue(value, locale, true));
  const isFocused = useRef(false);
  const currencySymbol = useMemo(() => getCurrencySymbol(currency, locale), [currency, locale]);

  useEffect(() => {
    if (!isFocused.current) setDisplayValue(formatMoneyInputValue(value, locale, true));
  }, [locale, value]);

  return (
    <span className={cn("relative block", className)}>
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium text-slate-400">{currencySymbol}</span>
      <input
        {...inputProps}
        ref={forwardedRef}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={displayValue}
        className="focus-ring h-10 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm tabular-nums aria-invalid:border-red-400"
        onChange={(event) => {
          const parsed = parseMoneyInput(event.currentTarget.value, locale);
          setDisplayValue(parsed.displayValue);
          onValueChange(parsed.numericValue);
        }}
        onFocus={(event) => {
          isFocused.current = true;
          setDisplayValue(formatMoneyInputValue(value, locale));
          onFocus?.(event);
        }}
        onBlur={(event) => {
          isFocused.current = false;
          setDisplayValue(formatMoneyInputValue(value, locale, true));
          onBlur?.(event);
        }}
      />
    </span>
  );
});
