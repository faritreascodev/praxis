import type { RequestHandler } from "express";
import { z } from "zod";
import type { DB } from "./db.ts";
const linked = [
  "projects",
  "events",
  "tasks",
  "journal",
  "goals",
  "courses",
  "skills",
] as const;
const filters = z
  .strictObject({
    q: z.string().trim().max(180).default(""),
    kind: z.enum(["notes", ...linked]).optional(),
    project: z.uuid().optional(),
    notebook: z.string().max(60).optional(),
    state: z.enum(["inbox", "todo", "doing", "done"]).optional(),
    pinned: z.literal("true").optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    offset: z.coerce.number().int().min(0).max(1000000).default(0),
  })
  .refine((f) => !f.from || !f.to || f.from <= f.to);
const pageSize = 25;
export function search({ query }: DB): RequestHandler {
  return async (req, res) => {
    const f = filters.parse(req.query);
    const rows = await query(
      `with matches as (
select id,kind,title,day,detail,fold_text(title||' '||detail) as content,
websearch_to_tsquery('simple',fold_text($2)) as terms
from search_documents where space=$1
and ($3::text is null or kind=$3) and ($4::uuid is null or project=$4)
and ($5::date is null or day>=$5) and ($6::date is null or day<=$6)
and ($7::text is null or notebook=$7) and ($8::text is null or state=$8)
and (not $9 or pinned))
select id,kind,day::text,substring(detail from greatest(1,strpos(fold_text(detail),fold_text($2))-35) for 140) excerpt
from matches where $2='' or
(case when left($2,1)='#' then strpos(content,fold_text($2))>0
else to_tsvector('simple',content) @@ terms or strpos(content,fold_text($2))>0 end)
order by (fold_text(title)=fold_text($2)) desc,(strpos(fold_text(title),fold_text($2))>0) desc,
ts_rank(to_tsvector('simple',content),terms) desc, day desc nulls last,title,id
limit $10 offset $11`,
      [
        res.locals.space,
        f.q,
        f.kind ?? null,
        f.project ?? null,
        f.from ?? null,
        f.to ?? null,
        f.notebook ?? null,
        f.state ?? null,
        !!f.pinned,
        pageSize + 1,
        f.offset,
      ],
    );
    res.json({ items: rows.slice(0, pageSize), more: rows.length > pageSize });
  };
}
