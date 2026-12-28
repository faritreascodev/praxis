import { lazy, Suspense, useEffect, useState } from "react";
import {
  Pin,
  Pencil,
  ArrowUpRight,
  Link2,
  ListPlus,
  BookOpen,
} from "lucide-react";
import { Data, Note, Task } from "./model";
import type { Editor } from "./records";
const Markdown = lazy(() => import("react-markdown"));
export default function Notes({
  data,
  id,
  select,
  edit,
  action,
  open,
}: {
  data: Data;
  id: string;
  select: (id: string) => void;
  edit: (e: Editor) => void;
  action: (n: Note) => void;
  open: (t: Task) => void;
}) {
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
          </div>
          <div className="prose">
            <Suspense fallback={<p>{current.body}</p>}>
              <Markdown
                skipHtml
                disallowedElements={["img"]}
                components={{
                  a: ({ href, children }) =>
                    href && /^https?:\/\//i.test(href) ? (
                      <a href={href} rel="noreferrer noopener" target="_blank">
                        {children}
                      </a>
                    ) : (
                      <span>{children}</span>
                    ),
                }}
              >
                {current.body}
              </Markdown>
            </Suspense>
          </div>
          <h4>
            <Link2 />
            Conexiones
          </h4>
          {!related.length && (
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
