import { Router } from "express";
import { z } from "zod";
import type { DB } from "./db.ts";

const edge = z.strictObject({
  source: z.uuid().toLowerCase(),
  target: z.uuid().toLowerCase(),
});
const distinct = ({ source, target }: z.infer<typeof edge>) =>
  source !== target;

export function connections({ query }: DB) {
  const router = Router();
  router.put("/connections", async (req, res) => {
    const { source, target, label } = edge
      .extend({ label: z.string().trim().min(1).max(64) })
      .refine(distinct)
      .parse(req.body);
    await query(
      `insert into connections(space,source,target,label) values($1,$2,$3,$4)
on conflict(space,source,target) do update set label=excluded.label`,
      [res.locals.space, ...[source, target].sort(), label],
    );
    res.sendStatus(204);
  });
  router.delete("/connections/:source/:target", async (req, res) => {
    const { source, target } = edge.refine(distinct).parse(req.params);
    const deleted = await query(
      "delete from connections where space=$1 and source=$2 and target=$3 returning source",
      [res.locals.space, ...[source, target].sort()],
    );
    res.sendStatus(deleted.length ? 204 : 404);
  });
  return router;
}
