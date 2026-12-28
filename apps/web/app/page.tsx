"use client";
import { useMemo, useEffect, useState, useRef } from "react";
import {
  Network,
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
import { api, Note, Data, Task, State, today } from "./model";
import { Discover } from "./discover";
import { OfflinePanel } from "./offline/panel";
import { listen } from "./offline/client";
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
import dynamic from "next/dynamic";
import { network, Point } from "./network";
const Graph = dynamic(() => import("./graph"), {
  ssr: false,
  loading: () => <p role="status">Preparando mapa…</p>,
});
import { Positions } from "./positions";
const pages = [
  { id: "day", name: "Mi día", Icon: Sun },
  { id: "inbox", name: "Bandeja de entrada", Icon: Inbox },
  { id: "all", name: "Tareas", Icon: SquareCheckBig },
  { id: "notes", name: "Notas", Icon: NotebookText },
  { id: "calendar", name: "Calendario", Icon: CalendarDays },
  { id: "journal", name: "Contabilidad", Icon: Landmark },
  { id: "graph", name: "Grafo", Icon: Network },
  { id: "discover", name: "Búsqueda avanzada", Icon: Search },
];
const brand = (
  <strong>
    <Layers /> PRAXIS
  </strong>
);
export default function Page() {
  const [positions, resetPositions] = useState(() => new Positions());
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
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [vertex, point] = useState(""),
    [entry, mark] = useState("");
  const net = useMemo(() => (data ? network(data) : null), [data]);
  function explore(id: string) {
    point(id);
    select("graph");
  }
  function visit(p: Point) {
    if (!data) return;
    switch (p.kind) {
      case "notes":
        read(p.id);
        break;
      case "projects":
        select(p.id);
        break;
      case "events":
        launch({
          kind: "events",
          item: data.events.find((t) => t.id === p.id),
        });
        break;
      case "journal":
        mark(p.id);
        select("journal");
        break;
      case "tasks":
        open(data.tasks.find((t) => t.id === p.id)!);
        break;
    }
  }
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
        positions.dispose();
        resetPositions(new Positions());
        set(null);
        setRecord(null);
        show(false);
        edit(null);
        go("day");
        focusNote("");
        point("");
        setFilters({});
        mark("");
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
    const stop = listen((value) => {
      set(value);
      if (!value) {
        setRecord(null);
        show(false);
        positions.dispose();
        resetPositions(new Positions());
        edit(null);
        go("day");
      }
    });
    theme(localStorage.theme === "dark");
    const timer = setInterval(() => change(today()), 30000);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, []);
  function launch(editor: Editor) {
    fail("");
    setRecord(editor);
  }
  function updateNote(note: Note) {
    set((prev) =>
      prev
        ? {
            ...prev,
            notes: [note, ...prev.notes.filter((n) => n.id !== note.id)].sort(
              (a, b) =>
                Number(b.pinned) - Number(a.pinned) ||
                Date.parse(b.updated) - Date.parse(a.updated),
            ),
          }
        : prev,
    );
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
    b: () => select("discover"),
    g: () => select("graph"),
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
  if (!data || !net)
    return (
      <Login
        brand={brand}
        warning={warning}
        busy={busy}
        data={data ? undefined : data}
        run={run}
      />
    );
  const { tasks, projects } = data;
  const project = projects.find((p) => p.id === view);
  const title = project?.name || pages.find((p) => p.id === view)?.name;
  const list = ["notes", "calendar", "journal", "graph", "discover"].includes(
    view,
  )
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
    revision,
    priority = 0,
    note = null,
  }: Task) {
    run(() =>
      api(
        id ? "tasks/" + id : "tasks",
        { title, day, state, project, priority, note },
        id ? "PUT" : "POST",
        revision,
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
  const special =
    view === "discover" ||
    view === "graph" ||
    view === "notes" ||
    view === "calendar" ||
    view === "journal";
  const primary: Editor =
    view === "discover" || view === "notes" || view === "graph"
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
        run: () => {
          mark(j.id);
          select("journal");
        },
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
          <button aria-label="Buscar" className="find" onClick={commands}>
            <Search />
            Buscar <kbd>Ctrl K</kbd>
          </button>
          <OfflinePanel data={data} />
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
            {project && (
              <button onClick={() => explore(project.id)}>
                <Network />
                Grafo
              </button>
            )}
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
          {view === "discover" ? (
            <Discover
              net={net}
              data={data}
              open={visit}
              explore={explore}
              params={filters}
              set={setFilters}
            />
          ) : view === "graph" ? (
            <Graph
              positions={positions}
              net={net}
              id={vertex}
              select={point}
              open={visit}
              busy={busy}
              dark={dark}
              write={(edge, remove) =>
                run(() =>
                  remove
                    ? api(
                        "connections/" + edge.source + "/" + edge.target,
                        undefined,
                        "DELETE",
                      )
                    : api(
                        "connections",
                        {
                          source: edge.source,
                          target: edge.target,
                          label: edge.label,
                        },
                        "PUT",
                      ),
                )
              }
            />
          ) : view === "notes" ? (
            <Notes
              accept={(n) => {
                updateNote(n);
                read(n.id);
              }}
              explore={explore}
              net={net}
              visit={visit}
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
            <Ledger selected={entry} explore={explore} entries={data.journal} />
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
        <Commands
          advanced={(q) => {
            show(false);
            setFilters({ q });
            select("discover");
          }}
          items={actionList(data)}
          close={() => show(false)}
        />
      )}
      {record && (
        <EditorModal
          finish={(note, refresh) => {
            setRecord(null);
            if (refresh) {
              if (note && !project) read(note.id);
              void run();
              return;
            }
            if (note) {
              updateNote(note);
              if (!project) read(note.id);
            }
          }}
          explore={explore}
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
                record.kind === "events" ? record.item?.revision : undefined,
              );
              setRecord(null);
              if (!project && kind === "notes") read(result.id);
            })
          }
        />
      )}
      <TaskEditor
        explore={explore}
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
