import { Router } from "express";
import { z } from "zod";
import type { DB } from "./db.ts";
const coordinate = z.number().min(-1e7).max(1e7);
const batch = z
  .array(
    z.strictObject({
      id: z.uuid().toLowerCase(),
      x: coordinate,
      y: coordinate,
    }),
  )
  .min(1)
  .max(400)
  .refine((rows) => new Set(rows.map((p) => p.id)).size === rows.length);
export function layout({ query }: DB) {
  const r = Router();
  r.get("/graph/positions", async (_, res) => {
    const rows = await query(
      "select resource as id,x,y from graph_positions where space=$1",
      [res.locals.space],
    );
    res.json(rows);
  });
  r.put("/graph/positions", async (req, res) => {
    const positions = batch.parse(req.body);
    await query(
      `insert into graph_positions(space,resource,x,y)
select $1,id,x,y from jsonb_to_recordset($2::jsonb) as p(id uuid,x double precision,y double precision)
order by id
on conflict(space,resource) do update set x=excluded.x,y=excluded.y
where (graph_positions.x,graph_positions.y) is distinct from (excluded.x,excluded.y)`,
      [res.locals.space, JSON.stringify(positions)],
    );
    res.sendStatus(204);
  });
  return r;
}
