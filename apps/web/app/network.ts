import { Data, states } from "./model";
export const kinds = {
  notes: "Nota",
  tasks: "Tarea",
  projects: "Proyecto",
  events: "Evento",
  journal: "Asiento",
};
export type Kind = keyof typeof kinds;
export const colors: Record<Kind, string> = {
  notes: "#7663df",
  projects: "#137a98",
  events: "#d48330",
  tasks: "#1b9871",
  journal: "#c35c88",
};
export type Point = { id: string; kind: Kind; title: string; detail: string };
export type Relation = { source: string; target: string; label: string };
export type Edge = Relation & { manual: boolean };
export type Network = ReturnType<typeof network>;
export function network(data: Data) {
  const points = new Map<string, Point>(),
    edges: Edge[] = [];
  function add(
    id: string,
    kind: Kind,
    title: string,
    detail: string,
    project?: string | null,
  ) {
    points.set(id, { id, kind, title, detail });
    if (project)
      edges.push({
        source: id,
        target: project,
        label: "Proyecto",
        manual: false,
      });
  }
  for (const p of data.projects) add(p.id, "projects", p.name, "Proyecto");
  for (const n of data.notes) {
    add(
      n.id,
      "notes",
      n.title,
      n.notebook + " · " + n.body.slice(0, 120),
      n.project,
    );
    for (const target of n.links)
      edges.push({ source: n.id, target, label: "Mención", manual: false });
  }
  for (const t of data.tasks)
    if (t.id) {
      add(
        t.id,
        "tasks",
        t.title,
        [states[t.state], t.day].filter(Boolean).join(" · "),
        t.project,
      );
      if (t.note)
        edges.push({
          source: t.id,
          target: t.note,
          label: "Nota de origen",
          manual: false,
        });
    }
  for (const e of data.events)
    add(
      e.id,
      "events",
      e.title,
      e.day + " · " + e.starts + " – " + e.ends,
      e.project,
    );
  for (const j of data.journal)
    add(
      j.id,
      "journal",
      j.title,
      j.day +
        " · " +
        j.debit +
        " / " +
        j.credit +
        " · USD " +
        (j.cents / 100).toFixed(2),
      j.project,
    );
  for (const c of data.connections) edges.push({ ...c, manual: true });
  const adjacent = new Map<string, { point: Point; edge: Edge }[]>();
  for (const id of points.keys()) adjacent.set(id, []);
  for (const edge of edges) {
    const a = points.get(edge.source),
      b = points.get(edge.target);
    if (a && b) {
      adjacent.get(a.id)!.push({ point: b, edge });
      adjacent.get(b.id)!.push({ point: a, edge });
    }
  }
  return { points, edges, adjacent };
}
export function fold(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
