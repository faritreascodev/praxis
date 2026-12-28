"use client";
import { useEffect, useState, useRef } from "react";
import {
  Layers,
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
const pages = [
  { id: "day", name: "Mi día", Icon: Sun },
  { id: "inbox", name: "Bandeja de entrada", Icon: Inbox },
  { id: "all", name: "Tareas", Icon: SquareCheckBig },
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
    [q, search] = useState(""),
    [dark, theme] = useState(false),
    [compact, collapse] = useState(false);
  const [draft, edit] = useState<Task | null>(null),
    [date, change] = useState(today);
  const dialog = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLInputElement>(null);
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
    function keys(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", keys);
    const timer = setInterval(() => change(today()), 30000);
    return () => {
      window.removeEventListener("keydown", keys);
      clearInterval(timer);
    };
  }, []);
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
  const project = projects.find((p) => p.id === view);
  const title = project?.name || pages.find((p) => p.id === view)?.name;
  const list = tasks.filter((t) =>
    q
      ? t.title.toLowerCase().includes(q.toLowerCase())
      : view === "day"
        ? t.day === date
        : view === "all" ||
          (view === "inbox" ? t.state === "inbox" : t.project === view),
  );
  function select(id: string) {
    go(id);
    search("");
    if (window.innerWidth < 761) collapse(false);
  }
  function open(t: Task | null) {
    fail("");
    edit(t);
    dialog.current?.showModal();
  }
  function save({ id, title, day, state, project }: Task) {
    run(() =>
      api(
        id ? "tasks/" + id : "tasks",
        { title, day, state, project },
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
          <a
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(data))
            }
            download="praxis.json"
          >
            <Download />
            Exportar tareas y proyectos
          </a>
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
          <Search />
          <input
            ref={input}
            placeholder="Buscar tareas   Ctrl K"
            aria-label="Buscar tareas"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <button className="primary" onClick={() => open(create())}>
            <Plus />
            Nueva tarea
          </button>
        </header>
        <div className="content" aria-busy={busy}>
          <small>
            {new Intl.DateTimeFormat("es", { dateStyle: "full" }).format(
              new Date(),
            )}
          </small>
          <div className="line">
            <h1>{q ? "Resultados" : title}</h1>
            <button aria-pressed={!board} onClick={() => toggle(false)}>
              <List />
              Lista
            </button>
            <button aria-pressed={board} onClick={() => toggle(true)}>
              <Columns3 />
              Kanban
            </button>
          </div>
          {warning}
          {!q && (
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
          )}
          <Board
            tasks={list}
            projects={projects}
            board={board}
            edit={open}
            save={save}
          />
        </div>
      </main>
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
                  required
                  maxLength={240}
                  value={draft.title}
                  onChange={(e) => edit({ ...draft, title: e.target.value })}
                />
              </label>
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
              <input name="name" required maxLength={80} />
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
