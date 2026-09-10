import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "../../lib/cn.js";
import type { SelectProps } from "./Select.types.js";

export function Select({
  id,
  name,
  value,
  defaultValue,
  options,
  placeholder = "Seçin",
  ariaLabel,
  disabled,
  invalid,
  size = "md",
  className,
  onValueChange,
}: SelectProps) {
  return (
    <SelectPrimitive.Root
      {...(name !== undefined ? { name } : {})}
      {...(value !== undefined ? { value } : {})}
      {...(defaultValue !== undefined ? { defaultValue } : {})}
      {...(onValueChange ? { onValueChange } : {})}
      disabled={Boolean(disabled)}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        className={cn(
          "focus-ring flex w-full items-center justify-between gap-2 border border-slate-300 bg-white text-left text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 data-[placeholder]:text-slate-400 aria-invalid:border-red-400",
          size === "sm" ? "h-10 rounded-md px-2.5 text-xs lg:h-8" : "h-10 rounded-lg px-3 text-sm",
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon asChild><ChevronDown className="shrink-0 text-slate-400" size={size === "sm" ? 14 : 16} /></SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={5}
          collisionPadding={8}
          className="z-[100] max-h-[min(320px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-slate-200 bg-white p-1 shadow-xl"
        >
          <SelectPrimitive.Viewport>
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                disabled={Boolean(option.disabled)}
                className="relative flex h-9 cursor-default select-none items-center rounded-md py-2 pl-3 pr-9 text-sm text-slate-700 outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-slate-100 data-[state=checked]:font-medium data-[state=checked]:text-teal-800"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-3 inline-flex items-center text-teal-700"><Check size={15} /></SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
