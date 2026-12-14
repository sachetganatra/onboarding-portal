export function parseIsoDate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`Invalid date: ${iso}`);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function formatIsoDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseIsoDate(value);
  return formatIsoDate(date) === value;
}

export function addCalendarDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return formatIsoDate(date);
}

export function isBusinessDay(iso: string): boolean {
  const day = parseIsoDate(iso).getUTCDay();
  return day !== 0 && day !== 6;
}

export function addBusinessDays(iso: string, days: number): string {
  if (days < 0) return subtractBusinessDays(iso, -days);
  let cursor = iso;
  let left = days;
  while (left > 0) {
    cursor = addCalendarDays(cursor, 1);
    if (isBusinessDay(cursor)) left -= 1;
  }
  return cursor;
}

export function subtractBusinessDays(iso: string, days: number): string {
  let cursor = iso;
  let left = days;
  while (left > 0) {
    cursor = addCalendarDays(cursor, -1);
    if (isBusinessDay(cursor)) left -= 1;
  }
  return cursor;
}

/** Signed count of business days crossed when moving from `fromIso` to `toIso`. */
export function businessDayDelta(fromIso: string, toIso: string): number {
  if (fromIso === toIso) return 0;
  const forward = toIso > fromIso;
  const start = forward ? fromIso : toIso;
  const end = forward ? toIso : fromIso;
  let cursor = start;
  let days = 0;
  while (cursor < end) {
    cursor = addCalendarDays(cursor, 1);
    if (isBusinessDay(cursor)) days += 1;
  }
  return forward ? days : -days;
}

export function shiftBusinessDays(iso: string, delta: number): string {
  if (delta === 0) return iso;
  if (delta > 0) return addBusinessDays(iso, delta);
  return subtractBusinessDays(iso, -delta);
}

export function formatShortDate(iso: string): string {
  if (!isIsoDate(iso)) return "";
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year.slice(2)}`;
}

export function formatLongDate(iso: string): string {
  if (!isIsoDate(iso)) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parseIsoDate(iso));
}

export function formatTimestamp(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    hourCycle: "h23",
  }).format(date) + " UTC";
}
