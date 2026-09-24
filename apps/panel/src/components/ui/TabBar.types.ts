import type { LucideIcon } from "lucide-react";

export type TabBarItem<T extends string> = {
  value: T;
  label: string;
  icon: LucideIcon;
  panelId: string;
};

export type TabBarProps<T extends string> = {
  tabs: readonly TabBarItem<T>[];
  value: T;
  onValueChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
};
