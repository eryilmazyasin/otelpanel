import type { ReactElement, ReactNode } from "react";

export type ActionMenuItem = {
  label: string;
  icon?: ReactNode;
  description?: string;
  disabled?: boolean;
  separatorBefore?: boolean;
  onSelect?: () => void;
  href?: string;
  target?: "_blank";
};

export type ActionMenuProps = {
  trigger: ReactElement;
  items: readonly ActionMenuItem[];
  ariaLabel: string;
  align?: "start" | "end";
};
