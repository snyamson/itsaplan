export type BudgetPeriod = 'day' | 'week' | 'month';

const day = (date: Date) => date.toISOString().slice(0, 10);

// The calendar day, week (from Monday) or month holding `now`, in UTC.
export function periodOf(period: BudgetPeriod, now = new Date()) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const date = now.getUTCDate();
  const monday = date - ((now.getUTCDay() + 6) % 7);
  const [start, end] =
    period === 'month'
      ? [Date.UTC(year, month, 1), Date.UTC(year, month + 1, 1)]
      : period === 'week'
        ? [Date.UTC(year, month, monday), Date.UTC(year, month, monday + 7)]
        : [Date.UTC(year, month, date), Date.UTC(year, month, date + 1)];
  return {
    start: day(new Date(start)),
    resetsAt: new Date(end).toISOString(),
    elapsed: (now.getTime() - start) / (end - start),
    days: (end - start) / 86_400_000,
  };
}
