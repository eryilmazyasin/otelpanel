import { ChevronDown, Printer } from "lucide-react";

import { ActionMenu } from "./ActionMenu.js";
import { Button } from "./Button.js";
import type { PrintMenuProps } from "./PrintMenu.types.js";

export function PrintMenu({ items, label = "Yazdır" }: PrintMenuProps) {
  return <ActionMenu
    trigger={<Button type="button" variant="secondary"><Printer size={15} />{label}<ChevronDown size={13} /></Button>}
    items={items.map((item) => item.href ? { ...item, target: "_blank" as const } : item)}
    ariaLabel="Yazdırma seçenekleri"
  />;
}
