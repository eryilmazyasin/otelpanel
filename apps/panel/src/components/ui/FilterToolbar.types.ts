export type FilterOption<T extends string> = {
  value: T;
  label: string;
  count: number;
};

export type FilterToolbarProps<T extends string> = {
  options: FilterOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchLabel: string;
  searchPlaceholder: string;
};
