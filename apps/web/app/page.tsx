"use client";
import { useMemo, useEffect, useState, useRef } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  HandCoins,
  NotebookText,
  SquareCheckBig,
  Network,
  Layers,
  Command,
  Plus,
  PanelLeft,
  Search,
  Columns3,
  List,
  X,
} from "lucide-react";
import {
  api,
  Note,
  Data,
  Task,
  State,
  TimeEntry,
  taskBody,
  today,
} from "./model";
import { pages } from "./pages";
import { RecordForm, forms, type FormState, type Values } from "./form";
import { Home } from "./home";
import { Goals } from "./goals";
import { Learning } from "./learning";
import { Focus, TimerChip } from "./focus";
import { Habits } from "./habits";
import { Reviews } from "./reviews";
import { Upcoming } from "./upcoming";
import { Settings } from "./settings";
import { TaskFilters, matches, type TaskFilter } from "./task-filters";
import { notices } from "./metrics";
import { periodName } from "./dates";
import { direct, snapshot } from "./offline/client";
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
import { Money, type MoneyTab } from "./money";
import { MoneyForm, type MoneyState } from "./money-form";
import { DebtForm, type DebtState } from "./debts";
import { isDebt } from "./finance";
import { CreateSheet, Dock } from "./dock";
import { DayRail } from "./day";
import { Calendar } from "./calendar";
import Notes from "./notes";
import { ProjectContext } from "./context";
import "./workspace.css";
import "./life.css";
import dynamic from "next/dynamic";
import { network, Point } from "./network";
const Graph = dynamic(() => import("./graph"), {
  ssr: false,
  loading: () => <p role="status">Preparando mapa…</p>,
});
import { Positions } from "./positions";
const brand = (
  <strong>
    <Layers /> PRAXIS
  </strong>
);
const reviewTitle = ({ item, preset }: FormState) => {
  const { kind, day } = (item ?? preset) as Data["reviews"][number];
  return periodName(kind, day);
};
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
  const [form, compose] = useState<FormState | null>(null),
    [removed, undo] = useState<{ id: string; title: string } | null>(null),
    [narrow, refine] = useState<TaskFilter>({});
  const [cash, register] = useState<MoneyState | null>(null),
    [tab, turn] = useState<MoneyTab>("summary");
  const [owing, owe] = useState<DebtState | null>(null),
    [sheet, raise] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [vertex, point] = useState(""),
    [entry, mark] = useState("");
  const net = useMemo(() => (data ? network(data) : null), [data]);
  function explore(id: string) {
    point(id);
    select("graph");
  }
  function visit(p: Pick<Point, "id"> & { kind: string }) {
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
        turn("ledger");
        select("money");
        break;
      case "money":
        turn("summary");
        select("money");
        break;
      case "debts":
        turn("debts");
        select("money");
        break;
      case "plans":
        register({
          kind: "plans",
          item: data.plans.find((t) => t.id === p.id),
        });
        break;
      case "tasks":
        open(data.tasks.find((t) => t.id === p.id)!);
        break;
      case "goals":
      case "courses":
      case "skills":
      case "time_entries":
        edit(null);
        write({ kind: p.kind, item: data[p.kind].find((t) => t.id === p.id) });
        break;
    }
  }
  const dialog = useRef<HTMLDialogElement>(null);
  async function run(action?: () => Promise<unknown>): Promise<boolean> {
    wait(true);
    fail("");
    try {
      await action?.();
      dialog.current?.close();
      set(await api("workspace"));
      return true;
    } catch (e) {
      const message = (e as Error).message;
      if (message.startsWith("Acceso")) {
        positions.dispose();
        resetPositions(new Positions());
        set(null);
        setRecord(null);
        compose(null);
        register(null);
        owe(null);
        raise(false);
        undo(null);
        show(false);
        edit(null);
        go("day");
        focusNote("");
        point("");
        setFilters({});
        mark("");
        dialog.current?.close();
        if (!action) return false;
      }
      fail(message);
      return false;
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
        compose(null);
        register(null);
        owe(null);
        raise(false);
        undo(null);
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
  function write(state: FormState) {
    fail("");
    compose(state);
  }
  // Removal goes to the trash, so it offers undo instead of asking for confirmation.
  function discard(kind: string, item: { id?: string; revision?: number }) {
    const row = item as { id: string; title?: string; name?: string };
    run(async () => {
      await api(kind + "/" + row.id, undefined, "DELETE", item.revision);
      compose(null);
      register(null);
      owe(null);
      setRecord(null);
      if (row.id === view) go("all");
      undo({ id: row.id, title: row.title || row.name || "Registro" });
    });
  }
  function submit(state: FormState, values: Values) {
    const { kind, item, preset } = state;
    run(async () => {
      const body =
        kind === "reviews"
          ? {
              kind: (item ?? preset)!.kind,
              day: (item ?? preset)!.day,
              ...values,
            }
          : values;
      await api(
        item ? kind + "/" + item.id : kind,
        body,
        item ? "PUT" : "POST",
        item?.revision as number | undefined,
      );
      compose(null);
    });
  }
  const toggleHabit = (h: { id: string }, day: string, on: boolean) =>
    void run(() =>
      api("habits/" + h.id + "/days/" + day, {}, on ? "PUT" : "DELETE"),
    );
  function note(state: MoneyState) {
    fail("");
    // The first account comes from the guided start.
    if (data?.accounts.some((a) => !isDebt(a))) register(state);
    else select("money");
  }
  function debt(state: DebtState) {
    fail("");
    owe(state);
  }
  const instant = (e: TimeEntry, ends: string | null) => ({
    title: e.title,
    detail: e.detail,
    starts: e.starts,
    ends,
    kind: e.kind,
    autonomy: e.autonomy,
    project: e.project,
    task: e.task,
    goal: e.goal,
    course: e.course,
    skill: e.skill,
  });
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
    a: () => note({ kind: "movements" }),
    d: () => debt({ kind: "loan" }),
    c: () => raise(true),
    ...Object.fromEntries(pages.map((p) => [p.key, () => select(p.id)])),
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
  const special = !project && !["day", "inbox", "all"].includes(view);
  const list = special
    ? []
    : tasks.filter((t) =>
        view === "day"
          ? t.day === date
          : (view === "all" && matches(t, narrow)) ||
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
  function save(t: Task) {
    run(() =>
      api(
        t.id ? "tasks/" + t.id : "tasks",
        taskBody(t),
        t.id ? "PUT" : "POST",
        t.revision,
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
  const running = data.time_entries.find((e) => !e.ends);
  // The main button creates whatever the current page is about.
  const primary = ((): { label: string; run: () => void } => {
    switch (view) {
      case "notes":
      case "graph":
      case "discover":
        return { label: names.notes, run: () => launch({ kind: "notes" }) };
      case "calendar":
        return { label: names.events, run: () => launch({ kind: "events" }) };
      case "money":
        return {
          label: "Nuevo movimiento",
          run: () => note({ kind: "movements" }),
        };
      case "goals":
      case "habits":
        return {
          label: forms[view].create,
          run: () => write({ kind: view }),
        };
      case "learning":
        return {
          label: forms.courses.create,
          run: () => write({ kind: "courses" }),
        };
      default:
        return { label: "Nueva tarea", run: () => open(create()) };
    }
  })();
  // The current page goes first, then what is written down most often.
  const quick = [
    // The ones below already cover the most common pages.
    ...(["goals", "habits", "learning"].includes(view)
      ? [{ label: primary.label, Icon: Plus, run: primary.run }]
      : []),
    {
      label: "Gasto",
      Icon: ArrowUpRight,
      run: () => note({ kind: "movements", preset: { kind: "expense" } }),
    },
    {
      label: "Ingreso",
      Icon: ArrowDownLeft,
      run: () => note({ kind: "movements", preset: { kind: "income" } }),
    },
    {
      label: "Pagar deuda",
      Icon: HandCoins,
      run: () => visit({ id: "", kind: "debts" }),
    },
    { label: "Tarea", Icon: SquareCheckBig, run: () => open(create()) },
    {
      label: "Nota",
      Icon: NotebookText,
      run: () => launch({ kind: "notes" }),
    },
    {
      label: "Evento",
      Icon: CalendarDays,
      run: () => launch({ kind: "events" }),
    },
  ];
  const alerts = notices(data, date, new Date()).length;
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
        label: "Nuevo movimiento",
        group: "Crear",
        key: "A",
        run: () => note({ kind: "movements" }),
      },
      {
        label: "Nueva deuda",
        group: "Crear",
        key: "D",
        run: () => debt({ kind: "loan" }),
      },
      {
        label: "Nuevo recurrente",
        group: "Crear",
        run: () => note({ kind: "plans" }),
      },
      {
        label: "Importar extracto del banco",
        group: "Ir a",
        run: () => {
          turn("movements");
          select("money");
        },
      },
      {
        label: names.journal,
        group: "Crear",
        run: () => launch({ kind: "journal" }),
      },
      ...(
        [
          "goals",
          "habits",
          "courses",
          "skills",
          "evidence",
          "time_entries",
          "accounts",
          "categories",
        ] as const
      ).map((kind) => ({
        label: forms[kind].create,
        group: "Crear",
        run: () => write({ kind }),
      })),
      ...pages.map((p) => ({
        label: p.name,
        group: "Ir a",
        key: p.key.toUpperCase(),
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
      ...(["goals", "courses", "skills"] as const).flatMap((kind) =>
        d[kind].map((item) => ({
          label: item.title,
          group: {
            goals: "Objetivo",
            courses: "Recurso",
            skills: "Competencia",
          }[kind],
          run: () => write({ kind, item }),
        })),
      ),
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
          turn("ledger");
          select("money");
        },
      })),
      ...d.movements.map((item) => ({
        label: item.title,
        extra: item.day + " " + item.detail,
        group: "Movimiento",
        run: () => register({ kind: "movements", item }),
      })),
      ...d.plans.map((item) => ({
        label: item.title,
        group: "Recurrente",
        run: () => register({ kind: "plans", item }),
      })),
    ];
  }
  return (
    <div className={(dark ? "dark " : "") + (compact ? "compact" : "")}>
      <Navigation
        brand={brand}
        pages={pages}
        alerts={alerts}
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
          <TimerChip entry={running} open={() => select("focus")} />
          <OfflinePanel data={data} />
          <button
            className="keys"
            aria-label="Atajos de teclado"
            onClick={commands}
          >
            <Command />
          </button>
          <button className="primary mainAction" onClick={primary.run}>
            <Plus />
            <span>{primary.label}</span>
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
          {removed && (
            <div className="undo" role="status">
              «{removed.title}» está en la papelera.
              {!snapshot().offline && !snapshot().pending && (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await direct("trash/" + removed.id + "/restore", "POST");
                      undo(null);
                    })
                  }
                >
                  Deshacer
                </button>
              )}
              <button aria-label="Ocultar aviso" onClick={() => undo(null)}>
                <X />
              </button>
            </div>
          )}
          {view === "home" ? (
            <Home
              data={data}
              visit={visit}
              go={select}
              toggle={toggleHabit}
              busy={busy}
            />
          ) : view === "goals" ? (
            <Goals data={data} form={write} select={select} />
          ) : view === "learning" ? (
            <Learning data={data} form={write} done={() => run()} />
          ) : view === "habits" ? (
            <Habits data={data} form={write} toggle={toggleHabit} busy={busy} />
          ) : view === "reviews" ? (
            <Reviews data={data} form={write} />
          ) : view === "upcoming" ? (
            <Upcoming data={data} visit={visit} />
          ) : view === "settings" ? (
            <Settings data={data} refresh={() => run()} />
          ) : view === "focus" ? (
            <Focus
              data={data}
              form={write}
              busy={busy}
              stop={(e) =>
                run(() =>
                  api(
                    "time_entries/" + e.id,
                    instant(e, new Date().toISOString()),
                    "PUT",
                    e.revision,
                  ),
                )
              }
              start={(e) =>
                run(() =>
                  api("time_entries", {
                    title: e.title,
                    kind: e.kind || "work",
                    autonomy: e.autonomy ?? null,
                    project: e.project ?? null,
                    task: e.task ?? null,
                    goal: e.goal ?? null,
                    course: e.course ?? null,
                    skill: e.skill ?? null,
                    starts: new Date().toISOString(),
                    ends: null,
                  }),
                )
              }
            />
          ) : view === "discover" ? (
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
          ) : view === "money" ? (
            <Money
              data={data}
              tab={tab}
              go={turn}
              compose={note}
              form={write}
              busy={busy}
              selected={entry}
              explore={explore}
              post={() => launch({ kind: "journal" })}
              refresh={() => void run()}
              owe={debt}
              pay={(body) => void run(() => api("movements", body))}
              undo={(m) => discard("movements", m)}
              settle={(p, day, cents, skip) =>
                void run(() =>
                  api(
                    "plans/" + p.id + "/occurrences/" + day,
                    { cents, skip },
                    "PUT",
                  ),
                )
              }
              begin={(steps) =>
                void run(async () => {
                  for (const { path, body } of steps) await api(path, body);
                })
              }
            />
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
                      manage={() => write({ kind: "projects", item: project })}
                    />
                  )}
                  {view === "all" && (
                    <TaskFilters data={data} value={narrow} change={refine} />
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
      <button
        className="fab"
        aria-label="Crear"
        title="Crear (C)"
        onClick={() => raise(true)}
      >
        <Plus />
      </button>
      <Dock
        view={view}
        select={select}
        menu={() => collapse(!compact)}
        open={compact}
        create={() => raise(true)}
        alerts={alerts}
      />
      {sheet && <CreateSheet items={quick} close={() => raise(false)} />}
      {owing && (
        <DebtForm
          form={owing}
          busy={busy}
          error={error}
          used={
            !!owing.item &&
            [...data.movements, ...data.plans].some(
              (m) =>
                m.account === owing.item!.id || m.target === owing.item!.id,
            )
          }
          close={() => owe(null)}
          remove={() => discard("accounts", owing.item!)}
          submit={(values) =>
            void run(async () => {
              const { item } = owing;
              await api(
                item ? "accounts/" + item.id : "accounts",
                values,
                item ? "PUT" : "POST",
                item?.revision,
              );
              owe(null);
              visit({ id: "", kind: "debts" });
            })
          }
        />
      )}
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
      {form && (
        <RecordForm
          key={form.kind + (form.item?.id ?? "")}
          form={form}
          data={data}
          busy={busy}
          error={error}
          close={() => compose(null)}
          submit={(values) => submit(form, values)}
          remove={() => discard(form.kind, form.item!)}
          extra={
            form.kind === "reviews" ? (
              <small>{reviewTitle(form)}</small>
            ) : form.item &&
              ["goals", "courses", "skills", "projects"].includes(form.kind) ? (
              <button
                type="button"
                onClick={() => {
                  compose(null);
                  explore(String(form.item!.id));
                }}
              >
                Ver en el grafo
              </button>
            ) : undefined
          }
        />
      )}
      {cash && (
        <MoneyForm
          key={cash.kind + (cash.item?.id ?? "")}
          form={cash}
          data={data}
          busy={busy}
          error={error}
          close={() => register(null)}
          remove={() => discard(cash.kind, cash.item!)}
          submit={(values, another) =>
            run(async () => {
              const { item, kind } = cash;
              await api(
                item ? kind + "/" + item.id : kind,
                values,
                item ? "PUT" : "POST",
                item?.revision,
              );
              if (!another) register(null);
            })
          }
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
          remove={() => discard(record.kind, record.item!)}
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
        remove={(t) => discard("tasks", t)}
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
