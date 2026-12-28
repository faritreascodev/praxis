import type { Data, Note } from "../model";
import type { Position } from "../positions";
import {
  apply,
  find,
  headers,
  operation,
  paid,
  rebuild,
  refused,
  relation,
  resolveConflict,
  type Change,
  type Conflict,
  type Choice,
  type Local,
  type Payload,
} from "./operations";
import { exclusive, vault } from "./storage";

type Status = {
  enabled: boolean;
  pending: number;
  offline: boolean;
  syncing: boolean;
  conflict?: Conflict;
  error?: string;
  confirmed?: number;
};
const initial: Status = {
  enabled: false,
  pending: 0,
  offline: false,
  syncing: false,
};
let status = initial;
const listeners = new Set<() => void>();
export const snapshot = () => status;
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function publish(changes: Partial<Status>) {
  status = { ...status, ...changes };
  for (const fn of listeners) fn();
}
let live: Data | undefined;
let refresh: ((value: Data | null) => void) | undefined;
const api = "/api/v1/";
// Identifies this window, so that it does not react to its own changes.
const client = crypto.randomUUID();
const timeout = () => AbortSignal.timeout(10000);
const expired = (d: Data) => Date.parse(d.expires) <= Date.now();
const unauthorised = () => new Response(null, { status: 401 });
const scoped = (owner: string) => ({
  "X-Praxis-Owner": owner,
  "X-Praxis-Client": client,
});
function display(local: Local, offline: boolean) {
  if (!offline) {
    delay = 4000;
    clearTimeout(timer);
    timer = undefined;
  }
  live = local.data;
  publish({
    enabled: true,
    offline,
    pending: local.queue.length,
    conflict: local.blocked,
    confirmed: local.confirmed,
    error: undefined,
  });
}
async function lock() {
  live = undefined;
  unwatch();
  await vault.lock().catch(() => {});
  publish(initialState());
}
function initialState() {
  return {
    ...initial,
    error: undefined,
    conflict: undefined,
    confirmed: undefined,
  };
}
async function active() {
  const id = await vault.active().catch(() => undefined);
  if (!id || (live && live.owner !== id)) return;
  return vault.load(id);
}
// With a known copy the server only answers when there is something new.
async function space(owner?: string, known?: Data) {
  if (!owner && !navigator.onLine) throw TypeError("offline");
  const result = await fetch(api + "workspace", {
    headers: {
      ...(owner ? scoped(owner) : {}),
      ...(known?.version ? { "If-None-Match": `"${known.version}"` } : {}),
    },
    signal: timeout(),
  });
  if (result.status === 401) return null;
  if (known && result.status === 304) {
    known.expires = result.headers.get("X-Praxis-Expires") ?? known.expires;
    return known;
  }
  if (!result.ok) throw TypeError("unavailable");
  return (await result.json()) as Data;
}
export async function workspace() {
  return exclusive(async () => {
    let server: Data | null;
    try {
      if (!navigator.onLine) throw TypeError("offline");
      server = await space(
        live?.owner,
        status.pending || status.conflict ? undefined : live,
      );
    } catch {
      const local = await active();
      if (!local || expired(local.data)) {
        publish({ offline: true });
        throw Error(
          local
            ? "Acceso sin conexión caducado. Vuelve a conectarte para iniciar sesión."
            : "No hay una copia disponible. Conéctate para abrir tu espacio.",
        );
      }
      display(local, true);
      schedule();
      return local.data;
    }
    if (!server) {
      await lock();
      throw Error("Acceso denegado. Inicia sesión.");
    }
    const same = server === live;
    live = server;
    watch();
    const local = await vault.load(server.owner).catch(() => undefined);
    if (!local) {
      if (await vault.active().catch(() => false)) await vault.lock();
      publish(initialState());
      return server;
    }
    // Another tab may have queued changes over the same picture.
    if (!same || local.queue.length || local.data.version !== server.version)
      rebuild(local, same ? ((await space(server.owner)) ?? server) : server);
    if (!local.queue.length) local.confirmed = Date.now();
    await vault.write(local);
    display(local, false);
    if (local.queue.length && !local.blocked) schedule();
    return local.data;
  });
}
export async function enable() {
  await exclusive(async () => {
    if (!live || !navigator.locks)
      throw Error(
        "El navegador no admite el almacenamiento coordinado entre pestañas.",
      );
    const data = await space(live.owner);
    if (!data) throw Error("Inicia sesión de nuevo.");
    const existing = await vault.load(data.owner);
    if (existing) {
      display(existing, false);
      return;
    }
    const result = await fetch(api + "graph/positions", {
      headers: scoped(data.owner),
      signal: timeout(),
    });
    if (!result.ok) throw Error("No se pudo preparar el grafo.");
    const local = {
      data,
      queue: [],
      positions: (await result.json()) as Position[],
      confirmed: Date.now(),
    };
    await vault.write(local);
    display(local, false);
    refresh?.(data);
  });
}
export async function disable() {
  await exclusive(async () => {
    if (!live) return;
    const local = await active();
    if (local?.queue.length)
      throw Error("Sincroniza los cambios antes de eliminar la copia.");
    await vault.remove(live.owner);
    publish(initialState());
  });
}
export async function logout() {
  return exclusive(async () => {
    if (!live || !navigator.onLine)
      throw Error("Conéctate para cerrar la sesión.");
    if ((await active())?.queue.length)
      throw Error("Sincroniza tus cambios antes de cerrar sesión.");
    const result = await fetch(api + "logout", {
      method: "POST",
      headers: scoped(live.owner),
    });
    if (!result.ok && result.status !== 401)
      throw Error("No se pudo cerrar la sesión.");
    if (status.enabled) await vault.remove(live.owner);
    await lock();
    channel?.postMessage("logout");
  });
}
async function send(
  d: Data,
  c: Change,
  signal?: AbortSignal,
  keepalive = false,
) {
  return fetch(api + c.path, {
    method: c.method,
    headers: { ...headers(d.owner, c), "X-Praxis-Client": client },
    body: c.method === "DELETE" ? undefined : JSON.stringify(c.body),
    signal: signal || timeout(),
    keepalive,
  });
}
export async function mutate(
  path: string,
  method: string,
  body: Payload,
  expected?: number,
  signal?: AbortSignal,
  keepalive = false,
): Promise<Response> {
  const session = live;
  if (!session) return unauthorised();
  const c = operation(session, path, method, body, expected);
  if (!status.enabled) return send(session, c, signal, keepalive);
  return exclusive(async () => {
    const local = await active();
    if (!local || expired(local.data) || local.data.owner !== session.owner)
      return unauthorised();
    const d = local.data;
    if (navigator.onLine && !status.offline && !local.queue.length) {
      let result: Response | undefined;
      try {
        result = await send(d, c, signal, keepalive);
      } catch {
        /* enqueue the same operation on transport failure */
      }
      if (result && result.status !== 429 && result.status < 500) {
        if (!result.ok) return result;
        if (path.startsWith("notes")) {
          const note: Note = await result.clone().json();
          d.notes = [note, ...d.notes.filter((n) => n.id !== note.id)];
        } else apply(local, c);
        local.confirmed = Date.now();
        await vault.write(local);
        display(local, false);
        return result;
      }
    }
    if (
      c.expected !== undefined &&
      find(d, path, c.id)?.revision !== c.expected
    )
      return new Response(null, { status: 409 });
    if (
      c.path === "projects" &&
      d.projects.some((p) => p.name === String(body.name).trim())
    )
      return new Response(null, { status: 409 });
    if (refused(d, c)) return new Response(null, { status: 409 });
    const result = apply(local, c);
    local.queue.push(c);
    await vault.write(local);
    display(
      local,
      !navigator.onLine || status.offline || local.queue.length === 1,
    );
    channel?.postMessage("queued");
    schedule();
    return Response.json(result, {
      status: 202,
      headers: { "X-Praxis-Local": "1" },
    });
  });
}
export async function positions() {
  if (
    status.enabled &&
    (status.offline || status.pending || !navigator.onLine)
  ) {
    const local = await active();
    if (local && !expired(local.data)) return Response.json(local.positions);
  }
  const session = live;
  const response = await fetch(api + "graph/positions", {
    signal: timeout(),
    headers: session ? scoped(session.owner) : {},
  });
  if (session && status.enabled && response.ok) {
    const rows = (await response.clone().json()) as Position[];
    await exclusive(async () => {
      const local = await active();
      if (local?.data.owner === session.owner && !local.queue.length) {
        local.positions = rows;
        await vault.write(local);
      }
    });
  }
  return response;
}
// Operations that cannot wait in the queue, such as restoring or importing.
export async function direct(path: string, method = "GET", body?: unknown) {
  const session = live;
  if (!session) throw Error("Inicia sesión de nuevo.");
  if (!navigator.onLine || status.offline)
    throw Error("Esta operación necesita conexión.");
  if (method !== "GET" && status.pending)
    throw Error("Sincroniza los cambios pendientes antes de continuar.");
  const result = await fetch(api + path, {
    method,
    headers: {
      ...scoped(session.owner),
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  if (!result.ok) throw new RequestError(result.status);
  return result.status === 204 ? undefined : result.json();
}
export class RequestError extends Error {
  constructor(readonly code: number) {
    super("No se pudo completar la operación.");
  }
}
let running = false;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let delay = 4000;
function schedule() {
  if (timer !== undefined) return;
  timer = setTimeout(() => {
    timer = undefined;
    void sync();
  }, delay);
  delay = Math.min(60000, delay * 2);
}
export async function sync(choice?: Choice, name?: string) {
  if (!live || !status.enabled) return;
  if (running) {
    again = true;
    return;
  }
  clearTimeout(timer);
  timer = undefined;
  running = true;
  publish({ syncing: true, error: undefined });
  try {
    await exclusive(async () => {
      const local = await active();
      if (!local) return;
      const owner = local.data.owner;
      const idle = !choice && !local.queue.length && !local.blocked;
      const remote = await space(owner, idle ? local.data : undefined);
      if (!remote) {
        await lock();
        refresh?.(null);
        return;
      }
      if (idle) {
        if (remote !== local.data) rebuild(local, remote);
        local.confirmed = Date.now();
        await vault.write(local);
        display(local, false);
        refresh?.(local.data);
        watch();
        return;
      }
      if (choice && status.conflict?.change.key === local.blocked?.change.key) {
        resolveConflict(local, choice, name);
        rebuild(local, remote);
        await vault.write(local);
      }
      while (local.queue.length && !local.blocked) {
        const change = local.queue[0];
        const result = await send(local.data, change);
        if (result.status === 401) {
          await lock();
          refresh?.(null);
          return;
        }
        if (result.status === 429 || result.status >= 500)
          throw TypeError("unavailable");
        if (!result.ok) {
          const latest = await space(owner);
          if (!latest) {
            await lock();
            refresh?.(null);
            return;
          }
          if (paid(latest, change)) {
            local.queue.shift();
            await vault.write(local);
            continue;
          }
          const other = change.path.startsWith("connections")
            ? relation(latest, change)
            : find(latest, change.path, change.id);
          local.blocked = { change, remote: other, code: result.status };
          break;
        }
        local.queue.shift();
        await vault.write(local);
      }
      const final = await space(owner);
      if (!final) {
        await lock();
        refresh?.(null);
        return;
      }
      rebuild(local, final);
      if (!local.queue.length) local.confirmed = Date.now();
      await vault.write(local);
      display(local, false);
      refresh?.(local.data);
      channel?.postMessage("updated");
      watch();
    });
  } catch (e) {
    const offline = e instanceof TypeError || e instanceof DOMException;
    publish({
      offline,
      error: offline
        ? "No se pudo conectar. Reintentaremos automáticamente."
        : (e as Error).message,
    });
    if (offline) schedule();
  } finally {
    running = false;
    publish({ syncing: false });
    if (again) {
      again = false;
      void sync();
    }
  }
}
// Brings what other devices changed. Nothing travels when this copy is current.
async function pull() {
  if (!live || !navigator.onLine) return;
  if (status.enabled) return sync();
  const before = live;
  try {
    const data = await workspace();
    if (data !== before) refresh?.(data);
  } catch (e) {
    if ((e as Error).message.startsWith("Acceso denegado")) refresh?.(null);
  }
}
let stream: EventSource | undefined;
let soon: ReturnType<typeof setTimeout> | undefined;
let retry: ReturnType<typeof setTimeout> | undefined;
// Only the visible window listens. A hidden one catches up when it is opened again.
function watch() {
  if (stream || !refresh || !live || document.hidden || !navigator.onLine)
    return;
  clearTimeout(retry);
  stream = new EventSource(api + "changes?client=" + client);
  stream.onmessage = (e) => {
    const { version, by } = JSON.parse(e.data) as {
      version: number;
      by?: string;
    };
    if (by === client || version === live?.version) return;
    clearTimeout(soon);
    soon = setTimeout(() => void pull(), 200);
  };
  stream.onerror = () => {
    if (stream?.readyState !== EventSource.CLOSED) return;
    unwatch();
    // Asking for the space tells apart a closed session from a server that is away.
    retry = setTimeout(() => void pull().then(watch), 15000);
  };
}
function unwatch() {
  stream?.close();
  stream = undefined;
  clearTimeout(soon);
  clearTimeout(retry);
}
let channel: BroadcastChannel | undefined;
export function listen(update: (data: Data | null) => void) {
  refresh = update;
  const disconnected = () => {
    unwatch();
    publish({ offline: true });
  };
  const visible = () => {
    if (document.hidden) unwatch();
    else void pull().then(watch);
  };
  const connected = () => {
    if (status.enabled) void sync();
    else {
      publish({ offline: false });
      void pull();
    }
  };
  if (!navigator.onLine) disconnected();
  window.addEventListener("offline", disconnected);
  window.addEventListener("online", connected);
  document.addEventListener("visibilitychange", visible);
  if ("BroadcastChannel" in window) {
    channel = new BroadcastChannel("praxis-sync");
    channel.onmessage = async (e) => {
      if (e.data === "logout") {
        location.reload();
        return;
      }
      if (!status.enabled) return;
      const local = await active();
      if (!local || expired(local.data)) return;
      display(local, !navigator.onLine);
      refresh?.(local.data);
      if (e.data === "queued" && navigator.onLine) schedule();
    };
  }
  return () => {
    window.removeEventListener("offline", disconnected);
    window.removeEventListener("online", connected);
    document.removeEventListener("visibilitychange", visible);
    unwatch();
    channel?.close();
    channel = undefined;
    refresh = undefined;
  };
}

export async function cacheRestoredNote(owner: string, note: Note) {
  if (!status.enabled) return;
  await exclusive(async () => {
    const local = await active();
    if (
      !local ||
      local.data.owner !== owner ||
      local.queue.some((c) => c.id === note.id)
    )
      return;
    const index = local.data.notes.findIndex((n) => n.id === note.id);
    if (index < 0 || local.data.notes[index].revision >= note.revision) return;
    local.data.notes[index] = note;
    await vault.write(local);
    display(local, false);
    channel?.postMessage("updated");
  });
}
