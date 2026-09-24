import { ChevronDown, Printer } from "lucide-react";

import { ActionMenu } from "./ActionMenu.js";
import { printActionClassName } from "./PrintAction.js";
import type { PrintMenuProps } from "./PrintMenu.types.js";

export function PrintMenu({ items, label = "Yazdır" }: PrintMenuProps) {
  return <ActionMenu
    trigger={<button type="button" className={printActionClassName()}><Printer size={15} />{label}<ChevronDown size={13} /></button>}
    items={items.map((item) => item.href ? { ...item, target: "_blank" as const } : item)}
    ariaLabel="Yazdırma seçenekleri"
  />;
}
