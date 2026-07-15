const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function assertDateOnly(value: string): string {
  if (!DATE_PATTERN.test(value) || Number.isNaN(new Date(`${value}T12:00:00Z`).getTime())) {
    throw new Error("Invalid date. Expected YYYY-MM-DD.");
  }
  return value;
}

export function previousDate(dateOnly: string): string {
  const date = new Date(`${dateOnly}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export function dateRangeEndingAt(dateOnly: string, days: number): string[] {
  const end = new Date(`${dateOnly}T12:00:00Z`);
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(end);
    date.setUTCDate(end.getUTCDate() - (days - index - 1));
    return date.toISOString().slice(0, 10);
  });
}

export function addDays(isoDate: string, days: number): string {
  const date = new Date(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
}

export function addMinutes(isoDate: string, minutes: number): string {
  const date = new Date(isoDate);
  date.setUTCMinutes(date.getUTCMinutes() + minutes);
  return date.toISOString();
}
