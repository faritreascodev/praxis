import { useConnection } from "./offline/panel";
import { useNoteSave } from "./use-note-save";
import { Blocks } from "./blocks";
import { useEffect, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { repeats } from "./dates";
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
  finish,
  explore,
  editor,
  data,
  close,
  submit,
  remove,
  busy,
  error,
  project,
}: {
  finish: (note?: Note, refresh?: boolean) => void;
  explore: (id: string) => void;
  editor: Editor;
  data: Data;
  close: () => void;
  submit: (path: string, value: object, id?: string) => void;
  remove: () => void;
  busy: boolean;
  error: string;
  project?: string;
}) {
  const connection = useConnection();
  const { item, kind } = editor;
  const ref = useRef<HTMLDialogElement>(null);
  const save = useNoteSave(
    kind === "notes",
    editor.kind === "notes" ? editor.item : undefined,
    ref,
    finish,
  );
  const { discard, status } = save;
  function dismiss() {
    if (!busy) {
      if (kind === "notes") save.dismiss();
      else close();
    }
  }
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
        if (discard) save.resume();
        else dismiss();
      }}
    >
      <form
        onChange={save.changed}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            if (!busy) e.currentTarget.requestSubmit();
          }
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (kind === "notes") {
            void save.flush(true);
            return;
          }
          const values = new FormData(e.currentTarget);
          const fields = Object.fromEntries(values);
          const base = { ...fields, project: fields.project || null };
          if (kind === "events")
            submit(
              kind,
              {
                ...base,
                repeat: fields.repeat || null,
                until: (fields.repeat && fields.until) || null,
              },
              item?.id,
            );
          else
            submit(kind, {
              ...base,
              cents: Math.round(Number(fields.cents) * 100),
            });
        }}
      >
        <div className="line">
          <h2>
            {item || save.revision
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
            <b>¿Descartar los cambios sin guardar?</b>
            <div className="line">
              <button type="button" autoFocus onClick={save.resume}>
                Seguir editando
              </button>
              {status !== "conflict" && (
                <button
                  type="button"
                  onClick={() => {
                    save.resume();
                    void save.flush(true);
                  }}
                >
                  Guardar y cerrar
                </button>
              )}
              <button type="button" onClick={save.drop}>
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
            <Blocks
              note={editor.item}
              read={save.blocks}
              changed={save.changed}
            />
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
              <>
                <div className="pair">
                  {(["starts", "ends"] as const).map((k) => (
                    <label key={k}>
                      {k === "starts" ? "Inicio" : "Fin"}
                      <input
                        name={k}
                        type="time"
                        required
                        defaultValue={
                          editor.item?.[k] ||
                          (k === "starts" ? "09:00" : "10:00")
                        }
                      />
                    </label>
                  ))}
                </div>
                <div className="pair spaced">
                  <label>
                    Repetición
                    <select
                      name="repeat"
                      defaultValue={editor.item?.repeat || ""}
                    >
                      <option value="">No se repite</option>
                      {Object.entries(repeats).map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Repetir hasta
                    <input
                      name="until"
                      type="date"
                      defaultValue={editor.item?.until || ""}
                    />
                  </label>
                </div>
                <label>
                  Detalle
                  <textarea
                    name="detail"
                    rows={2}
                    maxLength={10000}
                    defaultValue={editor.item?.detail || ""}
                  />
                </label>
              </>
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
        <div className={kind === "notes" ? "noteFooter" : undefined}>
          {kind === "notes" && (
            <div className="saveBar" role="status" data-status={status}>
              {status === "clean" &&
                (item ? "Versión " + save.revision : "Autoguardado activo")}
              {status === "pending" && "Cambios pendientes"}
              {status === "saving" && "Guardando…"}
              {status === "saved" &&
                (connection.pending
                  ? "Guardado en este dispositivo"
                  : "Guardado · Versión " + save.revision)}
              {(status === "error" || status === "invalid") && save.message}
              {status === "error" && (
                <button type="button" onClick={() => save.flush()}>
                  Reintentar
                </button>
              )}
              {status === "conflict" && (
                <>
                  Otra pestaña guardó una versión más reciente. Tus cambios
                  siguen aquí.
                  <button type="button" onClick={save.copy}>
                    Guardar como copia
                  </button>
                </>
              )}
            </div>
          )}
          {item && kind !== "journal" && (
            <button
              type="button"
              className="danger"
              disabled={busy || status === "saving"}
              onClick={remove}
            >
              <Trash2 />
              Eliminar
            </button>
          )}
          <button
            className="primary"
            disabled={busy || status === "conflict" || discard}
          >
            {busy ? "Guardando…" : status === "saved" ? "Listo" : "Guardar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
