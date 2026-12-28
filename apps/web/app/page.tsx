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
} from "lucide-react";
import { api, Data, Task, State, today } from "./model";
import { Login } from "./login";
import { Navigation } from "./navigation";
import { TaskEditor } from "./task-editor";
import Board from "./board";
import { Commands, type Command as Action } from "./commands";
import { useShortcuts } from "./shortcuts";
import { EditorModal, Editor, names } from "./records";
import { Ledger } from "./ledger";
import { DayRail } from "./day";
import { Calendar } from "./calendar";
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
        setRecord(null);
        show(false);
        edit(null);
        go("day");
        focusNote("");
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
      <Login
        brand={brand}
        warning={warning}
        busy={busy}
        data={data}
        run={run}
      />
    );
  const { tasks, projects } = data;
  const project = projects.find((p) => p.id === view);
  const title = project?.name || pages.find((p) => p.id === view)?.name;
  const list = ["notes", "calendar", "journal"].includes(view)
    ? []
    : tasks.filter((t) =>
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
    requestAnimationFrame(() => {
      const input = dialog.current?.querySelector("input");
      input?.focus();
      input?.select();
    });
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
      <Navigation
        brand={brand}
        pages={pages}
        view={view}
        select={select}
        open={open}
        data={data}
        dark={dark}
        theme={theme}
        fail={fail}
      />{" "}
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
              <div className={view === "day" && !board ? "daily" : ""}>
                <div style={{ minWidth: 0 }}>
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
                </div>
                {view === "day" && (
                  <DayRail
                    date={date}
                    data={data}
                    read={read}
                    edit={launch}
                    select={select}
                  />
                )}
              </div>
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
      <TaskEditor
        draft={draft}
        edit={edit}
        dialog={dialog}
        save={save}
        run={run}
        select={select}
        warning={warning}
        data={data}
        read={read}
        busy={busy}
      />{" "}
    </div>
  );
}
