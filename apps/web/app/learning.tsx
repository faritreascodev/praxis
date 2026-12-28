import { useState } from "react";
import { BadgeCheck, BookOpen, ExternalLink, FileUp, Plus } from "lucide-react";
import type { Course, Data, Skill } from "./model";
import type { FormState } from "./form";
import { fold } from "./network";
import { levels, skillEvidence, spent } from "./metrics";
import { autonomies, courseKinds, courseStates } from "./labels";
import { duration, show } from "./dates";
import { Meter } from "./goals";
import { CourseImport } from "./course-import";

export function Learning({
  data,
  form,
  done,
}: {
  data: Data;
  form: (f: FormState) => void;
  done: () => void;
}) {
  const [tab, go] = useState<"library" | "skills">("library"),
    [importing, open] = useState(false);
  return (
    <>
      <div className="line switcher">
        <button aria-pressed={tab === "library"} onClick={() => go("library")}>
          <BookOpen />
          Biblioteca
        </button>
        <button aria-pressed={tab === "skills"} onClick={() => go("skills")}>
          <BadgeCheck />
          Competencias
        </button>
        {tab === "library" ? (
          <button onClick={() => open(true)}>
            <FileUp />
            Importar CSV
          </button>
        ) : (
          <button onClick={() => form({ kind: "skills" })}>
            <Plus />
            Competencia
          </button>
        )}
      </div>
      {tab === "library" ? (
        <Library data={data} form={form} />
      ) : (
        <Skills data={data} form={form} />
      )}
      {importing && (
        <CourseImport
          courses={data.courses}
          close={() => open(false)}
          done={done}
        />
      )}
    </>
  );
}
function Library({ data, form }: { data: Data; form: (f: FormState) => void }) {
  const [q, search] = useState(""),
    [state, filter] = useState(""),
    [kind, narrow] = useState(""),
    [limit, more] = useState(60);
  const list = data.courses.filter(
    (c) =>
      (!state ||
        (state === "wishlist" ? c.ownership === state : c.state === state)) &&
      (!kind || c.kind === kind) &&
      fold([c.title, c.author, c.platform].join(" ")).includes(fold(q)),
  );
  const time = new Map<string, number>();
  for (const e of data.time_entries)
    if (e.course && e.ends)
      time.set(e.course, (time.get(e.course) || 0) + spent(e));
  const row = (c: Course) => (
    <div className="row" key={c.id}>
      <button
        className="detail"
        onClick={() => form({ kind: "courses", item: c })}
      >
        <span>{c.title}</span>
        <small>
          {[
            courseKinds[c.kind],
            c.author,
            c.platform,
            c.ownership === "wishlist" ? "Lista de deseos" : "",
            time.has(c.id) ? duration(time.get(c.id)!) : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </button>
      <small className="tag">{courseStates[c.state]}</small>
      {c.progress === null ? (
        <small className="unknown">Avance sin confirmar</small>
      ) : (
        <Meter value={c.progress} label={c.title} />
      )}
      {c.url && (
        <a
          href={c.url}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={"Abrir " + c.title}
        >
          <ExternalLink />
        </a>
      )}
    </div>
  );
  return (
    <>
      <div className="filters">
        <input
          type="search"
          aria-label="Buscar en la biblioteca"
          placeholder="Título, autor o plataforma…"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Filtrar por estado"
          value={state}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Todos los estados</option>
          {Object.entries(courseStates).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
          <option value="wishlist">Lista de deseos</option>
        </select>
        <select
          aria-label="Filtrar por tipo"
          value={kind}
          onChange={(e) => narrow(e.target.value)}
        >
          <option value="">Todos los tipos</option>
          {Object.entries(courseKinds).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <small>
        {list.length} de {data.courses.length} recursos
      </small>
      {list.slice(0, limit).map(row)}
      {list.length > limit && (
        <button onClick={() => more(limit + 60)}>Mostrar más</button>
      )}
      {!data.courses.length && (
        <div className="empty">
          <BookOpen />
          <h3>Tu biblioteca está vacía</h3>
          Añade cursos, libros o documentación, o importa una lista en CSV.
        </div>
      )}
    </>
  );
}
function Skills({ data, form }: { data: Data; form: (f: FormState) => void }) {
  function card(s: Skill) {
    const proof = skillEvidence(data, s);
    const level = proof[0]?.level;
    return (
      <div className="goal" key={s.id}>
        <button
          className="goalTitle"
          onClick={() => form({ kind: "skills", item: s })}
        >
          <b>{s.title}</b>
          {s.area && <small>{s.area}</small>}
        </button>
        <div
          className="levels"
          role="img"
          aria-label={
            level === undefined ? "Sin evaluar" : "Nivel " + level + " de 5"
          }
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <i key={n} data-on={level !== undefined && n <= level} />
          ))}
        </div>
        <small>
          {level === undefined
            ? "Sin evaluar. Registra una evidencia para fijar el nivel."
            : level + " · " + levels[level]}
        </small>
        {proof.slice(0, 4).map((e) => (
          <button
            key={e.id}
            className="proof"
            onClick={() => form({ kind: "evidence", item: e })}
          >
            <span>{e.title}</span>
            <small>
              {show(e.day, { year: "numeric" })} · nivel {e.level} ·{" "}
              {autonomies[e.autonomy]}
            </small>
          </button>
        ))}
        {proof.length > 4 && <small>{proof.length - 4} anteriores</small>}
        <button
          onClick={() => form({ kind: "evidence", preset: { skill: s.id } })}
        >
          <Plus />
          Evidencia
        </button>
      </div>
    );
  }
  return (
    <>
      <p className="lead">
        Terminar un curso no cambia el nivel. Lo fija la evidencia más reciente
        de algo que hayas hecho.
      </p>
      <div className="cards">{data.skills.map(card)}</div>
      {!data.skills.length && (
        <div className="empty">
          <BadgeCheck />
          <h3>Sin competencias registradas</h3>
          Añade una y demuestra tu nivel con prácticas reales.
        </div>
      )}
    </>
  );
}
