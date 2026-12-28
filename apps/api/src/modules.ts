import { write } from "./writes.ts";
import { Router } from "express";
import { z } from "zod";
import type { DB } from "./db.ts";
const base = {
  title: z.string().trim().min(1).max(240),
  project: z.uuid().nullable(),
};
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
    `select id,title,body,blocks,notebook,project,pinned,updated,revision,
array(select target from note_links l where l.space=n.space and source=n.id) links
from notes n where space=$1 order by pinned desc,updated desc`,
    [space],
  );
  const events = await query(
    "select id,title,revision,day::text,project,to_char(starts,'HH24:MI') starts,to_char(ends,'HH24:MI') ends from events where space=$1 order by day,starts",
    [space],
  );
  const journal = await query(
    "select id,title,day::text,project,debit,credit,cents from journal where space=$1 order by day desc,created desc",
    [space],
  );
  return { notes, events, journal };
}
export function modules(db: DB) {
  const r = Router();
  r.post("/journal", async (req, res) => {
    const t = entry.parse(req.body);
    await write(db, req, res, "journal", t);
  });
  for (const method of ["post", "put"] as const) {
    const create = method === "post";
    const suffix = create ? "" : "/:id";
    r[method]("/events" + suffix, async (req, res) => {
      const e = event.parse(req.body);
      await write(db, req, res, "events", e);
    });
  }
  return r;
}
