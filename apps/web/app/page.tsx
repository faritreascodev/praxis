"use client";
import { useEffect, useState, useRef } from "react";
import {
  Layers,
  NotebookText,
  CalendarDays,
  Landmark,
  Command,
  Inbox,
  Sun,
  SquareCheckBig,
  Plus,
  PanelLeft,
  Search,
  Columns3,
  List,
  LogOut,
  Moon,
  Folder,
  X,
  Download,
} from "lucide-react";
import { api, Data, Task, State, states, today } from "./model";
import Board from "./board";
import { Commands, type Command as Action } from "./commands";
import { useShortcuts } from "./shortcuts";
import { EditorModal, Editor, names } from "./records";
import { Ledger } from "./ledger";
import { Calendar, Agenda } from "./calendar";
import Notes from "./notes";
import { ProjectContext } from "./context";
import "./workspace.css";
const pages = [
  { id: "day", name: "Mi día", Icon: Sun },
  { id: "inbox", name: "Bandeja de entrada", Icon: Inbox },
  { id: "all", name: "Tareas", Icon: SquareCheckBig },
  { id: "notes", name: "Notas", Icon: NotebookText },
  { id: "calendar", name: "Calendario", Icon: CalendarDays },
  { id: "journal", name: "Contabilidad", Icon: Landmark },
];
const brand = (
  <strong>
    <Layers /> PRAXIS
  </strong>
);
export default function Page() {
  const [data, set] = useState<Data | null>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [view, go] = useState("day"),
    [board, toggle] = useState(false),
    [palette, show] = useState(false),
    [record, setRecord] = useState<Editor | null>(null),
    [noteId, focusNote] = useState(""),
    [dark, theme] = useState(false),
    [compact, collapse] = useState(false);
  const [draft, edit] = useState<Task | null>(null),
    [date, change] = useState(today);
  const dialog = useRef<HTMLDialogElement>(null);
  async function run(action?: () => Promise<unknown>) {
    wait(true);
    fail("");
    try {
      await action?.();
      dialog.current?.close();
      set(await api("workspace"));
    } catch (e) {
      const message = (e as Error).message;
      if (message.startsWith("Acceso")) {
        set(null);
        dialog.current?.close();
        if (!action) return;
      }
      fail(message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    run();
    theme(localStorage.theme === "dark");
    const timer = setInterval(() => change(today()), 30000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  function launch(editor: Editor) {
    fail("");
    setRecord(editor);
  }
  function read(id: string) {
    focusNote(id);
    select("notes");
  }
  function commands() {
    show(true);
  }
  useShortcuts(!!data && !busy, {
    palette: commands,
    "?": commands,
    "/": commands,
    n: () => launch({ kind: "notes" }),
    t: () => open(create()),
    e: () => launch({ kind: "events" }),
    p: () => open(null),
    a: () => launch({ kind: "journal" }),
    ...Object.fromEntries(
      pages.map((p, i) => [String(i + 1), () => select(p.id)]),
    ),
  });
  const warning = error && <p role="alert">{error}</p>;
  if (!data)
    return (
      <main className="login">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            run(() => api("login", values));
          }}
        >
          {brand}
          <h1>Iniciar sesión</h1>
          {warning}
          {data === undefined ? (
            <button disabled={busy} type="button" onClick={() => run()}>
              {busy ? "Conectando…" : "Reintentar"}
            </button>
          ) : (
            <>
              <label>
                Correo electrónico
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="username"
                />
              </label>
              <label>
                Contraseña
                <input
                  type="password"
                  name="password"
                  minLength={12}
                  maxLength={128}
                  required
                  autoComplete="current-password"
                />
              </label>
              <button className="primary" disabled={busy}>
                {busy ? "Entrando…" : "Entrar"}
              </button>
            </>
          )}
        </form>
      </main>
    );
  const { tasks, projects } = data;
  const project = data?.projects.find((p) => p.id === view);
  const title = project?.name || pages.find((p) => p.id === view)?.name;
  const list = tasks.filter((t) =>
    view === "day"
      ? t.day === date
      : view === "all" ||
        (view === "inbox" ? t.state === "inbox" : t.project === view),
  );
  function select(id: string) {
    go(id);

    if (window.innerWidth < 761) collapse(false);
  }
  function open(t: Task | null) {
    fail("");
    edit(t);
    dialog.current?.showModal();
  }
  function save({
    id,
    title,
    day,
    state,
    project,
    priority = 0,
    note = null,
  }: Task) {
    run(() =>
      api(
        id ? "tasks/" + id : "tasks",
        { title, day, state, project, priority, note },
        id ? "PUT" : "POST",
      ),
    );
  }
  function create(title = "") {
    return {
      title,
      day: view === "day" ? date : null,
      state: (view === "inbox" ? "inbox" : "todo") as State,
      project: project?.id || null,
    };
  }
  const special = view === "notes" || view === "calendar" || view === "journal";
  const primary: Editor =
    view === "notes"
      ? { kind: "notes" }
      : view === "calendar"
        ? { kind: "events" }
        : { kind: "journal" };
  const completed = list.filter((t) => t.state === "done").length;
  function actionList(d: Data): Action[] {
    return [
      {
        label: "Nueva tarea",
        group: "Crear",
        key: "T",
        run: () => open(create()),
      },
      {
        label: "Nueva nota",
        group: "Crear",
        key: "N",
        run: () => launch({ kind: "notes" }),
      },
      {
        label: "Nuevo evento",
        group: "Crear",
        key: "E",
        run: () => launch({ kind: "events" }),
      },
      {
        label: "Nuevo proyecto",
        group: "Crear",
        key: "P",
        run: () => open(null),
      },
      {
        label: "Nuevo asiento",
        group: "Crear",
        key: "A",
        run: () => launch({ kind: "journal" }),
      },
      ...pages.map((p, i) => ({
        label: p.name,
        group: "Ir a",
        key: String(i + 1),
        run: () => select(p.id),
      })),
      ...d.notes.map((n) => ({
        label: n.title,
        extra: n.body + " " + n.notebook,
        group: "Nota",
        run: () => read(n.id),
      })),
      ...d.tasks.map((t) => ({
        label: t.title,
        group: "Tarea",
        run: () => open(t),
      })),
      ...d.projects.map((p) => ({
        label: p.name,
        group: "Proyecto",
        run: () => select(p.id),
      })),
      ...d.events.map((item) => ({
        label: item.title,
        group: "Evento",
        run: () => launch({ kind: "events", item }),
      })),
      ...d.journal.map((j) => ({
        label: j.title,
        group: "Asiento",
        run: () => select("journal"),
      })),
    ];
  }
  return (
    <div className={(dark ? "dark " : "") + (compact ? "compact" : "")}>
      <aside>
        {brand}
        <div className="cap">Espacio personal</div>
        {pages.map(({ id, name, Icon }) => (
          <button
            key={id}
            aria-current={view === id}
            onClick={() => select(id)}
          >
            <Icon />
            {name}
          </button>
        ))}
        <div className="cap">
          Proyectos
          <button aria-label="Nuevo proyecto" onClick={() => open(null)}>
            <Plus />
          </button>
        </div>
        {projects.map((p) => (
          <button
            key={p.id}
            aria-current={view === p.id}
            onClick={() => select(p.id)}
          >
            <Folder />
            {p.name}
          </button>
        ))}
        <footer>
          <button
            onClick={() => {
              localStorage.theme = dark ? "light" : "dark";
              theme(!dark);
            }}
          >
            <Moon />
            Tema {dark ? "claro" : "oscuro"}
          </button>
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(data)], { type: "application/json" }),
              );
              a.download = "praxis.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1500);
            }}
          >
            <Download />
            Exportar espacio
          </button>
          <button
            onClick={async () => {
              try {
                await api("logout", {});
                location.reload();
              } catch {
                fail("No se pudo cerrar la sesión");
              }
            }}
          >
            <LogOut />
            Cerrar sesión
          </button>
        </footer>
      </aside>
      <main>
        <header>
          <button aria-label="Menú" onClick={() => collapse(!compact)}>
            <PanelLeft />
          </button>
          <button className="find" onClick={commands}>
            <Search />
            Buscar <kbd>Ctrl K</kbd>
          </button>
          <button aria-label="Atajos de teclado" onClick={commands}>
            <Command />
          </button>
          <button
            className="primary"
            onClick={() => (special ? launch(primary) : open(create()))}
          >
            <Plus />
            {special ? names[primary.kind] : "Nueva tarea"}
          </button>
        </header>
        <div key={view} className="content" aria-busy={busy}>
          <small>
            {new Intl.DateTimeFormat("es", { dateStyle: "full" }).format(
              new Date(),
            )}
          </small>
          <div className="line">
            <h1>{title}</h1>
            {!special && (
              <>
                <button aria-pressed={!board} onClick={() => toggle(false)}>
                  <List />
                  Lista
                </button>
                <button aria-pressed={board} onClick={() => toggle(true)}>
                  <Columns3 />
                  Kanban
                </button>
              </>
            )}
          </div>
          {warning}
          {view === "notes" ? (
            <Notes
              key={noteId}
              data={data}
              id={noteId}
              select={focusNote}
              edit={launch}
              open={open}
              action={(n) =>
                open({ ...create(n.title), note: n.id, project: n.project })
              }
            />
          ) : view === "calendar" ? (
            <Calendar data={data} edit={launch} open={open} />
          ) : view === "journal" ? (
            <Ledger entries={data.journal} />
          ) : (
            <>
              {view === "day" && (
                <Agenda data={data} day={date} edit={launch} />
              )}
              {project && (
                <ProjectContext
                  id={project.id}
                  data={data}
                  read={read}
                  edit={launch}
                />
              )}
              {list.length > 0 && (
                <div className="progress">
                  <progress value={completed} max={list.length} />
                  <small>
                    {completed} de {list.length} completadas
                  </small>
                </div>
              )}
              {
                <form
                  className="quick"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const field = e.currentTarget.elements.namedItem(
                      "title",
                    ) as HTMLInputElement;
                    if (field.value.trim()) {
                      const value = field.value;
                      run(async () => {
                        await api("tasks", create(value));
                        field.value = "";
                      });
                    }
                  }}
                >
                  <Plus />
                  <input
                    required
                    name="title"
                    maxLength={240}
                    placeholder="Agregar una tarea y pulsar Enter"
                    aria-label="Agregar tarea"
                    disabled={busy}
                  />
                </form>
              }
              <Board
                tasks={list}
                projects={projects}
                board={board}
                edit={open}
                save={save}
              />
            </>
          )}
          <button className="hint" onClick={commands}>
            <kbd>?</kbd> Ver atajos y acciones
          </button>
        </div>
      </main>
      {palette && (
        <Commands items={actionList(data)} close={() => show(false)} />
      )}
      {record && (
        <EditorModal
          project={project?.id}
          editor={record}
          close={() => setRecord(null)}
          busy={busy}
          data={data}
          error={error}
          submit={(kind, body, id) =>
            run(async () => {
              const result = await api(
                id ? kind + "/" + id : kind,
                body,
                id ? "PUT" : "POST",
              );
              setRecord(null);
              if (!project && kind === "notes") read(result.id);
            })
          }
        />
      )}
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
    </div>
  );
}
