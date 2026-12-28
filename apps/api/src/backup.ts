import express, { Router } from "express";
import { createHash } from "node:crypto";
import { z } from "zod";
import { fields } from "./notes.ts";
import { markdown } from "./blocks.ts";
import { columnsOf, entities, schemas, type Entity } from "./entities.ts";
import { readSpace } from "./modules.ts";
import type { DB } from "./db.ts";

type Row = Record<string, unknown>;
type Table = { table: string; columns: string[]; rows: Row[] };
const uuid = z.uuid().toLowerCase();
const stamp = z.iso.datetime({ offset: true });
const revision = z.int().positive().default(1);
const pairs = z.object({ source: uuid, target: uuid });
const list = <T extends z.ZodType>(item: T) => z.array(item).max(50000);
const extras = z.object({
  id: uuid,
  revision,
  created: stamp.optional(),
  completed: stamp.nullish(),
  settled: z.iso.date().nullish(),
  plan: uuid.nullish(),
  occurrence: z.iso.date().nullish(),
  updated: stamp.optional(),
});
const archive = z.object({
  notes: list(z.looseObject({})).default([]),
  connections: list(
    pairs.extend({ label: z.string().trim().min(1).max(64) }),
  ).default([]),
  positions: list(
    z.object({
      id: uuid,
      x: z.number().min(-1e7).max(1e7),
      y: z.number().min(-1e7).max(1e7),
    }),
  ).default([]),
  versions: list(
    z.object({
      note: uuid,
      revision,
      saved: stamp,
      title: z.string().max(240),
      snapshot: z.looseObject({ id: uuid }),
      restored: z.int().positive().nullable(),
    }),
  ).default([]),
});

function rowsOf(kind: Entity, raw: unknown): Row[] {
  return list(z.looseObject({}))
    .default([])
    .parse(raw)
    .map((item) => {
      const known = Object.fromEntries(
        columnsOf(kind)
          .filter((c) => item[c] !== undefined)
          .map((c) => [c, item[c]]),
      );
      const { id, revision, created, completed, settled, plan, occurrence } =
        extras.parse(item);
      return {
        ...schemas[kind].parse(known),
        id,
        created: created ?? new Date().toISOString(),
        ...(kind === "journal" ? {} : { revision }),
        ...(kind === "tasks" ? { completed: completed ?? null } : {}),
        ...(kind === "plans" ? { settled: settled ?? null } : {}),
        ...(kind === "movements"
          ? { plan: plan ?? null, occurrence: occurrence ?? null }
          : {}),
      };
    });
}

export function tables(input: unknown): Table[] {
  const raw = z.looseObject({}).parse(input);
  const { notes, connections, positions, versions } = archive.parse(raw);
  const out: Table[] = [];
  const add = (table: string, rows: Row[]) => {
    if (rows.length) out.push({ table, columns: Object.keys(rows[0]), rows });
  };
  const rows = Object.fromEntries(
    entities.map((e) => [e, rowsOf(e, raw[e])]),
  ) as Record<Entity, Row[]>;
  add("goals", rows.goals);
  add("projects", rows.projects);
  const documents = notes.map((n) => {
    const { links, blocks, body, ...rest } = fields.strip().parse(n);
    const { id, revision, updated } = extras.parse(n);
    return {
      links,
      row: {
        ...rest,
        id,
        revision,
        blocks: blocks ?? null,
        body: z
          .string()
          .max(30000)
          .parse(blocks ? markdown(blocks) : (body ?? "")),
        updated: updated ?? new Date().toISOString(),
      },
    };
  });
  add(
    "notes",
    documents.map((d) => d.row),
  );
  const known = new Set(documents.map((d) => d.row.id));
  add(
    "note_links",
    documents.flatMap(({ row, links }) =>
      links
        .map((target) => target.toLowerCase())
        .filter((target) => target !== row.id && known.has(target))
        .map((target) => ({ source: row.id, target })),
    ),
  );
  add("note_versions", versions as Row[]);
  for (const e of entities)
    if (!["goals", "projects"].includes(e)) add(e, rows[e]);
  const habits = list(
    z.object({ id: uuid, days: z.array(z.iso.date()).max(20000).default([]) }),
  )
    .default([])
    .parse(raw.habits);
  add(
    "habit_entries",
    habits.flatMap((h) => h.days.map((day) => ({ habit: h.id, day }))),
  );
  add("connections", connections);
  add(
    "graph_positions",
    positions.map(({ id, x, y }) => ({ resource: id, x, y })),
  );
  // Evidence and time refer to courses, skills and tasks, so they go after them.
  const last = (t: Table) =>
    ["time_entries", "evidence"].includes(t.table)
      ? 1
      : t.table === "connections" || t.table === "graph_positions"
        ? 2
        : 0;
  return out.sort((a, b) => last(a) - last(b));
}

