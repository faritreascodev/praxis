import { Router, type Request } from "express";
import { z } from "zod";
import type { DB } from "./db.ts";
const edge = z.strictObject({
  source: z.uuid().toLowerCase(),
  target: z.uuid().toLowerCase(),
});
const distinct = ({ source, target }: z.infer<typeof edge>) =>
  source !== target;
function previous(req: Request) {
  const raw = req.get("X-Praxis-Link");
  if (!raw) return undefined;
  try {
    return z
      .string()
      .max(64)
      .nullable()
      .parse(JSON.parse(decodeURIComponent(raw)));
  } catch {
    throw Object.assign(new Error("link"), { status: 400 });
  }
}
export function connections({ query }: DB) {
  const router = Router();
  router.put("/connections", async (req, res) => {
    const { source, target, label } = edge
      .extend({ label: z.string().trim().min(1).max(64) })
      .refine(distinct)
      .parse(req.body);
    const expected = previous(req);
    const args = [res.locals.space, ...[source, target].sort(), label];
    const rows =
      typeof expected === "string"
        ? await query(
            "update connections set label=$4 where space=$1 and source=$2 and target=$3 and label in ($4,$5) returning source",
            [...args, expected],
          )
        : await query(
            `insert into connections(space,source,target,label) values($1,$2,$3,$4)
on conflict(space,source,target) do update set label=excluded.label where $5::boolean or connections.label=excluded.label returning source`,
            [...args, expected === undefined],
          );
    res.sendStatus(rows.length ? 204 : 409);
  });
  router.delete("/connections/:source/:target", async (req, res) => {
    const { source, target } = edge.refine(distinct).parse(req.params);
    const expected = previous(req);
    const args = [res.locals.space, ...[source, target].sort()];
    const deleted = await query(
      "delete from connections where space=$1 and source=$2 and target=$3 and ($4::boolean or label=$5) returning source",
      [...args, expected === undefined, expected ?? null],
    );
    if (deleted.length || expected === undefined) {
      res.sendStatus(deleted.length ? 204 : 404);
      return;
    }
    const exists = await query(
      "select source from connections where space=$1 and source=$2 and target=$3",
      args,
    );
    res.sendStatus(exists.length ? 409 : 204);
  });
  return router;
}
