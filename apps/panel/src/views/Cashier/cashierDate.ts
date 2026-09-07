const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export const isValidCashierBusinessDate = (value: string) => {
  if (!isoDatePattern.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const resolveCashierBusinessDate = (requestedDate: string | null, currentBusinessDate: string) => (
  requestedDate && isValidCashierBusinessDate(requestedDate) && requestedDate <= currentBusinessDate
    ? requestedDate
    : currentBusinessDate
);

export const shiftCashierBusinessDate = (date: string, days: number) => {
  const shifted = new Date(`${date}T12:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
};
