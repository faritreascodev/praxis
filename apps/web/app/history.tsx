import { useEffect, useRef, useState } from "react";
import { History, RotateCcw, X } from "lucide-react";
import { Note, Data, api } from "./model";
import { NoteBody } from "./note-body";
import "./history.css";
import { cacheRestoredNote } from "./offline/client";
type Summary = {
  revision: number;
  title: string;
  saved: string;
  restored: number | null;
};
type Page = { items: Summary[]; more: boolean };
const date = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
export default function Versions({
  note,
  data,
  close,
  accept,
}: {
  note: Note;
  data: Data;
  close: () => void;
  accept: (n: Note) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const path = "notes/" + note.id + "/versions";
  const [page, set] = useState<Page>(),
    [selected, select] = useState(note.revision),
    [snapshot, preview] = useState<Note | undefined>(note);
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [confirm, ask] = useState(false);
  const head = page?.items[0]?.revision;
  const token = useRef("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    let alive = true;
    api(path)
      .then((p: Page) => {
        if (alive) {
          set(p);
          select(p.items[0].revision);
        }
      })
      .catch(() => {
        if (alive)
          fail("No se pudo cargar el historial. Cierra y vuelve a abrirlo.");
      });
    return () => {
      alive = false;
    };
  }, [path]);
  useEffect(() => {
    token.current = crypto.randomUUID();
    ask(false);
    if (selected === note.revision) {
      preview(note);
      return;
    }
    const ac = new AbortController();
    preview(undefined);
    fetch("/api/v1/" + path + "/" + selected, { signal: ac.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const value = await res.json();
        if (!ac.signal.aborted) preview(value);
      })
      .catch(() => {
        if (!ac.signal.aborted) fail("No se pudo cargar esta versión.");
      });
    return () => ac.abort();
  }, [selected, note, path]);
  async function more() {
    if (!page || busy) return;
    wait(true);
    fail("");
    try {
      const next: Page = await api(
        path + "?before=" + page.items.at(-1)!.revision,
      );
      set({ items: [...page.items, ...next.items], more: next.more });
    } catch {
      fail("No se pudieron cargar versiones anteriores.");
    } finally {
      wait(false);
    }
  }
  async function restore() {
    if (!head || busy || snapshot?.revision !== selected) return;
    wait(true);
    fail("");
    try {
      const result = await fetch(
        "/api/v1/" + path + "/" + selected + "/restore",
        {
          method: "POST",
          headers: {
            "X-Praxis-Owner": data.owner,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ revision: head, requestId: token.current }),
        },
      );
      if (!result.ok) {
        fail(
          result.status === 409
            ? "La nota cambió. Abre el historial de nuevo para revisar la última versión."
            : "No se pudo restaurar la versión. Revisa tu conexión y los enlaces.",
        );
        return;
      }
      const restored = await result.json();
      await cacheRestoredNote(data.owner, restored);
      accept(restored);
    } catch {
      fail(
        "No hubo confirmación. Puedes reintentar sin duplicar la restauración.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="history"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="line">
        <History />
        <h2>Historial de versiones</h2>
        <button aria-label="Cerrar historial" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!page && !error && <p role="status">Cargando versiones…</p>}
      {page && (
        <div className="timeGrid">
          <div className="versions">
            {page.items.map((v) => (
              <button
                key={v.revision}
                disabled={busy}
                aria-pressed={selected === v.revision}
                onClick={() => {
                  select(v.revision);
                  fail("");
                  ask(false);
                }}
              >
                <b>
                  Versión {v.revision}
                  {v.revision === head ? " · Actual" : ""}
                </b>
                <small>{date.format(new Date(v.saved))}</small>
                {v.restored && <small>Restaurada desde v{v.restored}</small>}
                <span>{v.title}</span>
              </button>
            ))}
            {page.more && (
              <button disabled={busy} onClick={more}>
                Ver anteriores
              </button>
            )}
          </div>
          <div className="versionBody" key={selected}>
            {snapshot?.revision === selected ? (
              <>
                <small>
                  Vista previa · v{selected} · {snapshot.notebook}
                  {snapshot.pinned ? " · Fijada" : ""}
                </small>
                <h2>{snapshot.title}</h2>
                <small>
                  {data.projects.find((p) => p.id === snapshot.project)?.name ||
                    "Sin proyecto"}{" "}
                  · {snapshot.links.length} enlaces
                </small>
                <NoteBody body={snapshot.body} />
                {snapshot.links.map((id) => (
                  <p key={id}>
                    ↗{" "}
                    {data.notes.find((n) => n.id === id)?.title ||
                      "Nota no disponible"}
                  </p>
                ))}
              </>
            ) : (
              !error && <p role="status">Cargando vista previa…</p>
            )}
          </div>
        </div>
      )}
      {head && selected !== head ? (
        <div className="line restoreBar">
          <small>
            Se creará la versión {head + 1}. Se conservarán las versiones
            anteriores.
          </small>
          {confirm && (
            <button disabled={busy} onClick={() => ask(false)}>
              Cancelar
            </button>
          )}
          <button
            className="primary"
            disabled={busy || snapshot?.revision !== selected}
            onClick={() => (confirm ? restore() : ask(true))}
          >
            <RotateCcw />
            {confirm
              ? "Confirmar restauración"
              : "Restaurar versión " + selected}
          </button>
        </div>
      ) : (
        page && (
          <small>
            {page.items.length === 1
              ? "Aquí aparecerán las versiones anteriores cuando guardes cambios."
              : "Selecciona una versión anterior para revisarla."}
          </small>
        )
      )}
    </dialog>
  );
}
