import type { Data, Note, Block } from "../model";
import type { Position } from "../positions";
import { markdown } from "../../../../packages/shared/markdown.ts";
export type Payload = Record<string, unknown>;
export type Change = {
  key: string;
  id: string;
  path: string;
  method: string;
  body: Payload;
  expected?: number;
  time: string;
  previous?: string | null;
};
export type Conflict = { change: Change; remote?: Payload; code: number };
export type Local = {
  data: Data;
  positions: Position[];
  queue: Change[];
  blocked?: Conflict;
  confirmed: number;
};
export const collections = [
  "tasks",
  "projects",
  "events",
  "notes",
  "journal",
  "goals",
  "courses",
  "skills",
  "evidence",
  "time_entries",
  "habits",
  "reviews",
  "accounts",
  "categories",
  "plans",
  "movements",
] as const;
type Collection = (typeof collections)[number];
const isCollection = (k: string): k is Collection =>
  (collections as readonly string[]).includes(k);
// A copy stored by an earlier version does not know the newer modules.
export function complete(data: Data): Data {
  const full = { ...data };
  for (const k of collections) (full[k] as unknown) ??= [];
  return full;
}
// Values the server fills in when a creation leaves them out.
const flow = { target: null, category: null, project: null, detail: "" };
const free = { debt: null, installment: null };
const defaults: Partial<Record<Collection, Payload>> = {
  accounts: {
    opening: 0,
    target_cents: null,
    due: null,
    state: "active",
    detail: "",
    party: "",
    installments: null,
    repeat: null,
  },
  categories: { budget_cents: null },
  movements: { ...flow, ...free },
  plans: { ...flow, until: null, auto: false, state: "active", settled: null },
};
const reference: Partial<Record<Collection, string>> = {
  projects: "project",
  notes: "note",
  goals: "goal",
  courses: "course",
  skills: "skill",
  tasks: "task",
  categories: "category",
  plans: "plan",
};
function discard(local: Local, kind: Collection, id: string) {
  const d = local.data;
  const lists = d as unknown as Record<Collection, Payload[]>;
  lists[kind] = lists[kind].filter((r) => r.id !== id);
  const field = reference[kind];
  if (kind === "skills") d.evidence = d.evidence.filter((e) => e.skill !== id);
  if (field)
    for (const k of collections)
      lists[k] = lists[k].map((r) =>
        r[field] === id ? { ...r, [field]: null } : r,
      );
  d.notes = d.notes.map((n) =>
    n.links.includes(id) ? { ...n, links: n.links.filter((x) => x !== id) } : n,
  );
  d.connections = d.connections.filter(
    (e) => e.source !== id && e.target !== id,
  );
  local.positions = local.positions.filter((p) => p.id !== id);
}
// Another device already paid this installment, so there is nothing left to send.
export const paid = (d: Data, c: Change) =>
  c.path === "movements" &&
  c.method === "POST" &&
  !!c.body.debt &&
  d.movements.some(
    (m) =>
      m.id !== c.id &&
      m.debt === c.body.debt &&
      m.installment === c.body.installment,
  );
