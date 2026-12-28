import { Installation } from "./installation";
import {
  Plus,
  Folder,
  Moon,
  LogOut,
  Download,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { api, Data } from "./model";
export function Navigation({
  brand,
  pages,
  view,
  select,
  open,
  data,
  dark,
  theme,
  fail,
}: {
  brand: ReactNode;
  pages: { id: string; name: string; Icon: LucideIcon }[];
  view: string;
  select: (id: string) => void;
  open: (t: null) => void;
  data: Data;
  dark: boolean;
  theme: (dark: boolean) => void;
  fail: (s: string) => void;
}) {
  const { projects } = data;
  return (
    <aside>
      {brand}
      <div className="cap">Espacio personal</div>
      {pages.map(({ id, name, Icon }) => (
        <button key={id} aria-current={view === id} onClick={() => select(id)}>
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
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob(
                [
                  JSON.stringify({
                    ...data,
                    owner: undefined,
                    expires: undefined,
                  }),
                ],
                { type: "application/json" },
              ),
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
