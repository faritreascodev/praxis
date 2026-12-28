import { Router } from "express";
import { z } from "zod";
import { entities } from "./entities.ts";
import type { DB } from "./db.ts";

const removable = ["notes", ...entities.filter((e) => e !== "journal")];
export function trash({ query }: DB) {
  const r = Router();
  for (const kind of removable)
    r.delete("/" + kind + "/:id", async (req, res) => {
      const expected = z.coerce
        .number()
        .int()
        .positive()
        .optional()
        .parse(req.get("X-Praxis-Revision"));
      const [{ outcome }] = await query<{ outcome: string }>(
        "select discard_resource($1,$2,$3,$4) as outcome",
        [
          res.locals.space,
          kind,
          z.uuid().parse(req.params.id),
          expected ?? null,
        ],
      );
      // A replayed removal is already satisfied. Without a revision the caller learns it was absent.
      if (outcome === "missing") res.sendStatus(expected ? 204 : 404);
      else res.sendStatus(outcome === "conflict" ? 409 : 204);
    });
  r.get("/trash", async (_, res) => {
    res.json(
      await query(
        "select id,kind,title,deleted from trash where space=$1 order by deleted desc limit 500",
        [res.locals.space],
      ),
    );
  });
  r.post("/trash/:id/restore", async (req, res) => {
    const [{ outcome }] = await query<{ outcome: string }>(
      "select restore_resource($1,$2) as outcome",
      [res.locals.space, z.uuid().parse(req.params.id)],
    );
    if (outcome === "missing") res.sendStatus(404);
    else if (outcome === "orphan") res.sendStatus(409);
    else res.json({ kind: outcome });
  });
  r.delete("/trash/:id", async (req, res) => {
    const rows = await query(
      "delete from trash where space=$1 and id=$2 returning id",
      [res.locals.space, z.uuid().parse(req.params.id)],
    );
    res.sendStatus(rows.length ? 204 : 404);
  });
  return r;
}
