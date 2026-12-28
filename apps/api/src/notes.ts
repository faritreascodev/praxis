import { Router, type Response } from "express";
import { z } from "zod";
import { blocks, markdown } from "./blocks.ts";
import type { DB } from "./db.ts";
const version = z.int().positive();
const revision = z.coerce.number().int().positive().max(2147483647);
export const fields = z.strictObject({
  title: z.string().trim().min(1).max(240),
  project: z.uuid().nullable(),
  body: z.string().max(30000).optional(),
  blocks: blocks.nullish(),
  notebook: z.string().trim().min(1).max(60),
  pinned: z.boolean(),
  links: z.array(z.uuid()).max(100),
});
const requestId = z.uuid().optional();
const draft = fields.extend({ requestId });
const edit = draft.extend({ revision: version });
type Input = z.infer<typeof draft> & { revision?: number };

async function persist(
  { query }: DB,
  res: Response,
  n: Input,
  id = crypto.randomUUID() as string,
  restored?: number,
) {
  const space = res.locals.space;
  const body = z
    .string()
    .max(30000)
    .parse(n.blocks ? markdown(n.blocks) : n.body);
  const links = [
    ...new Set(
      n.links.map((x) => x.toLowerCase()).filter((x) => x !== id.toLowerCase()),
    ),
  ].sort();
  const create = n.revision === undefined;
  const request = n.requestId || crypto.randomUUID();
  const write = create
    ? "insert into notes(space,id,title,body,notebook,pinned,project,blocks) values($1,$2,$3,$4,$5,$6,$7,$9::jsonb)"
    : "update notes set title=$3,body=$4,notebook=$5,pinned=$6,project=$7,blocks=$9::jsonb,updated=now(),revision=revision+1 where space=$1 and id=$2 and revision=$12";
  const args = [
    space,
    id,
    n.title,
    body,
    n.notebook,
    n.pinned,
    n.project,
    links,
    n.blocks ? JSON.stringify(n.blocks) : null,
    request,
    restored ?? null,
  ];
  if (!create) args.push(n.revision!);
  // A failed link, snapshot or revision check must leave the entire document intact.
  const sql = `with saved as (${write} returning *),
removed as (delete from note_links using saved s where note_links.space=s.space and source=s.id and not(target=any($8::uuid[]))),
added as (insert into note_links select space,id,unnest($8::uuid[]) from saved on conflict do nothing)
insert into note_versions(space,note,revision,saved,title,snapshot,request_id,restored)
select space,id,revision,updated,title,(to_jsonb(s)-'space')||jsonb_build_object('links',$8::uuid[]),$10,$11 from saved s returning snapshot`;
  try {
    const [row] = await query(sql, args);
    if (row) {
      res.status(create ? 201 : 200).json(row.snapshot);
      return;
    }
  } catch (e) {
    if ((e as { code?: string }).code !== "23505") throw e;
  }
  // Retry after an ambiguous network failure. Never apply a mutation twice.
  const [prior] = await query(
    "select snapshot from note_versions where space=$1 and request_id=$2 and ($3::uuid is null or note=$3)",
    [space, request, create ? null : id],
  );
  if (prior) {
    res.status(create ? 201 : 200).json(prior.snapshot);
    return;
  }
  const [existing] = await query(
    "select revision from notes where space=$1 and id=$2",
    [space, id],
  );
  res.sendStatus(existing ? 409 : 404);
}

export function notes(db: DB) {
  const r = Router();
  const { query } = db;
  r.post("/notes", async (req, res) =>
    persist(
      db,
      res,
      draft.parse(req.body),
      z.uuid().optional().parse(req.get("X-Praxis-Id")),
    ),
  );
  r.put("/notes/:id", async (req, res) =>
    persist(db, res, edit.parse(req.body), z.uuid().parse(req.params.id)),
  );
  r.get("/notes/:id/versions", async (req, res) => {
    const id = z.uuid().parse(req.params.id);
    const before = revision.optional().parse(req.query.before);
    const rows = await query(
      "select revision,saved,title,restored from note_versions where space=$1 and note=$2 and ($3::int is null or revision<$3) order by revision desc limit 21",
      [res.locals.space, id, before ?? null],
    );
    if (!before && !rows.length) {
      res.sendStatus(404);
      return;
    }
    res.json({ items: rows.slice(0, 20), more: rows.length > 20 });
  });
  const path = "/notes/:id/versions/:number";
  async function snapshot(space: string, id: unknown, num: unknown) {
    const [v] = await query(
      "select snapshot from note_versions where space=$1 and note=$2 and revision=$3",
      [space, z.uuid().parse(id), revision.parse(num)],
    );
    return v?.snapshot;
  }
  r.get(path, async (req, res) => {
    const data = await snapshot(
      res.locals.space,
      z.uuid().parse(req.params.id),
      req.params.number,
    );
    if (!data) {
      res.sendStatus(404);
      return;
    }
    res.json(data);
  });
  r.post(path + "/restore", async (req, res) => {
    const target = z
      .strictObject({ revision: version, requestId })
      .parse(req.body);
    const data = await snapshot(
      res.locals.space,
      z.uuid().parse(req.params.id),
      req.params.number,
    );
    if (!data) {
      res.sendStatus(404);
      return;
    }
    await persist(
      db,
      res,
      { ...fields.strip().parse(data), ...target },
      z.uuid().parse(req.params.id),
      Number(req.params.number),
    );
  });
  return r;
}
