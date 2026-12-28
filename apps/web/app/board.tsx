import {
  Check,
  Circle,
  CalendarDays,
  Flag,
  ListChecks,
  Repeat2,
} from "lucide-react";
import { states, State, Task, Data, today } from "./model";
import { show } from "./dates";
export default function Board({
  tasks,
  projects,
  board,
  edit,
  save,
}: {
  tasks: Task[];
  projects: Data["projects"];
  board: boolean;
  edit: (t: Task) => void;
  save: (t: Task) => void;
}) {
  function row(t: Task) {
    return (
      <article
        key={t.id}
        draggable={board}
        onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id!)}
      >
        <button
          aria-label={t.state === "done" ? "Reabrir" : "Completar"}
          onClick={() =>
            save({ ...t, state: t.state === "done" ? "todo" : "done" })
          }
        >
          {t.state === "done" ? <Check /> : <Circle />}
        </button>
        <button className="detail" onClick={() => edit(t)}>
          <span className={t.state}>{t.title}</span>
          <small>
            <span>
              {[
                projects.find((p) => p.id === t.project)?.name,
                !board && states[t.state],
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {!!t.checks?.length && (
              <span className="count">
                <ListChecks />
                {t.checks.filter((c) => c.done).length}/{t.checks.length}
              </span>
            )}
            {t.repeat && <Repeat2 aria-label="Se repite" />}
            {!!t.priority && (
              <b className="priority">
                {t.priority === 2 ? "Urgente" : "Importante"}
              </b>
            )}
          </small>
        </button>
        {t.due && (
          <small
            className={
              t.state !== "done" && t.due < today() ? "overdue" : undefined
            }
          >
            <Flag aria-label="Vence" />
            {show(t.due)}
          </small>
        )}
        {t.day && (
          <small>
            <CalendarDays />
            {t.day.slice(5).split("-").reverse().join("/")}
          </small>
        )}
      </article>
    );
  }
  return board ? (
    <div className="board">
      {(Object.keys(states) as State[]).map((s) => {
        const list = tasks.filter((t) => t.state === s);
        return (
          <section
            key={s}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const t = tasks.find(
                (t) => t.id === e.dataTransfer.getData("text/plain"),
              );
              if (t) save({ ...t, state: s });
            }}
          >
            <h4>
              <i className={s} />
              {states[s]} · {list.length}
            </h4>
            {list.map(row)}
          </section>
        );
      })}
    </div>
  ) : tasks.length ? (
    <div>{tasks.map(row)}</div>
  ) : (
    <div className="empty">
      <Circle />
      <h3>No hay tareas aquí</h3>Agrega una tarea o cambia la búsqueda.
    </div>
  );
}
