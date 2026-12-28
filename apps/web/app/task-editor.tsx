import { X } from "lucide-react";
import type { RefObject, ReactNode } from "react";
import { api, Data, Task, State, states } from "./model";
export function TaskEditor({
  explore,
  draft,
  edit,
  dialog,
  save,
  run,
  select,
  warning,
  data,
  read,
  busy,
}: {
  explore: (id: string) => void;
  draft: Task | null;
  edit: (t: Task) => void;
  dialog: RefObject<HTMLDialogElement | null>;
  save: (t: Task) => void;
  run: (action: () => Promise<void>) => void;
  select: (id: string) => void;
  warning: ReactNode;
  data: Data;
  read: (id: string) => void;
  busy: boolean;
}) {
  const { projects } = data;
  return (
    <dialog ref={dialog}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft) save(draft);
          else {
            const name = new FormData(e.currentTarget).get("name");
            run(async () => {
              const p = await api("projects", { name });
              select(p.id);
            });
          }
        }}
      >
        <div className="line">
          <h2>
            {draft
              ? draft.id
                ? "Editar tarea"
                : "Nueva tarea"
              : "Nuevo proyecto"}
          </h2>
          <button
            aria-label="Cerrar"
            type="button"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {warning}
        {draft?.id && (
          <button
            type="button"
            onClick={() => {
              dialog.current?.close();
              explore(draft.id!);
            }}
          >
            Ver en el grafo
          </button>
        )}
        {draft ? (
          <>
            <label>
              Título
              <input
                autoFocus
                required
                maxLength={240}
                value={draft.title}
                onChange={(e) => edit({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              Prioridad
              <select
                value={draft.priority || 0}
                onChange={(e) =>
                  edit({ ...draft, priority: Number(e.target.value) })
                }
              >
                <option value="0">Normal</option>
                <option value="1">Importante</option>
                <option value="2">Urgente</option>
              </select>
            </label>
            {data.notes.length > 0 && (
              <label>
                Nota de origen
                <select
                  value={draft.note || ""}
                  onChange={(e) =>
                    edit({ ...draft, note: e.target.value || null })
                  }
                >
                  <option value="">Sin nota</option>
                  {data.notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {draft.note && (
              <button
                type="button"
                onClick={() => {
                  dialog.current?.close();
                  read(draft.note!);
                }}
              >
                Abrir nota de origen
              </button>
            )}
            <label>
              Planificar para
              <input
                type="date"
                value={draft.day || ""}
                onChange={(e) =>
                  edit({ ...draft, day: e.target.value || null })
                }
              />
            </label>
            <label>
              Estado
              <select
                value={draft.state}
                onChange={(e) =>
                  edit({ ...draft, state: e.target.value as State })
                }
              >
                {Object.entries(states).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Proyecto
              <select
                value={draft.project || ""}
                onChange={(e) =>
                  edit({ ...draft, project: e.target.value || null })
                }
              >
                <option value="">Sin proyecto</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <label>
            Nombre
            <input autoFocus name="name" required maxLength={80} />
          </label>
        )}
        <button className="primary" disabled={busy}>
          Guardar
        </button>
      </form>
    </dialog>
  );
}
