import type { ReactNode } from "react";

export type PrintMenuItem = {
  label: string;
  href?: string;
  description?: string;
  icon?: ReactNode;
};

export type PrintMenuProps = {
  items: readonly PrintMenuItem[];
  label?: string;
};
