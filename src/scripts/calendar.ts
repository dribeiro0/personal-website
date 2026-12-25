/** Which days of a month an event reaches, and whether it is over. Days are those of the place where it happens. */
const two = (n: number) => String(n).padStart(2, '0');

/** `month` counts from 0, as Date does. */
export const reaches = (start: string, end: string, year: number, month: number) => {
  const length = new Date(year, month + 1, 0).getDate(), from = start.slice(0, 10), to = end.slice(0, 10);
  return Array.from({ length }, (_, i) => i + 1).filter((day) => { const it = `${year}-${two(month + 1)}-${two(day)}`; return it >= from && it <= to; });
};
/** From the day after its last one, where it happens. */
export const isOver = (end: string, zone: string, now: Date) => {
  const part = new Map(new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now).map(({ type, value }) => [type, value]));
  return `${part.get('year')}-${part.get('month')}-${part.get('day')}` > end.slice(0, 10);
};