// The same refusals the server would give, so an offline change does not end in a conflict.
export function refused(d: Data, c: Change) {
  const [kind] = c.path.split("/");
  if (kind === "accounts" && c.method === "DELETE")
    return [...d.movements, ...d.plans].some(
      (m) => m.account === c.id || m.target === c.id,
    );
  if (paid(d, c)) return true;
  if (kind === "categories" && c.method !== "DELETE")
    return d.categories.some(
      (x) =>
        x.id !== c.id && x.kind === c.body.kind && x.title === c.body.title,
    );
  return false;
}
export function find(
  data: Data,
  path: string,
  id: string,
): Payload | undefined {
  const kind = collections.find((k) => k === path.split("/")[0]);
  return kind ? data[kind].find((v) => v.id === id) : undefined;
}
export function pair(c: Change) {
  const [, a, b] = c.path.split("/");
  return [String(c.body.source || a), String(c.body.target || b)].sort();
}
export function relation(data: Data, c: Change) {
  const [a, b] = pair(c);
  return data.connections.find((r) => r.source === a && r.target === b);
}
export function operation(
  data: Data,
  path: string,
  method: string,
  body: Payload,
  expected?: number,
): Change {
  const [kind, target] = path.split("/");
  const key = String(body.requestId || crypto.randomUUID());
  const id = method === "POST" ? key : target || key;
  // Only notes send the identity in the body. The rest travels in headers.
  if (kind !== "notes" && "requestId" in body) {
    body = { ...body };
    delete body.requestId;
  }
  const change: Change = {
    key,
    id,
    path,
    method,
    body,
    time: new Date().toISOString(),
  };
  if (method !== "POST" && isCollection(kind) && path.split("/").length === 2)
    change.expected = Number(
      body.revision ?? expected ?? find(data, path, id)?.revision ?? 1,
    );
  if (kind === "connections")
    change.previous = relation(data, change)?.label ?? null;
  return change;
}
export function headers(owner: string, c: Change) {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Praxis-Owner": owner,
    "X-Praxis-Op": c.key,
  };
  if (c.method === "POST") h["X-Praxis-Id"] = c.id;
  if (c.expected) h["X-Praxis-Revision"] = String(c.expected);
  if (c.path.startsWith("connections"))
    h["X-Praxis-Link"] = encodeURIComponent(JSON.stringify(c.previous ?? null));
  return h;
}
// Rebuild the local workspace in dependency order, without changing the wire payload.
export function apply(local: Local, c: Change) {
  const { id, body: b } = c,
    d = local.data;
  const kind = c.path.split("/")[0];
  const parts = c.path.split("/");
  if (kind === "habits" && parts[2] === "days") {
    d.habits = d.habits.map((h) => {
      if (h.id !== id) return h;
      const days = h.days.filter((x) => x !== parts[3]);
      if (c.method === "PUT") days.push(parts[3]);
      return { ...h, days: days.sort() };
    });
    return { id };
  }
  if (kind === "plans" && parts[2] === "occurrences") {
    const plan = d.plans.find((p) => p.id === id);
    const [day, now] = [parts[3], c.time.slice(0, 10)];
    if (!plan || (plan.settled && plan.settled >= day)) return { id };
    if (!b.skip)
      d.movements = [
        {
          id: c.key,
          revision: 1,
          title: plan.title,
          kind: plan.kind,
          day: day < now ? day : now,
          cents: Number(b.cents),
          account: plan.account,
          target: plan.target,
          category: plan.category,
          project: plan.project,
          detail: plan.detail,
          plan: id,
          occurrence: day,
        },
        ...d.movements,
      ];
    d.plans = d.plans.map((p) => (p.id === id ? { ...p, settled: day } : p));
    return { id };
  }
  if (c.method === "DELETE" && isCollection(kind)) {
    discard(local, kind, id);
    return { id };
  }
  const before = find(d, c.path, id);
  const row: Payload = {
    created: c.time,
    ...before,
    ...b,
    id,
    revision: (c.expected || 0) + 1,
  };
  const without = <T extends { id?: string }>(list: T[]) =>
    list.filter((r) => r.id !== id);
  switch (kind) {
    case "projects":
      d.projects = [
        ...without(d.projects),
        row as unknown as Data["projects"][number],
      ];
      break;
    case "tasks": {
      const done = b.state === "done";
      // The server opens the next occurrence when this change is confirmed.
      if (done && before && before.state !== "done") row.repeat = null;
      row.completed = done ? (before?.completed ?? c.time) : null;
      d.tasks = [row as Data["tasks"][number], ...without(d.tasks)];
      break;
    }
    case "events":
      d.events = [row as unknown as Block, ...without(d.events)].sort((a, b) =>
        (a.day + a.starts).localeCompare(b.day + b.starts),
      );
      break;
    case "notes": {
      const note = { ...row, updated: c.time } as unknown as Note;
      if (note.blocks) note.body = markdown(note.blocks);
      d.notes = [note, ...without(d.notes)].sort(
        (a, b) => Number(b.pinned) - Number(a.pinned),
      );
      return note;
    }
    case "connections": {
      const [source, target] = pair(c);
      const edge = relation(d, c);
      d.connections = d.connections.filter((e) => e !== edge);
      if (c.method !== "DELETE")
        d.connections.push({ source, target, label: String(b.label) });
      break;
    }
    case "graph": {
      const positions = new Map(local.positions.map((p) => [p.id, p]));
      for (const p of b as unknown as Position[]) positions.set(p.id, p);
      local.positions = Array.from(positions.values());
      break;
    }
    default: {
      if (!isCollection(kind)) throw Error("Esta operación necesita conexión.");
      if (kind === "habits") row.days ??= [];
      const lists = d as unknown as Record<string, Payload[]>;
      const full = { ...defaults[kind], ...row };
      const others = lists[kind].filter((r) => r.id !== id);
      lists[kind] = kind === "accounts" ? [...others, full] : [full, ...others];
      if (kind === "categories")
        d.categories.sort((x, y) => x.title.localeCompare(y.title));
      if (kind === "movements")
        d.movements.sort((x, y) => y.day.localeCompare(x.day));
      if (kind === "time_entries")
        d.time_entries.sort((x, y) => y.starts.localeCompare(x.starts));
    }
  }
  return { id, revision: row.revision };
}
export function rebuild(local: Local, remote: Data) {
  local.data = complete(remote);
  for (const item of local.queue) apply(local, item);
}
export type Choice = "server" | "mine" | "copy" | "rename";
export function resolveConflict(local: Local, choice: Choice, name = "") {
  const issue = local.blocked;
  if (!issue || local.queue[0]?.key !== issue.change.key)
    throw Error("El conflicto ha cambiado.");
  const { change: c, remote } = issue;
  const kind = c.path.split("/")[0];
  const matches = (x: Change) =>
    kind === "connections"
      ? x.path.startsWith("connections") && pair(x).join() === pair(c).join()
      : x.id === c.id && x.path.split("/")[0] === kind;
  const edits = local.queue.filter(matches);
  const latest = edits[edits.length - 1];
  const rest = local.queue.filter((x) => !matches(x));
  if (choice === "server") {
    if (
      !remote &&
      c.method === "POST" &&
      rest.some((x) => JSON.stringify(x.body).includes(c.id))
    )
      throw Error(
        "Hay registros que dependen de este elemento. Cambia su nombre.",
      );
    local.queue = rest;
  } else if (choice === "rename") {
    if (!name.trim()) throw Error("Escribe otro nombre.");
    local.queue[0] = { ...c, body: { ...c.body, name: name.trim() } };
  } else {
    const copy = choice === "copy";
    const key = crypto.randomUUID();
    const next: Change = { ...latest, key, body: { ...latest.body } };
    if (copy) {
      next.method = "POST";
      next.path = kind;
      next.id = key;
      delete next.expected;
      next.body.title = String(next.body.title).slice(0, 230) + " (copia)";
      delete next.body.revision;
    } else if (kind === "connections")
      next.previous = remote ? String(remote.label) : null;
    else next.expected = Number(remote?.revision);
    if (kind === "notes") {
      next.body.requestId = key;
      if (!copy) next.body.revision = next.expected;
    }
    local.queue = [next, ...rest];
  }
  delete local.blocked;
}
