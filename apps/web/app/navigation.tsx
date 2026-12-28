import { Installation } from "./installation";
import { Plus, Folder, Moon, LogOut } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import type { PageInfo } from "./pages";
import { api, Data } from "./model";
export function Navigation({
  brand,
  pages,
  alerts,
  view,
  select,
  open,
  data,
  dark,
  theme,
  fail,
}: {
  brand: ReactNode;
  pages: PageInfo[];
  alerts: number;
  view: string;
  select: (id: string) => void;
  open: (t: null) => void;
  data: Data;
  dark: boolean;
  theme: (dark: boolean) => void;
  fail: (s: string) => void;
}) {
  const { projects } = data;
  const groups = Array.from(new Set(pages.map((p) => p.group)));
  const finished = projects.filter((p) => p.state === "done");
  const link = (p: Data["projects"][number]) => (
    <button
      key={p.id}
      aria-current={view === p.id}
      onClick={() => select(p.id)}
    >
      <Folder />
      {p.name}
    </button>
  );
  return (
    <aside>
      {brand}
      {groups.map((group) => (
        <Fragment key={group}>
          <div className="cap">{group}</div>
          {pages
            .filter((p) => p.group === group)
            .map(({ id, name, Icon }) => (
              <button
                key={id}
                aria-current={view === id}
                onClick={() => select(id)}
              >
                <Icon />
                {name}
                {id === "home" && alerts > 0 && (
                  <b className="badge" aria-label={alerts + " avisos"}>
                    {alerts}
                  </b>
                )}
              </button>
            ))}
        </Fragment>
      ))}
      <div className="cap">
        Proyectos
        <button aria-label="Nuevo proyecto" onClick={() => open(null)}>
          <Plus />
        </button>
      </div>
      {projects.filter((p) => p.state !== "done").map(link)}
      {finished.length > 0 && (
        <details>
          <summary>Terminados · {finished.length}</summary>
          {finished.map(link)}
        </details>
      )}
      <footer>
        {process.env.NODE_ENV === "production" && <Installation />}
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
          onClick={async () => {
            try {
              await api("logout", {});
              location.reload();
            } catch (e) {
              fail((e as Error).message);
            }
          }}
        >
          <LogOut />
          Cerrar sesión
        </button>
      </footer>
    </aside>
  );
}
