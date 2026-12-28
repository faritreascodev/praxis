import { useConnection } from "./offline/panel";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  Network as GraphIcon,
  Pin,
  Pencil,
  ArrowUpRight,
  Link2,
  ListPlus,
  BookOpen,
} from "lucide-react";
import type { Network, Point } from "./network";
import { Data, Note, Task } from "./model";
import type { Editor } from "./records";
import { NoteBody } from "./note-body";
import { History } from "lucide-react";
const Versions = lazy(() => import("./history"));
export default function Notes({
  accept,
  explore,
  net,
  visit,
  data,
  id,
  select,
  edit,
  action,
  open,
}: {
  accept: (note: Note) => void;
  explore: (id: string) => void;
  net: Network;
  visit: (p: Point) => void;
  data: Data;
  id: string;
  select: (id: string) => void;
  edit: (e: Editor) => void;
  action: (n: Note) => void;
  open: (t: Task) => void;
}) {
  const connection = useConnection();
  const [history, showHistory] = useState(false);
  const [book, filter] = useState(""),
    [q, search] = useState("");
  useEffect(() => {
    filter("");
    search("");
  }, [id]);
  const visible = data.notes.filter(
    (n) =>
      (!book || book === n.notebook) &&
      [n.title, n.body].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const current = visible.find((n) => n.id === id) || visible[0];
  const related = data.notes.filter(
    (n) => current?.links.includes(n.id) || n.links.includes(current?.id),
  );
  return (
    <div className="library">
      <div className="catalog">
        <select
          aria-label="Filtrar cuaderno"
          value={book}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Todos los cuadernos</option>
          {[...new Set(data.notes.map((n) => n.notebook))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <input
          type="search"
          placeholder="Buscar texto o #etiqueta"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {visible.map((n) => (
          <button
            key={n.id}
            aria-current={n === current}
            onClick={() => select(n.id)}
          >
            {n.pinned && <Pin />}
            <span>
              {n.title}
              <small>{n.notebook}</small>
            </span>
          </button>
        ))}
      </div>
      {current ? (
        <div className="paper" key={current.id}>
          <small>
            <BookOpen />
            {current.notebook} ·{" "}
            {new Date(current.updated).toLocaleDateString("es")}{" "}
            {data.projects.find((p) => p.id === current.project)?.name}
          </small>
          <h2>{current.title}</h2>
          <div className="line">
            <button onClick={() => edit({ kind: "notes", item: current })}>
              <Pencil />
              Editar
            </button>
            <button onClick={() => action(current)}>
              <ListPlus />
              Crear tarea
            </button>
            <button onClick={() => explore(current.id)}>
              <GraphIcon />
              Ver grafo
            </button>
            <button
              disabled={!!connection.pending || connection.offline}
              title={
                connection.offline || connection.pending
                  ? "Conecta y sincroniza para ver las versiones"
                  : "Historial de versiones"
              }
              onClick={() => showHistory(true)}
            >
              <History />
              Historial
            </button>
          </div>
          <NoteBody body={current.body} />
          {history && (
            <Suspense fallback={<small>Abriendo historial…</small>}>
              <Versions
                note={current}
                data={data}
                close={() => showHistory(false)}
                accept={(n) => {
                  showHistory(false);
                  filter("");
                  search("");
                  accept(n);
                }}
              />
            </Suspense>
          )}
          <h4>
            <Link2 />
            Conexiones
          </h4>
          {net.adjacent
            .get(current.id)
            ?.filter((x) => x.edge.manual)
            .map(({ point, edge }) => (
              <button key={point.id} onClick={() => visit(point)}>
                <Link2 />
                {point.title}
                <small>{edge.label}</small>
              </button>
            ))}
          {!net.adjacent.get(current.id)?.length && (
            <small>
              En Editar, vincula otra nota para navegar entre ambas.
            </small>
          )}
          {related.map((n) => (
            <button
              key={n.id}
              onClick={() => {
                filter("");
                search("");
                select(n.id);
              }}
            >
              <ArrowUpRight />
              {n.title}
              <small>
                {n.links.includes(current.id) ? "Menciona esta nota" : "Enlace"}
              </small>
            </button>
          ))}
          {data.tasks
            .filter((t) => t.note === current.id)
            .map((t) => (
              <button key={t.id} onClick={() => open(t)}>
                <ListPlus />
                {t.title}
              </button>
            ))}
        </div>
      ) : (
        <div className="empty">
          <BookOpen />
          <h3>{data.notes.length ? "Sin resultados" : "Tu primera nota"}</h3>
          Guarda una idea con N y conéctala con un proyecto.
        </div>
      )}
    </div>
  );
}
