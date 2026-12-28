import { useState } from "react";
import { Plus, Target, ChevronLeft, ChevronRight } from "lucide-react";
import type { Data, Goal } from "./model";
import { today } from "./model";
import type { FormState } from "./form";
import { goalProgress } from "./metrics";
import { goalStates } from "./labels";
import { show } from "./dates";

export function Meter({
  value,
  label,
}: {
  value: number | null;
  label: string;
}) {
  return value === null ? (
    <small>Sin medición</small>
  ) : (
    <span className="meter">
      <progress max={100} value={value} aria-label={"Avance de " + label} />
      <small>{value} %</small>
    </span>
  );
}
const format = (n: number) => n.toLocaleString("es-EC");
export function Goals({
  data,
  form,
  select,
}: {
  data: Data;
  form: (f: FormState) => void;
  select: (id: string) => void;
}) {
  const [year, set] = useState(() => {
    const now = Number(today().slice(0, 4));
    const later = data.goals.map((g) => g.year).filter((y) => y >= now);
    return later.length ? Math.min(...later) : now;
  });
  const goals = data.goals.filter((g) => g.year === year);
  const areas = Array.from(new Set(goals.map((g) => g.area))).sort((a, b) =>
    a ? (b ? a.localeCompare(b) : -1) : 1,
  );
  function card(g: Goal) {
    const projects = data.projects.filter((p) => p.goal === g.id);
    const tasks = data.tasks.filter((t) => t.goal === g.id);
    return (
      <div className="goal" key={g.id} data-state={g.state}>
        <button
          className="goalTitle"
          onClick={() => form({ kind: "goals", item: g })}
        >
          <b>{g.title}</b>
          {g.state !== "active" && (
            <small className="tag">{goalStates[g.state]}</small>
          )}
        </button>
        {g.why && <p>{g.why}</p>}
        <Meter value={goalProgress(g)} label={g.title} />
        {g.results.map((r, i) => (
          <small key={i} className="resultRow">
            <span>{r.title}</span>
            <span>
              {format(r.current)} → {format(r.target)} {r.unit}
            </span>
          </small>
        ))}
        <div className="line links">
          {g.due && <small>Hasta {show(g.due, { year: "numeric" })}</small>}
          {projects.map((p) => (
            <button key={p.id} onClick={() => select(p.id)}>
              {p.name}
            </button>
          ))}
          {tasks.length > 0 && (
            <small>
              {tasks.filter((t) => t.state === "done").length} de {tasks.length}{" "}
              tareas
            </small>
          )}
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="line switcher">
        <button aria-label="Ciclo anterior" onClick={() => set(year - 1)}>
          <ChevronLeft />
        </button>
        <h2>{year}</h2>
        <button aria-label="Ciclo siguiente" onClick={() => set(year + 1)}>
          <ChevronRight />
        </button>
        <button onClick={() => form({ kind: "goals", preset: { year } })}>
          <Plus />
          Objetivo en {year}
        </button>
      </div>
      {areas.map((a) => (
        <div key={a} className="group">
          <h3>{a || "Sin área"}</h3>
          <div className="cards">
            {goals.filter((g) => g.area === a).map(card)}
          </div>
        </div>
      ))}
      {!goals.length && (
        <div className="empty">
          <Target />
          <h3>Sin objetivos para {year}</h3>
          Define qué quieres lograr y cómo lo vas a medir.
        </div>
      )}
    </>
  );
}
