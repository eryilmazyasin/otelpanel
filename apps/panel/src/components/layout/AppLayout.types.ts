import type { LucideIcon } from "lucide-react";

import type { Role } from "@otelpanel/contracts";

export type NavigationItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  roles?: Role[];
};

export type NavigationGroup = {
  id: string;
  label: string;
  items: NavigationItem[];
};
