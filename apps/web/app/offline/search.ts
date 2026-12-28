import type { Data } from "../model";
import { fold, network } from "../network";
export function offlineSearch(data: Data, params: Record<string, string>) {
  const offset = Number(params.offset || 0);
  const terms = fold(params.q || "")
    .split(/\s+or\s+/)
    .map((group) => group.match(/-?"[^"]+"|\S+/g) || []);
  const index = network(data);
  const records = new Map(
    [...data.notes, ...data.tasks, ...data.journal, ...data.events].map((t) => [
      t.id,
      t,
    ]),
  );
  const items = [];
  for (const p of index.points.values()) {
    if (params.kind && params.kind !== p.kind) continue;
    const row = records.get(p.id);
    if (params.project && (row?.project || p.id) !== params.project) continue;
    const note = row && "notebook" in row ? row : undefined;
    if (
      (params.notebook && note?.notebook !== params.notebook) ||
      (params.pinned && !note?.pinned)
    )
      continue;
    if (
      params.state &&
      (!row || !("state" in row) || row.state !== params.state)
    )
      continue;
    const day =
      note?.updated.slice(0, 10) || (row && "day" in row ? row.day : null);
    if (
      (params.from && (!day || day < params.from)) ||
      (params.to && (!day || day > params.to))
    )
      continue;
    const text = fold([p.title, p.detail, note?.body].join(" "));
    if (
      !terms.some((group) =>
        group.every((t) => {
          const match = text.includes(t.replace(/^-|"/g, ""));
          return t.startsWith("-") ? !match : match;
        }),
      )
    )
      continue;
    items.push({ id: p.id, day, excerpt: p.detail });
    if (items.length > offset + 25) break;
  }
  return {
    items: items.slice(offset, offset + 25),
    more: items.length > offset + 25,
  };
}
