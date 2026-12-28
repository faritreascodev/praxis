import { z } from "zod";
import type { DB } from "./db.ts";
import type { Request, Response } from "express";

// SQL identifiers are server constants, never supplied by the caller.
type Entity = "projects" | "tasks" | "events" | "journal";
const columns: Record<Entity, string[]> = {
  projects: ["name"],
  tasks: ["title", "day", "state", "project", "note", "priority"],
  events: ["title", "project", "day", "starts", "ends"],
  journal: ["title", "project", "day", "debit", "credit", "cents"],
};
export async function write(
  db: DB,
  req: Request,
  res: Response,
  entity: Entity,
  values: Record<string, unknown>,
) {
  const create = req.method === "POST";
  const space = res.locals.space;
  const id = z
    .uuid()
    .parse(
      create ? req.get("X-Praxis-Id") || crypto.randomUUID() : req.params.id,
    );
  const op = z.uuid().parse(req.get("X-Praxis-Op") || crypto.randomUUID());
  const fields = columns[entity];
  const args = [space, id, op, ...fields.map((f) => values[f])];
  const slots = fields.map((_, i) => "$" + (i + 4));
  if (create) {
    const [row] = await db.query(
      `insert into ${entity}(space,id,created_by_op,${fields.join(",")})
 values($1,$2,$3,${slots.join(",")}) on conflict do nothing returning id`,
      args,
    );
    const prior =
      row ||
      (
        await db.query(
          `select id from ${entity} where space=$1 and id=$2 and created_by_op=$3`,
          [space, id, op],
        )
      )[0];
    if (!prior) {
      res.sendStatus(409);
      return;
    }
    res.status(201).json(prior);
    return;
  }
  const expected = z.coerce
    .number()
    .int()
    .positive()
    .optional()
    .parse(req.get("X-Praxis-Revision"));
  const rev = "$" + (args.length + 1);
  const [row] = await db.query(
    `update ${entity} set ${fields.map((f, i) => f + "=" + slots[i]).join(",")},
revision=revision+1,last_op=$3 where space=$1 and id=$2 and last_op is distinct from $3
and (${rev}::int is null or revision=${rev}) returning id,revision`,
    [...args, expected ?? null],
  );
  if (row) {
    res.json(row);
    return;
  }
  const [prior] = await db.query(
    `select id,revision,last_op=$3 as replay from ${entity} where space=$1 and id=$2`,
    [space, id, op],
  );
  if (prior?.replay) res.json({ id, revision: prior.revision });
  else res.sendStatus(prior ? 409 : 404);
}
