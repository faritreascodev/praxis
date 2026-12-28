import type { Block, Repeat } from "./model";
export const iso = (d: Date) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const parse = (day: string) => new Date(day + "T12:00:00");
export function addDays(day: string, n: number) {
  const d = parse(day);
  d.setDate(d.getDate() + n);
  return iso(d);
}
export const weekday = (day: string) => (parse(day).getDay() + 6) % 7;
export const weekStart = (day: string) => addDays(day, -weekday(day));
export const range = (from: string, n: number) =>
  Array.from({ length: n }, (_, i) => addDays(from, i));
export const daysBetween = (a: string, b: string) =>
  Math.round((+parse(b) - +parse(a)) / 864e5);
export const show = (day: string, options: Intl.DateTimeFormatOptions = {}) =>
  parse(day).toLocaleDateString("es", {
    day: "numeric",
    month: "short",
    ...options,
  });

export const repeats: Record<Repeat, string> = {
  daily: "Cada día",
  weekdays: "De lunes a viernes",
  weekly: "Cada semana",
  monthly: "Cada mes",
};
export function happens(e: Block, day: string) {
  if (day < e.day || (e.until && day > e.until)) return false;
  if (day === e.day) return true;
  switch (e.repeat) {
    case "daily":
      return true;
    case "weekdays":
      return weekday(day) < 5;
    case "weekly":
      return daysBetween(e.day, day) % 7 === 0;
    case "monthly": {
      // A series on the 31st falls on the last day of shorter months.
      const [y, m, d] = day.split("-").map(Number);
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return d === Math.min(Number(e.day.slice(8)), last);
    }
    default:
      return false;
  }
}
export const eventsOn = (events: Block[], day: string) =>
  events
    .filter((e) => happens(e, day))
    .sort((a, b) => a.starts.localeCompare(b.starts));

export const periods = {
  day: "Día",
  week: "Semana",
  month: "Mes",
  quarter: "Trimestre",
  year: "Año",
};
export type Period = keyof typeof periods;
export function periodOf(kind: Period, day: string) {
  const [y, m] = day.split("-").map(Number);
  const first = (year: number, month: number) =>
    new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  const span = { day: 0, week: 0, month: 1, quarter: 3, year: 12 }[kind];
  const start =
    kind === "day"
      ? day
      : kind === "week"
        ? weekStart(day)
        : first(y, Math.floor((m - 1) / span) * span);
  const [sy, sm] = start.split("-").map(Number);
  const next = span
    ? first(sy, sm - 1 + span)
    : addDays(start, kind === "day" ? 1 : 7);
  return { start, next, end: addDays(next, -1) };
}
export function periodName(kind: Period, start: string) {
  const { end } = periodOf(kind, start);
  if (kind === "day") return show(start, { weekday: "long", year: "numeric" });
  if (kind === "week")
    return show(start) + " – " + show(end, { year: "numeric" });
  if (kind === "month")
    return parse(start).toLocaleDateString("es", {
      month: "long",
      year: "numeric",
    });
  if (kind === "quarter")
    return (
      "Trimestre " +
      (Math.floor(Number(start.slice(5, 7)) / 3) + 1) +
      " de " +
      start.slice(0, 4)
    );
  return start.slice(0, 4);
}
export function duration(ms: number) {
  const minutes = Math.round(ms / 60000);
  const h = Math.floor(minutes / 60);
  return h ? h + " h " + (minutes % 60) + " min" : minutes + " min";
}
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
