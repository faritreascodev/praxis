import type { Data, Goal, Skill, TimeEntry } from "./model";
import {
  addDays,
  happens,
  iso,
  periodOf,
  show,
  weekStart,
  type Period,
} from "./dates.ts";
import { budgets, dueInstallments, flowOf, pending } from "./finance.ts";

// Progress comes from the measured results, never from the number of finished tasks.
export function goalProgress(g: Goal): number | null {
  if (!g.results.length) return null;
  let total = 0,
    weight = 0;
  for (const r of g.results) {
    const ratio = (r.current - r.start) / (r.target - r.start);
    total += Math.min(1, Math.max(0, ratio)) * r.weight;
    weight += r.weight;
  }
  return Math.round((total / weight) * 100);
}
export const levels = [
  "Sin conocimiento",
  "Reconocimiento conceptual",
  "Ejecución guiada",
  "Implementación autónoma",
  "Dominio profesional",
  "Dominio avanzado",
];
export function skillEvidence(data: Data, skill: Skill) {
  return data.evidence
    .filter((e) => e.skill === skill.id)
    .sort((a, b) => b.day.localeCompare(a.day));
}
export const dayOf = (instant: string) => iso(new Date(instant));
export const spent = (e: TimeEntry, now = Date.now()) =>
  (e.ends ? Date.parse(e.ends) : now) - Date.parse(e.starts);
export function timeBetween(data: Data, start: string, next: string) {
  return data.time_entries.filter((e) => {
    const day = dayOf(e.starts);
    return e.ends && day >= start && day < next;
  });
}
export const sum = (entries: TimeEntry[]) =>
  entries.reduce((n, e) => n + spent(e), 0);
export const openTasks = (data: Data) =>
  data.tasks.filter((t) => t.state !== "done");
export const isLate = (
  t: { day: string | null; due?: string | null },
  today: string,
) => !!((t.due && t.due < today) || (t.day && t.day < today && !t.due));
export function habitWeek(days: string[], day: string) {
  const start = weekStart(day),
    end = addDays(start, 7);
  return days.filter((d) => d >= start && d < end).length;
}
export function summary(data: Data, kind: Period, day: string) {
  const { start, next } = periodOf(kind, day);
  const within = (d?: string | null) => !!d && d >= start && d < next;
  const time = timeBetween(data, start, next);
  const manual = data.journal
    .filter((j) => within(j.day))
    .reduce(
      (n, j) =>
        n +
        (j.credit === "Ingresos" ? j.cents : 0) -
        (j.debit === "Ingresos" ? j.cents : 0) -
        (j.debit === "Gastos" ? j.cents : 0) +
        (j.credit === "Gastos" ? j.cents : 0),
      0,
    );
  return {
    completed: data.tasks.filter(
      (t) => t.completed && within(dayOf(t.completed)),
    ).length,
    time: sum(time),
    practice: sum(
      time.filter((e) => e.autonomy === "alone" || e.autonomy === "docs"),
    ),
    evidence: data.evidence.filter((e) => within(e.day)).length,
    habits: data.habits.reduce((n, h) => n + h.days.filter(within).length, 0),
    money: manual + flowOf(data.movements.filter((m) => within(m.day))).net,
  };
}
export type Notice = { id: string; kind: string; title: string; text: string };
export function notices(data: Data, today: string, now: Date): Notice[] {
  const list: Notice[] = [];
  const minutes = now.getHours() * 60 + now.getMinutes();
  for (const e of data.events) {
    const [h, m] = e.starts.split(":").map(Number);
    const left = h * 60 + m - minutes;
    if (left >= 0 && left <= 60 && happens(e, today))
      list.push({
        id: e.id,
        kind: "events",
        title: e.title,
        text: left ? "Empieza en " + left + " min" : "Empieza ahora",
      });
  }
  for (const t of openTasks(data))
    if (isLate(t, today))
      list.push({
        id: t.id!,
        kind: "tasks",
        title: t.title,
        text: "Vencida",
      });
    else if (t.due && t.due <= addDays(today, 1))
      list.push({
        id: t.id!,
        kind: "tasks",
        title: t.title,
        text: t.due === today ? "Vence hoy" : "Vence mañana",
      });
  for (const g of data.goals)
    if (g.state === "active" && g.due && g.due <= addDays(today, 7))
      list.push({
        id: g.id,
        kind: "goals",
        title: g.title,
        text: g.due < today ? "Fecha objetivo superada" : "Termina esta semana",
      });
  for (const { plan, day } of pending(data, today))
    if (!plan.auto && !list.some((n) => n.id === plan.id))
      list.push({
        id: plan.id,
        kind: "money",
        title: plan.title,
        text:
          "Por confirmar" + (day < today ? " desde el " + show(day) : " hoy"),
      });
  const owing = new Set<string>();
  for (const { debt, day } of dueInstallments(data, addDays(today, 3))) {
    // One notice per debt, about its oldest date.
    if (owing.has(debt.id) || (debt.kind === "receivable" && day > today))
      continue;
    owing.add(debt.id);
    list.push({
      id: debt.id,
      kind: "debts",
      title: debt.title,
      text:
        (debt.kind === "loan" ? "Pago " : "Cobro ") +
        (day < today
          ? "atrasado desde el " + show(day)
          : day === today
            ? "para hoy"
            : "el " + show(day)),
    });
  }
  for (const { category, spent } of budgets(data, today.slice(0, 7)))
    if (spent > category.budget_cents)
      list.push({
        id: category.id,
        kind: "money",
        title: category.title,
        text: "Superó su límite del mes",
      });
  const running = data.time_entries.find((e) => !e.ends);
  if (running && spent(running, +now) > 3 * 36e5)
    list.push({
      id: running.id,
      kind: "time_entries",
      title: running.title,
      text: "El temporizador lleva más de 3 horas",
    });
  return list;
}
