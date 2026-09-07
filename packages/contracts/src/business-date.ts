const readDatePart = (parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) => {
  const value = parts.find((part) => part.type === type)?.value;
  if (!value) throw new Error(`Tarih parçası bulunamadı: ${type}`);
  return Number(value);
};

const getTimeZoneOffsetMilliseconds = (instant: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const localTimeAsUtc = Date.UTC(
    readDatePart(parts, "year"),
    readDatePart(parts, "month") - 1,
    readDatePart(parts, "day"),
    readDatePart(parts, "hour"),
    readDatePart(parts, "minute"),
    readDatePart(parts, "second"),
  );
  return localTimeAsUtc - instant.getTime();
};

export const getCalendarDateInTimeZone = (instant: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const year = readDatePart(parts, "year");
  const month = String(readDatePart(parts, "month")).padStart(2, "0");
  const day = String(readDatePart(parts, "day")).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getDateAtCutoff = (date: string, cutoff: string, timeZone: string) => {
  const [year = 0, month = 0, day = 0] = date.split("-").map(Number);
  const [hour = 0, minute = 0, second = 0] = cutoff.split(":").map(Number);
  const wallTimeAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  let instant = new Date(wallTimeAsUtc);

  // Offset iteration converts the property's wall-clock cutoff to an exact instant, including DST changes.
  for (let iteration = 0; iteration < 3; iteration += 1) {
    instant = new Date(wallTimeAsUtc - getTimeZoneOffsetMilliseconds(instant, timeZone));
  }
  return instant;
};

const addCalendarDay = (date: string) => {
  const [year = 0, month = 0, day = 0] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
};

export const getBusinessDate = (now: Date, timeZone: string, cutoff: string) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const [cutoffHour = 0, cutoffMinute = 0, cutoffSecond = 0] = cutoff.split(":").map(Number);

  // Tesisin duvar saatini UTC gibi ele alıp kesim süresini düşürmek, DST farklarından bağımsız operasyon tarihini verir.
  const localTimeAsUtc = Date.UTC(
    readDatePart(parts, "year"),
    readDatePart(parts, "month") - 1,
    readDatePart(parts, "day"),
    readDatePart(parts, "hour"),
    readDatePart(parts, "minute"),
    readDatePart(parts, "second"),
  );
  const cutoffMilliseconds = ((cutoffHour * 60 + cutoffMinute) * 60 + cutoffSecond) * 1_000;

  return new Date(localTimeAsUtc - cutoffMilliseconds).toISOString().slice(0, 10);
};

export const getBusinessDayWindow = (businessDate: string, timeZone: string, cutoff: string) => ({
  start: getDateAtCutoff(businessDate, cutoff, timeZone),
  end: getDateAtCutoff(addCalendarDay(businessDate), cutoff, timeZone),
});
