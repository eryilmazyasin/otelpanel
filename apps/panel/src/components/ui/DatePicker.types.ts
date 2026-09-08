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
  className?: string;
  onValueChange: (value: string) => void;
};
