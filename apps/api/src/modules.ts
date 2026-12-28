import { blocks, markdown } from "./blocks.ts";
import { Router } from "express";
import { z } from "zod";
import type { DB } from "./db.ts";
const base = {
  title: z.string().trim().min(1).max(240),
  project: z.uuid().nullable(),
};
const note = z.strictObject({
  ...base,
  body: z.string().max(30000).optional(),
  blocks: blocks.optional(),
  notebook: z.string().trim().min(1).max(60),
  pinned: z.boolean(),
  links: z.array(z.uuid()).max(100),
});
const time = z.iso.time({ precision: -1 });
const event = z
  .strictObject({ ...base, day: z.iso.date(), starts: time, ends: time })
  .refine((e) => e.starts < e.ends);
const account = z.enum([
  "Caja",
  "Banco",
  "Ingresos",
  "Gastos",
  "Pasivos",
  "Patrimonio",
]);
const entry = z
  .strictObject({
    ...base,
    day: z.iso.date(),
    debit: account,
    credit: account,
    cents: z.int().positive().max(2147483647),
  })
  .refine((e) => e.debit !== e.credit);

export async function readModules({ query }: DB, space: string) {
  const notes = await query(
    `select id,title,body,blocks,notebook,project,pinned,updated,
array(select target from note_links l where l.space=n.space and source=n.id) links
from notes n where space=$1 order by pinned desc,updated desc`,
    [space],
  );
  const events = await query(
    "select id,title,day::text,project,to_char(starts,'HH24:MI') starts,to_char(ends,'HH24:MI') ends from events where space=$1 order by day,starts",
    [space],
  );
  const journal = await query(
    "select id,title,day::text,project,debit,credit,cents from journal where space=$1 order by day desc,created desc",
    [space],
  );
  return { notes, events, journal };
}
export function modules({ query }: DB) {
  const r = Router();
  r.post("/journal", async (req, res) => {
    const t = entry.parse(req.body);
    const [row] = await query(
      "insert into journal(space,title,project,day,debit,credit,cents) values($1,$2,$3,$4,$5,$6,$7) returning id",
      [res.locals.space, t.title, t.project, t.day, t.debit, t.credit, t.cents],
    );
    res.status(201).json(row);
  });
  for (const method of ["post", "put"] as const) {
    const create = method === "post";
    const suffix = create ? "" : "/:id";
    r[method]("/notes" + suffix, async (req, res) => {
      const n = note
        .refine((v) => v.body !== undefined || !!v.blocks)
        .parse(req.body);
      const body = z
        .string()
        .max(30000)
        .parse(n.blocks ? markdown(n.blocks) : n.body);
      const id = create ? crypto.randomUUID() : z.uuid().parse(req.params.id);
      const write = create
        ? "insert into notes(space,id,title,body,notebook,pinned,project,blocks) values($1,$2,$3,$4,$5,$6,$7,$9::jsonb)"
        : "update notes set title=$3,body=$4,notebook=$5,pinned=$6,project=$7,blocks=$9::jsonb,updated=now() where space=$1 and id=$2";
      // Replace only changed edges in the same statement as the note.
      const [row] = await query(
        `with saved as (${write} returning space,id),
removed as (delete from note_links using saved s where note_links.space=s.space and source=s.id and not(target=any($8::uuid[]))),
added as (insert into note_links select space,id,unnest($8::uuid[]) from saved on conflict do nothing)
select id from saved`,
        [
          res.locals.space,
          id,
          n.title,
          body,
          n.notebook,
          n.pinned,
          n.project,
          [...new Set(n.links.filter((x) => x !== id))],
          n.blocks ? JSON.stringify(n.blocks) : null,
        ],
      );
      if (!row) {
        res.sendStatus(404);
        return;
      }
      res.status(create ? 201 : 200).json(row);
    });
    r[method]("/events" + suffix, async (req, res) => {
      const e = event.parse(req.body);
      const id = create ? crypto.randomUUID() : z.uuid().parse(req.params.id);
      const [row] = await query(
        create
          ? "insert into events(space,id,title,project,day,starts,ends) values($1,$2,$3,$4,$5,$6,$7) returning id"
          : "update events set title=$3,project=$4,day=$5,starts=$6,ends=$7 where space=$1 and id=$2 returning id",
        [res.locals.space, id, e.title, e.project, e.day, e.starts, e.ends],
      );
      if (!row) {
        res.sendStatus(404);
        return;
      }
      res.status(create ? 201 : 200).json(row);
    });
  }
  return r;
}
