import type { ReactNode } from "react";

export type FilterOption<T extends string> = {
  value: T;
  label: string;
  count: number;
};

export type FilterToolbarProps<T extends string> = {
  options: FilterOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  filterLabel?: string;
  compactFilterLabel?: string;
  countNoun?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchLabel: string;
  searchPlaceholder: string;
  actions?: ReactNode;
};
