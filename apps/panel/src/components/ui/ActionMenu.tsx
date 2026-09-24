import * as Popover from "@radix-ui/react-popover";

import type { ActionMenuProps } from "./ActionMenu.types.js";

const itemClassName = "focus-ring flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

export function ActionMenu({ trigger, items, ariaLabel, align = "end" }: ActionMenuProps) {
  return <Popover.Root>
    <Popover.Trigger asChild>{trigger}</Popover.Trigger>
    <Popover.Portal>
      <Popover.Content align={align} sideOffset={6} collisionPadding={12} className="z-[80] w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl focus:outline-none" aria-label={ariaLabel}>
        {items.map((item, index) => <div key={`${item.label}-${index}`}>
          {item.separatorBefore && <div className="my-1 border-t border-slate-100" />}
          {item.href && !item.disabled ? <Popover.Close asChild><a href={item.href} target={item.target} rel={item.target === "_blank" ? "noreferrer" : undefined} className={itemClassName}>
            {item.icon && <span className="mt-0.5 shrink-0 text-slate-400">{item.icon}</span>}
            <span className="min-w-0"><span className="block font-medium">{item.label}</span>{item.description && <span className="mt-0.5 block text-xs leading-4 text-slate-400">{item.description}</span>}</span>
          </a></Popover.Close> : item.onSelect ? <Popover.Close asChild><button type="button" disabled={item.disabled} onClick={item.onSelect} className={itemClassName}>
            {item.icon && <span className="mt-0.5 shrink-0 text-slate-400">{item.icon}</span>}
            <span className="min-w-0"><span className="block font-medium">{item.label}</span>{item.description && <span className="mt-0.5 block text-xs leading-4 text-slate-400">{item.description}</span>}</span>
          </button></Popover.Close> : <span className="flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm text-slate-400">
            {item.icon && <span className="mt-0.5 shrink-0">{item.icon}</span>}
            <span className="min-w-0"><span className="block font-medium">{item.label}</span>{item.description && <span className="mt-0.5 block text-xs leading-4">{item.description}</span>}</span>
          </span>}
        </div>)}
        <Popover.Arrow className="fill-white" />
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
