import { useEffect, useRef, useState, type RefObject } from "react";
import type { Note } from "./model";
import type { ContentBlock } from "./blocks";

type Job = { path: string; method: string; body: string; generation: number };
type Status =
  "clean" | "pending" | "saving" | "saved" | "invalid" | "conflict" | "error";
const delay = 1200;
const maxWait = 12000;
function sameBlocks(saved: Note, blocks: ContentBlock[]) {
  const previous = saved.blocks || [{ type: "text", text: saved.body }];
  return (
    previous.length === blocks.length &&
    blocks.every((b, i) => {
      const old = previous[i];
      return (
        old.type === b.type &&
        old.text === b.text &&
        !!old.checked === !!b.checked
      );
    })
  );
}
export function useNoteSave(
  enabled: boolean,
  original: Note | undefined,
  dialog: RefObject<HTMLDialogElement | null>,
  finish: (note?: Note, refresh?: boolean) => void,
) {
  const [status, report] = useState<Status>("clean");
  const [message, describe] = useState("");
  const [discard, ask] = useState(false);
  const blocks = useRef<() => ContentBlock[]>(() => []);
  const current = useRef(original);
  const copied = useRef(false);
  const generation = useRef(0),
    ack = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const deadline = useRef(0);
  const saving = useRef(false),
    closing = useRef(false),
    paused = useRef(false);
  const retry = useRef<Job | null>(null),
    conflict = useRef(false);
  const dirty = generation.current !== ack.current;

  function schedule() {
    clearTimeout(timer.current);
    const now = performance.now();
    deadline.current ||= now + maxWait;
    timer.current = setTimeout(
      () => void flush(),
      Math.min(delay, Math.max(0, deadline.current - now)),
    );
  }
  function changed() {
    if (!enabled) return;
    generation.current++;
    if (conflict.current || saving.current) return;
    if (paused.current) {
      paused.current = false;
      ask(false);
    }
    report("pending");
    schedule();
  }
  function job(): Job | undefined | null {
    const form = dialog.current?.querySelector("form");
    if (!form) return;
    const fields = new FormData(form);
    const title = String(fields.get("title") || "").trim();
    const notebook = String(fields.get("notebook") || "").trim();
    if (!title || !notebook) {
      describe(
        !title
          ? "Añade un título para guardar."
          : "Indica un cuaderno para guardar.",
      );
      report("invalid");
      return;
    }
    const n = current.current;
    const content = blocks.current();
    const links = fields.getAll("links").map(String).sort();
    const pinned = fields.has("pinned");
    const project = fields.get("project") || null;
    if (
      n &&
      title === n.title &&
      notebook === n.notebook &&
      pinned === n.pinned &&
      project === n.project &&
      links.join() === [...n.links].sort().join() &&
      sameBlocks(n, content)
    )
      return null;
    return {
      path: n ? "notes/" + n.id : "notes",
      method: n ? "PUT" : "POST",
      generation: generation.current,
      body: JSON.stringify({
        requestId: crypto.randomUUID(),
        revision: n?.revision,
        title,
        notebook,
        blocks: content,
        links,
        pinned,
        project,
      }),
    };
  }
  async function flush(close = false) {
    clearTimeout(timer.current);
    if (paused.current || conflict.current) return;
    if (close) closing.current = true;
    if (saving.current) return;
    if (ack.current === generation.current) {
      if (close) finish(current.current, copied.current);
      return;
    }
    deadline.current = 0;
    const next = retry.current || job();
    if (next === null) {
      ack.current = generation.current;
      report("saved");
      if (closing.current) finish(current.current, copied.current);
      return;
    }
    if (!next) {
      closing.current = false;
      return;
    }
    saving.current = true;
    report("saving");
    try {
      const res = await fetch("/api/v1/" + next.path, {
        method: next.method,
        headers: { "Content-Type": "application/json" },
        body: next.body,
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        closing.current = false;
        if (res.status === 409) {
          conflict.current = true;
          report("conflict");
          return;
        }
        if (res.status >= 500) throw Error();
        retry.current = null;
        describe(
          res.status === 401
            ? "Tu sesión caducó. Inicia sesión en otra pestaña y reintenta."
            : res.status === 404
              ? "Revisa las notas y el proyecto vinculados."
              : "Revisa el contenido. El límite es 30 000 caracteres de Markdown y 100 enlaces.",
        );
        report("error");
        return;
      }
      current.current = (await res.json()) as Note;
      ack.current = next.generation;
      retry.current = null;
    } catch {
      retry.current = next;
      closing.current = false;
      describe(
        "Sin confirmación del servidor. Conservamos los cambios en esta ventana.",
      );
      report("error");
      return;
    } finally {
      saving.current = false;
    }
    if (generation.current !== ack.current) {
      report("pending");
      if (closing.current) void flush(true);
      else schedule();
    } else {
      report("saved");
      if (closing.current) finish(current.current, copied.current);
    }
  }
  function dismiss() {
    if (saving.current) {
      closing.current = true;
      return;
    }
    if (generation.current !== ack.current) {
      clearTimeout(timer.current);
      paused.current = true;
      ask(true);
    } else finish(current.current, copied.current);
  }
  function resume() {
    paused.current = false;
    ask(false);
    if (!conflict.current) schedule();
  }
  function copy() {
    copied.current = true;
    current.current = undefined;
    retry.current = null;
    conflict.current = false;
    paused.current = false;
    ask(false);
    const field =
      dialog.current?.querySelector<HTMLInputElement>("input[name=title]");
    if (field) field.value = field.value.slice(0, 229) + " (copia)";
    generation.current++;
    void flush(true);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!enabled || !dirty) return;
    function warn(e: BeforeUnloadEvent) {
      if (generation.current !== ack.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function visible() {
      if (document.hidden && !paused.current) void flush();
    }
    function online() {
      if (retry.current) void flush();
    }
    window.addEventListener("beforeunload", warn);
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [enabled, dirty]);
  return {
    blocks,
    changed,
    status,
    message,
    flush,
    copy,
    dismiss,
    resume,
    discard,
    drop: () => finish(current.current, conflict.current || !!retry.current),
    revision: current.current?.revision,
  };
}
