import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, Printer } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "./Button.js";
import type { PrintMenuProps } from "./PrintMenu.types.js";

export function PrintMenu({ items, label = "Yazdır" }: PrintMenuProps) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild><Button type="button" variant="secondary"><Printer size={15} />{label}<ChevronDown size={13} /></Button></Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} collisionPadding={12} className="z-[80] w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {items.map((item) => item.href ? <Popover.Close key={`${item.href}-${item.label}`} asChild>
            <Link to={item.href} target="_blank" rel="noreferrer" className="focus-ring flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-slate-700 hover:bg-slate-50">
              {item.icon && <span className="mt-0.5 shrink-0 text-slate-400">{item.icon}</span>}
              <span className="min-w-0"><strong className="block text-sm font-medium">{item.label}</strong>{item.description && <span className="mt-0.5 block text-xs leading-4 text-slate-400">{item.description}</span>}</span>
            </Link>
          </Popover.Close> : <span key={item.label} className="flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-slate-400">{item.icon && <span className="mt-0.5 shrink-0">{item.icon}</span>}<span className="text-xs leading-4">{item.label}</span></span>)}
          <Popover.Arrow className="fill-white" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
