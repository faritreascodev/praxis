import type { Course } from "./model";
import { fold } from "./network";
import { courseKinds } from "./labels";
export const targets = {
  title: "Título",
  author: "Autor o instructor",
  platform: "Plataforma",
  url: "Enlace",
  progress: "Avance",
  kind: "Tipo",
  detail: "Notas",
};
export type Target = keyof typeof targets;
export type Mapping = Partial<Record<Target, number>>;
const hints: Record<Target, RegExp> = {
  title: /titul|title|curso|course|nombre|name/,
  author: /autor|author|instructor|profesor/,
  platform: /plataform|platform|proveedor/,
  url: /url|enlace|link/,
  progress: /progres|avance|complet/,
  kind: /tipo|kind|type/,
  detail: /nota|detalle|descrip|note/,
};
export function guess(header: string[]): Mapping {
  const map: Mapping = {};
  for (const key of Object.keys(targets) as Target[]) {
    const i = header.findIndex(
      (h, n) => hints[key].test(fold(h)) && !Object.values(map).includes(n),
    );
    if (i >= 0) map[key] = i;
  }
  return map;
}
export type Parsed = {
  line: number;
  title: string;
  problem?: string;
  duplicate?: boolean;
  course?: Record<string, unknown>;
};
const key = (title: string, author: string) =>
  fold(title).replace(/\s+/g, " ").trim() + "|" + fold(author).trim();
export function readCourses(
  rows: string[][],
  map: Mapping,
  existing: Course[],
): Parsed[] {
  const seen = new Set(existing.map((c) => key(c.title, c.author)));
  return rows.map((cells, i) => {
    const get = (t: Target) =>
      map[t] === undefined ? "" : (cells[map[t]!] ?? "").trim();
    const title = get("title"),
      author = get("author").slice(0, 160),
      url = get("url"),
      raw = get("progress").replace("%", "").replace(",", ".").trim();
    const out: Parsed = { line: i + 2, title };
    if (!title) return { ...out, problem: "Falta el título" };
    if (title.length > 240)
      return { ...out, problem: "El título supera 240 caracteres" };
    if (url && !/^https?:\/\/[^\s]+$/i.test(url))
      return { ...out, problem: "El enlace no es una dirección web" };
    const progress = raw === "" ? null : Math.round(Number(raw));
    if (
      progress !== null &&
      !(Number.isFinite(progress) && progress >= 0 && progress <= 100)
    )
      return { ...out, problem: "El avance debe estar entre 0 y 100" };
    const id = key(title, author);
    if (seen.has(id)) return { ...out, duplicate: true };
    seen.add(id);
    const kind =
      Object.entries(courseKinds).find(
        ([code, name]) =>
          fold(name) === fold(get("kind")) || code === get("kind"),
      )?.[0] ?? "course";
    return {
      ...out,
      course: {
        id: crypto.randomUUID(),
        title,
        author,
        url,
        kind,
        progress,
        platform: get("platform").slice(0, 80),
        detail: get("detail").slice(0, 10000),
        state: progress === 100 ? "done" : progress ? "doing" : "pending",
      },
    };
  });
}
