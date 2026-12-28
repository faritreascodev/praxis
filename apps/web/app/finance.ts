import type { Account, Category, Data, Movement, Plan } from "./model";
import { addDays, periodOf } from "./dates.ts";

export const accountKinds: Record<Account["kind"], string> = {
  cash: "Efectivo",
  bank: "Cuenta bancaria",
  savings: "Ahorro o meta",
  investment: "Inversión",
  receivable: "Me deben",
  card: "Tarjeta de crédito",
  loan: "Préstamo o deuda",
};
export const flows = {
  expense: "Gasto",
  income: "Ingreso",
  transfer: "Transferencia",
};
export const rhythms: Record<Plan["repeat"], string> = {
  weekly: "Cada semana",
  biweekly: "Cada dos semanas",
  semimonthly: "Quincenal, el 15 y fin de mes",
  monthly: "Cada mes",
  quarterly: "Cada tres meses",
  yearly: "Cada año",
};
const owed = (a: Account) => a.kind === "card" || a.kind === "loan";
export const spendable = (a: Account) => a.kind === "cash" || a.kind === "bank";

// Balances are always computed from the opening amount and the movements up to a day.
export function balances(data: Data, day: string) {
  const total = new Map(
    data.accounts.map((a) => [a.id, owed(a) ? -a.opening : a.opening]),
  );
  const add = (id: string | null, cents: number) => {
    if (id) total.set(id, (total.get(id) ?? 0) + cents);
  };
  for (const m of data.movements) {
    if (m.day > day) continue;
    add(m.account, m.kind === "income" ? m.cents : -m.cents);
    if (m.kind === "transfer") add(m.target, m.cents);
  }
  return total;
}
export function flowOf(movements: Movement[]) {
  let income = 0,
    expense = 0;
  for (const m of movements)
    if (m.kind === "income") income += m.cents;
    else if (m.kind === "expense") expense += m.cents;
  return { income, expense, net: income - expense };
}
export const inMonth = (movements: Movement[], month: string) =>
  movements.filter((m) => m.day.startsWith(month));
export const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
export function byCategory(data: Data, movements: Movement[]) {
  const spent = new Map<string, number>();
  for (const m of movements)
    if (m.kind === "expense")
      spent.set(m.category ?? "", (spent.get(m.category ?? "") ?? 0) + m.cents);
  return Array.from(spent, ([id, cents]) => ({
    id,
    cents,
    title: data.categories.find((c) => c.id === id)?.title ?? "Sin categoría",
  })).sort((a, b) => b.cents - a.cents);
}
export function budgets(data: Data, month: string) {
  const spent = new Map(
    byCategory(data, inMonth(data.movements, month)).map((c) => [
      c.id,
      c.cents,
    ]),
  );
  return data.categories
    .filter((c): c is Category & { budget_cents: number } => !!c.budget_cents)
    .map((c) => ({ category: c, spent: spent.get(c.id) ?? 0 }))
    .sort(
      (a, b) =>
        b.spent / b.category.budget_cents - a.spent / a.category.budget_cents,
    );
}

const lastDay = (y: number, m: number) =>
  new Date(Date.UTC(y, m, 0)).getUTCDate();
const date = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
// Mirrors occurrence_after in the database. Months count from the origin, so the 31st never drifts.
export function occurrenceAfter(
  origin: string,
  rule: Plan["repeat"],
  after?: string | null,
) {
  const base = after && after >= origin ? after : addDays(origin, -1);
  if (rule === "semimonthly") {
    const next = addDays(base, 1);
    const [y, m, d] = next.split("-").map(Number);
    return date(y, m, d <= 15 ? 15 : lastDay(y, m));
  }
  if (rule === "weekly" || rule === "biweekly") {
    let d = origin;
    while (d <= base) d = addDays(d, rule === "weekly" ? 7 : 14);
    return d;
  }
  const step = { monthly: 1, quarterly: 3, yearly: 12 }[rule];
  const [y, m, d] = origin.split("-").map(Number);
  for (let n = 0; ; n += step) {
    const first = new Date(Date.UTC(y, m - 1 + n, 1));
    const [fy, fm] = [first.getUTCFullYear(), first.getUTCMonth() + 1];
    const day = date(fy, fm, Math.min(d, lastDay(fy, fm)));
    if (day > base) return day;
  }
}
// Occurrences still to be recorded, up to and including a day.
export function pendingDates(p: Plan, until: string) {
  const days: string[] = [];
  if (p.state !== "active") return days;
  let d = occurrenceAfter(p.day, p.repeat, p.settled);
  while (d <= until && (!p.until || d <= p.until)) {
    days.push(d);
    d = occurrenceAfter(p.day, p.repeat, d);
  }
  return days;
}
export const pending = (data: Data, until: string) =>
  data.plans
    .flatMap((plan) => pendingDates(plan, until).map((day) => ({ plan, day })))
    .sort((a, b) => a.day.localeCompare(b.day));

// What cash and bank accounts would hold at the end of the month if every series is met.
export function forecast(data: Data, today: string) {
  const { end } = periodOf("month", today);
  const liquid = new Set(data.accounts.filter(spendable).map((a) => a.id));
  let cents = 0;
  for (const [id, value] of balances(data, today))
    if (liquid.has(id)) cents += value;
  const available = cents;
  let income = 0,
    expense = 0;
  const move = (m: {
    kind: string;
    account: string;
    target: string | null;
    cents: number;
  }) => {
    const out = m.kind !== "income" && liquid.has(m.account);
    const into =
      (m.kind === "income" && liquid.has(m.account)) ||
      (!!m.target && liquid.has(m.target));
    if (out) expense += m.cents;
    if (into) income += m.cents;
  };
  for (const { plan } of pending(data, end)) move(plan);
  for (const m of data.movements) if (m.day > today && m.day <= end) move(m);
  return { available, income, expense, end: available + income - expense };
}
