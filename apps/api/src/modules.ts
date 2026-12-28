import { write } from "./writes.ts";
import { Router } from "express";
import { z } from "zod";
import { entities, schemas, type Entity } from "./entities.ts";
import type { DB } from "./db.ts";

const order: Record<Entity, string> = {
  goals: "year desc,priority desc,created",
  projects: "name",
  tasks: "priority desc,created desc",
  events: "day,starts",
  journal: "day desc,created desc",
  courses: "priority desc,title",
  skills: "area,title",
  evidence: "day desc,created desc",
  time_entries: "starts desc",
  habits: "created",
  reviews: "day desc",
  accounts: "created",
  categories: "kind,title",
  plans: "title",
  movements: "day desc,created desc",
};
export async function readSpace({ query }: DB, space: string) {
  const read = (sql: string) => query(sql, [space]);
  const notes = await read(
    `select id,title,body,blocks,notebook,project,pinned,updated,revision,
array(select target from note_links l where l.space=n.space and source=n.id) links
from notes n where space=$1 order by pinned desc,updated desc`,
  );
  const connections = await read(
    "select source,target,label from connections where space=$1",
  );
  const rows: Record<string, unknown[]> = {};
  for (const e of entities) {
    const extra =
      e === "events"
        ? "||jsonb_build_object('starts',to_char(starts,'HH24:MI'),'ends',to_char(ends,'HH24:MI'))"
        : e === "habits"
          ? "||jsonb_build_object('days',(select coalesce(jsonb_agg(h.day order by h.day),'[]') from habit_entries h where h.space=t.space and habit=t.id))"
          : "";
    rows[e] = (
      await read(
        `select to_jsonb(t)-'space'-'last_op'-'created_by_op'${extra} as item from ${e} t where space=$1 order by ${order[e]}`,
      )
    ).map((r) => r.item);
  }
  return { notes, connections, ...rows };
}
// Automatic series are recorded when the space is opened, without a background process.
export const postDue = (db: DB, space: string) =>
  db.query(
    "select post_due($1,(now() at time zone 'America/Guayaquil')::date)",
    [space],
  );
export function modules(db: DB) {
  const r = Router();
  for (const e of entities) {
    r.post("/" + e, async (req, res) =>
      write(db, req, res, e, schemas[e].parse(req.body)),
    );
    // Posted entries are corrected with a reverse entry, never edited.
    if (e === "journal") continue;
    r.put("/" + e + "/:id", async (req, res) =>
      write(db, req, res, e, schemas[e].parse(req.body)),
    );
  }
  const entry = z.object({ id: z.uuid(), day: z.iso.date() });
  const settlement = z.strictObject({
    cents: z.int().positive().max(2147483647),
    skip: z.boolean().default(false),
  });
  r.put("/plans/:id/occurrences/:day", async (req, res) => {
    const { id, day } = entry.parse(req.params);
    const { cents, skip } = settlement.parse(req.body);
    const op = z.uuid().parse(req.get("X-Praxis-Op") || crypto.randomUUID());
    const [{ outcome }] = await db.query<{ outcome: string }>(
      "select settle_plan($1,$2,$3,$4,$5,$6) as outcome",
      [res.locals.space, id, day, cents, skip, op],
    );
    res.sendStatus(outcome === "ok" ? 204 : outcome === "missing" ? 404 : 409);
  });
  r.put("/habits/:id/days/:day", async (req, res) => {
    const { id, day } = entry.parse(req.params);
    await db.query(
      "insert into habit_entries values($1,$2,$3) on conflict do nothing",
      [res.locals.space, id, day],
    );
    res.sendStatus(204);
  });
  r.delete("/habits/:id/days/:day", async (req, res) => {
    const { id, day } = entry.parse(req.params);
    await db.query(
      "delete from habit_entries where space=$1 and habit=$2 and day=$3",
      [res.locals.space, id, day],
    );
    res.sendStatus(204);
  });
  return r;
}
