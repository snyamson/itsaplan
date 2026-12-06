const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function local(day: string, hours: number, minutes: number, seconds: number, ms: number) {
  const parts = DAY.exec(day);
  if (!parts) return null;
  const [year, month, date] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  const moment = new Date(year, month - 1, date, hours, minutes, seconds, ms);
  // A day that does not exist (month 13, the 45th) rolls over to another one: refuse it.
  const real =
    moment.getFullYear() === year && moment.getMonth() === month - 1 && moment.getDate() === date;
  return real ? moment.toISOString() : null;
}

// A first day starts at the start of that day, and a last day lasts to its end, where you are.
export const dayStart = (day: string) => local(day, 0, 0, 0, 0);
export const dayEnd = (day: string) => local(day, 23, 59, 59, 999);

// The day a moment falls on, where you are, as a date box wants it.
export function dayOf(moment: string | null): string {
  const when = moment ? new Date(moment) : null;
  if (!when || Number.isNaN(when.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`;
}
