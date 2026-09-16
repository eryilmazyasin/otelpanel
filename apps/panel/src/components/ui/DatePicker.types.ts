export type DatePickerProps = {
  id?: string;
  value?: string;
  placeholder?: string;
  ariaLabel: string;
  disabled?: boolean;
  invalid?: boolean;
  minDate?: string;
  maxDate?: string;
  showTodayShortcut?: boolean;
  /** Ay modunda seçim YYYY-MM-01 olarak döner; varsayılan günlük seçim YYYY-MM-DD'dir. */
  selectionMode?: "day" | "month";
  className?: string;
  onValueChange: (value: string) => void;
};
