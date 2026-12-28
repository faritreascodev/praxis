import { workspace, mutate, logout } from "./offline/client";
// PUT replaces the record, so every editable field travels with each change.
export function taskBody(t: Task) {
  return {
    title: t.title,
    detail: t.detail ?? "",
    day: t.day,
    due: t.due ?? null,
    state: t.state,
    project: t.project,
    goal: t.goal ?? null,
    note: t.note ?? null,
    priority: t.priority ?? 0,
    repeat: t.repeat ?? null,
    checks: t.checks ?? [],
  };
}
export const states = {
  inbox: "Bandeja",
  todo: "Por hacer",
  doing: "En curso",
  done: "Hecho",
};
export type State = keyof typeof states;
export type Repeat = "daily" | "weekdays" | "weekly" | "monthly";
export type Check = { text: string; done: boolean };
export type Task = {
  detail?: string;
  due?: string | null;
  goal?: string | null;
  repeat?: Repeat | null;
  checks?: Check[];
  completed?: string | null;
  id?: string;
  revision?: number;
  note?: string | null;
  priority?: number;
  title: string;
  state: State;
  day: string | null;
  project: string | null;
};
type RecordBase = { id: string; title: string; project: string | null };
export type Note = RecordBase & {
  revision: number;
  body: string;
  blocks?: import("./blocks").ContentBlock[] | null;
  notebook: string;
  pinned: boolean;
  links: string[];
  updated: string;
};
export type Block = RecordBase & {
  revision?: number;
  day: string;
  starts: string;
  ends: string;
  detail?: string;
  repeat?: Repeat | null;
  until?: string | null;
};
export type Entry = RecordBase & {
  day: string;
  debit: string;
  credit: string;
  cents: number;
};
type Item = { id: string; revision?: number; title: string };
export type Project = {
  id: string;
  name: string;
  revision?: number;
  detail?: string;
  goal?: string | null;
  due?: string | null;
  state?: "active" | "paused" | "done";
};
export type Result = {
  title: string;
  unit: string;
  start: number;
  current: number;
  target: number;
  weight: number;
};
export type Goal = Item & {
  why: string;
  area: string;
  year: number;
  starts: string | null;
  due: string | null;
  state: "active" | "paused" | "done" | "dropped";
  priority: number;
  results: Result[];
};
export type Course = Item & {
  author: string;
  platform: string;
  url: string;
  kind: string;
  ownership: "wishlist" | "owned";
  state: "pending" | "planned" | "doing" | "paused" | "done" | "dropped";
  progress: number | null;
  priority: number;
  goal: string | null;
  detail: string;
};
export type Skill = Item & { area: string; detail: string };
export type Evidence = Item & {
  skill: string;
  course: string | null;
  day: string;
  level: number;
  autonomy: string;
  url: string;
  detail: string;
};
export type TimeEntry = Item & {
  starts: string;
  ends: string | null;
  kind: string;
  autonomy: string | null;
  project: string | null;
  task: string | null;
  goal: string | null;
  course: string | null;
  skill: string | null;
  detail: string;
};
export type Habit = Item & {
  area: string;
  detail: string;
  per_week: number;
  state: "active" | "paused";
  days: string[];
};
export type Review = {
  id: string;
  revision?: number;
  kind: import("./dates").Period;
  day: string;
  wins: string;
  lessons: string;
  obstacles: string;
  changes: string;
  next: string;
};
export type Account = Item & {
  kind:
    "cash" | "bank" | "savings" | "investment" | "receivable" | "card" | "loan";
  opening: number;
  target_cents: number | null;
  due: string | null;
  state: "active" | "archived";
  detail: string;
  party?: string | null;
  installments?: number | null;
  repeat?: Plan["repeat"] | null;
};
export type Category = Item & {
  kind: "expense" | "income";
  budget_cents: number | null;
};
type Flow = Item & {
  kind: "expense" | "income" | "transfer";
  cents: number;
  day: string;
  account: string;
  target: string | null;
  category: string | null;
  project: string | null;
  detail: string;
};
export type Movement = Flow & {
  plan?: string | null;
  occurrence?: string | null;
  debt?: string | null;
  installment?: number | null;
};
export type Plan = Flow & {
  repeat:
    "weekly" | "biweekly" | "semimonthly" | "monthly" | "quarterly" | "yearly";
  until: string | null;
  auto: boolean;
  state: "active" | "paused";
  settled?: string | null;
};
export type Data = {
  accounts: Account[];
  categories: Category[];
  plans: Plan[];
  movements: Movement[];
  goals: Goal[];
  courses: Course[];
  skills: Skill[];
  evidence: Evidence[];
  time_entries: TimeEntry[];
  habits: Habit[];
  reviews: Review[];
  owner: string;
  expires: string;
  version?: number;
  connections: import("./network").Relation[];
  notes: Note[];
  events: Block[];
  journal: Entry[];
  tasks: Task[];
  projects: Project[];
};
export function today() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export async function api(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
  expected?: number,
) {
  if (path === "workspace") return workspace();
  if (path === "logout") return logout();
  const response =
    method !== "GET" && path !== "login"
      ? await mutate(
          path,
          method,
          (body ?? {}) as Record<string, unknown>,
          expected,
        )
      : await fetch("/api/v1/" + path, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
  if (!response.ok)
    throw Error(
      response.status === 401
        ? "Acceso denegado. Revisa tus datos o inicia sesión de nuevo."
        : response.status === 409
          ? path.startsWith("projects")
            ? "Ya existe un proyecto con ese nombre o el registro cambió en otra pestaña."
            : path.startsWith("time_entries")
              ? "Ese intervalo se cruza con otro registro de tiempo."
              : path === "reviews"
                ? "Ya existe una revisión de ese período."
                : path.startsWith("categories")
                  ? "Ya existe una categoría con ese nombre o cambió en otra pestaña."
                  : path.startsWith("accounts/") && method === "DELETE"
                    ? "Esta cuenta tiene movimientos. Archívala para conservar el historial."
                    : path === "movements"
                      ? "Esa cuota ya estaba pagada."
                      : "Este registro cambió en otro dispositivo o pestaña. Ya tienes la versión nueva: ábrelo otra vez para editar."
          : "No se pudo realizar la operación. Revisa los datos y la conexión.",
    );
  if (response.status !== 204) return response.json();
}
