export const states = {
  inbox: "Bandeja",
  todo: "Por hacer",
  doing: "En curso",
  done: "Hecho",
};
export type State = keyof typeof states;
export type Task = {
  id?: string;
  note?: string | null;
  priority?: number;
  title: string;
  state: State;
  day: string | null;
  project: string | null;
};
type RecordBase = { id: string; title: string; project: string | null };
export type Note = RecordBase & {
  revision: number;
  body: string;
  blocks?: import("./blocks").ContentBlock[] | null;
  notebook: string;
  pinned: boolean;
  links: string[];
  updated: string;
};
export type Block = RecordBase & { day: string; starts: string; ends: string };
export type Entry = RecordBase & {
  day: string;
  debit: string;
  credit: string;
  cents: number;
};
export type Data = {
  connections: import("./network").Relation[];
  notes: Note[];
  events: Block[];
  journal: Entry[];
  tasks: Task[];
  projects: { id: string; name: string }[];
};
export function today() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export async function api(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  const response = await fetch("/api/v1/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok)
    throw Error(
      response.status === 401
        ? "Acceso denegado. Revisa tus datos o inicia sesión de nuevo."
        : response.status === 409
          ? "Ya existe ese proyecto."
          : "No se pudo realizar la operación. Revisa los datos y la conexión.",
    );
  if (response.status !== 204) return response.json();
}