const identifiers =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
// The same file always produces the same identities, so importing twice is harmless.
export function relocate(text: string, space: string) {
  return text.replace(identifiers, (id) => {
    const h = createHash("sha256")
      .update(space + id.toLowerCase())
      .digest("hex");
    return [
      h.slice(0, 8),
      h.slice(8, 12),
      "4" + h.slice(13, 16),
      "8" + h.slice(17, 20),
      h.slice(20, 32),
    ].join("-");
  });
}

export async function load(db: DB, space: string, input: unknown) {
  let content = tables(input);
  const ids = content.flatMap((t) => t.rows.map((r) => r.id).filter(Boolean));
  const identities = [
    ...entities.filter((e) => !["journal"].includes(e)),
    "notes",
    "journal",
  ];
  const [{ foreign }] = await db.query<{ foreign: boolean }>(
    "select " +
      identities
        .map(
          (t) =>
            `exists(select 1 from ${t} where id=any($1::uuid[]) and space<>$2)`,
        )
        .join(" or ") +
      ' as "foreign"',
    [ids, space],
  );
  let text = JSON.stringify(content);
  if (foreign) text = relocate(text, space);
  // A project or category with the same name is the same one.
  content = JSON.parse(text) as Table[];
  const names = await db.query<{ id: string; name: string }>(
    `select id,'projects:'||name as name from projects where space=$1
union all select id,'categories:'||kind||':'||title from categories where space=$1`,
    [space],
  );
  const current = new Map(names.map((p) => [p.name, p.id]));
  for (const { table, rows } of content) {
    if (table !== "projects" && table !== "categories") continue;
    for (const p of rows) {
      const name =
        table === "projects"
          ? "projects:" + p.name
          : "categories:" + p.kind + ":" + p.title;
      const id = current.get(name);
      if (id && id !== p.id) text = text.replaceAll(String(p.id), id);
    }
  }
  content = JSON.parse(text) as Table[];
  // Identities may have changed. Links are stored in canonical order.
  for (const t of content)
    if (t.table === "connections")
      for (const row of t.rows)
        [row.source, row.target] = [row.source, row.target].sort();
  const [{ added }] = await db.query<{ added: number }>(
    "select import_rows($1,$2::jsonb) as added",
    [space, JSON.stringify(content)],
  );
  return added;
}

export function backup(db: DB) {
  const r = Router();
  r.get("/export", async (_, res) => {
    const space = res.locals.space;
    res.json({
      format: "praxis-2",
      exported: new Date().toISOString(),
      ...(await readSpace(db, space)),
      positions: await db.query(
        "select resource as id,x,y from graph_positions where space=$1",
        [space],
      ),
      versions: await db.query(
        "select note,revision,saved,title,snapshot,restored from note_versions where space=$1 order by note,revision",
        [space],
      ),
    });
  });
  r.post("/import", express.json({ limit: "25mb" }), async (req, res) => {
    res.json({ added: await load(db, res.locals.space, req.body) });
  });
  return r;
}
