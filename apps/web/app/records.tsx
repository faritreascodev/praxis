import { Blocks } from "./blocks";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Data, today, Note, Block, Entry } from "./model";
export type Editor =
  | { kind: "notes"; item?: Note }
  | { kind: "events"; item?: Block; day?: string }
  | { kind: "journal"; item?: Entry };
export const names = {
  notes: "Nueva nota",
  events: "Nuevo evento",
  journal: "Nuevo asiento",
};
export const accounts = [
  "Caja",
  "Banco",
  "Ingresos",
  "Gastos",
  "Pasivos",
  "Patrimonio",
];
export function EditorModal({
  explore,
  editor,
  data,
  close,
  submit,
  busy,
  error,
  project,
}: {
  explore: (id: string) => void;
  editor: Editor;
  data: Data;
  close: () => void;
  submit: (path: string, value: object, id?: string) => void;
  busy: boolean;
  error: string;
  project?: string;
}) {
  const { item, kind } = editor;
  const [dirty, markDirty] = useState(false);
  const [discard, askDiscard] = useState(false);
  function dismiss() {
    if (busy) return;
    if (kind === "notes" && dirty) askDiscard(true);
    else close();
  }
  useEffect(() => {
    if (!dirty || kind !== "notes") return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, kind]);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector("input")?.focus();
  }, []);

  const [debit, setDebit] = useState("Gastos");
  return (
    <dialog
      className="editor"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (discard) askDiscard(false);
        else dismiss();
      }}
    >
      <form
        onChange={() => markDirty(true)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            if (!busy) e.currentTarget.requestSubmit();
          }
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const values = new FormData(e.currentTarget);
          const fields = Object.fromEntries(values);
          const base = { ...fields, project: fields.project || null };
          if (kind === "notes")
            submit(
              kind,
              {
                ...base,
                ...(editor.kind === "notes" && editor.item
                  ? { revision: editor.item.revision }
                  : {}),
                blocks: JSON.parse(String(fields.blocks)),
                pinned: values.has("pinned"),
                links: values.getAll("links"),
              },
              item?.id,
            );
          else if (kind === "events") submit(kind, base, item?.id);
          else
            submit(kind, {
              ...base,
              cents: Math.round(Number(fields.cents) * 100),
            });
        }}
      >
        <div className="line">
          <h2>
            {item
              ? kind === "notes"
                ? "Editar nota"
                : "Editar evento"
              : names[kind]}
          </h2>
          <button aria-label="Cerrar" type="button" onClick={dismiss}>
            <X />
          </button>
        </div>
        {discard && (
          <div role="alert" className="discard">
            <b>¿Descartar los cambios de la nota?</b>
            <div className="line">
              <button type="button" autoFocus onClick={() => askDiscard(false)}>
                Seguir editando
              </button>
              <button type="button" onClick={close}>
                Descartar
              </button>
            </div>
          </div>
        )}
        {kind === "events" && item && (
          <button
            type="button"
            onClick={() => {
              close();
              explore(item.id);
            }}
          >
            Ver en el grafo
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        <label>
          Título
          <input
            autoFocus
            required
            name="title"
            maxLength={240}
            defaultValue={item?.title}
            placeholder={
              kind === "notes" ? "¿Qué quieres recordar?" : "Descripción breve"
            }
          />
        </label>
        {editor.kind === "notes" ? (
          <>
            <Blocks note={editor.item} changed={() => markDirty(true)} />
            <div className="pair">
              <label>
                Cuaderno
                <input
                  name="notebook"
                  required
                  list="books"
                  maxLength={60}
                  defaultValue={editor.item?.notebook || "Personal"}
                />
              </label>
              <datalist id="books">
                {[...new Set(data.notes.map((n) => n.notebook))].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </datalist>
              <label className="line">
                <input
                  type="checkbox"
                  name="pinned"
                  defaultChecked={editor.item?.pinned}
                />{" "}
                Fijar arriba
              </label>
            </div>
            {data.notes.some((n) => n.id !== item?.id) && (
              <details>
                <summary>Vincular notas</summary>
                <div className="choices">
                  {data.notes
                    .filter((n) => n.id !== item?.id)
                    .map((n) => (
                      <label className="line" key={n.id}>
                        <input
                          type="checkbox"
                          name="links"
                          value={n.id}
                          defaultChecked={editor.item?.links.includes(n.id)}
                        />
                        {n.title}
                      </label>
                    ))}
                </div>
              </details>
            )}
          </>
        ) : (
          <>
            <label>
              Fecha
              <input
                type="date"
                name="day"
                required
                defaultValue={
                  editor.kind === "events"
                    ? editor.item?.day || editor.day || today()
                    : today()
                }
              />
            </label>
            {editor.kind === "events" ? (
              <div className="pair">
                {(["starts", "ends"] as const).map((k) => (
                  <label key={k}>
                    {k === "starts" ? "Inicio" : "Fin"}
                    <input
                      name={k}
                      type="time"
                      required
                      defaultValue={
                        editor.item?.[k] || (k === "starts" ? "09:00" : "10:00")
                      }
                    />
                  </label>
                ))}
              </div>
            ) : (
              <>
                <label>
                  Importe en USD
                  <input
                    type="number"
                    name="cents"
                    min="0.01"
                    max="21474836.47"
                    step="0.01"
                    required
                  />
                </label>
                <div className="pair">
                  <label>
                    Debe
                    <select
                      name="debit"
                      value={debit}
                      onChange={(e) => setDebit(e.target.value)}
                    >
                      {accounts.map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Haber
                    <select name="credit" key={debit}>
                      {accounts
                        .filter((a) => a !== debit)
                        .map((a) => (
                          <option key={a}>{a}</option>
                        ))}
                    </select>
                  </label>
                </div>
                <small>
                  Para un gasto en efectivo, elige Gastos en Debe y Caja en
                  Haber. Para corregir un asiento, registra otro con las cuentas
                  invertidas.
                </small>
              </>
            )}
          </>
        )}
        <label>
          Proyecto
          <select name="project" defaultValue={item?.project || project || ""}>
            <option value="">Sin proyecto</option>
            {data.projects.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Guardando…" : "Guardar"}
        </button>
      </form>
    </dialog>
  );
}
