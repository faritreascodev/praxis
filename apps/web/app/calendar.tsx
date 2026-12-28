import { useState } from "react";
import { addDays, eventsOn, range, show, weekStart } from "./dates";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Data, Task, today } from "./model";
import type { Editor } from "./records";
export function Agenda({
  day,
  data,
  edit,
}: {
  day: string;
  data: Data;
  edit: (e: Editor) => void;
}) {
  return eventsOn(data.events, day).map((e) => (
    <button
      className="slot"
      key={e.id}
      onClick={() => edit({ kind: "events", item: e })}
    >
      <small>
        {e.starts} – {e.ends}
      </small>
      {e.title}
    </button>
  ));
}
export function Calendar({
  data,
  open,
  edit,
}: {
  data: Data;
  open: (t: Task) => void;
  edit: (e: Editor) => void;
}) {
  const [day, set] = useState(today);
  const date = new Date(day + "T12:00:00"),
    year = date.getFullYear(),
    month = date.getMonth();
  const first = new Date(year, month, 1);
  const iso = (n: number, m = month) =>
    new Date(Date.UTC(year, m, n)).toISOString().slice(0, 10);
  const [mode, look] = useState<"month" | "week">("month");
  const tasks = data.tasks.filter((t) => t.day === day);
  const due = data.tasks.filter((t) => t.due === day && t.day !== day);
  const grid = iso(1 - ((first.getDay() + 6) % 7));
  const visible = mode === "month" ? range(grid, 42) : range(weekStart(day), 7);
  const step = (n: number) =>
    set(mode === "month" ? iso(1, month + n) : addDays(day, 7 * n));
  const counts = new Map<string, number>();
  for (const t of data.tasks)
    for (const d of new Set([t.day, t.due]))
      if (d) counts.set(d, 1 + (counts.get(d) || 0));
  for (const d of visible) {
    const n = eventsOn(data.events, d).length;
    if (n) counts.set(d, n + (counts.get(d) || 0));
  }
  return (
    <div className="calendar">
      <div>
        <div className="line">
          <h2>
            {date.toLocaleDateString("es", { month: "long", year: "numeric" })}
          </h2>
          <button
            aria-pressed={mode === "week"}
            onClick={() => look(mode === "week" ? "month" : "week")}
          >
            Semana
          </button>
          <button onClick={() => set(today())}>Hoy</button>
          {[-1, 1].map((i) => (
            <button
              key={i}
              aria-label={
                (mode === "month" ? "Mes " : "Semana ") +
                (i === 1 ? "siguiente" : "anterior")
              }
              onClick={() => step(i)}
            >
              {i === 1 ? <ChevronRight /> : <ChevronLeft />}
            </button>
          ))}
        </div>
        {mode === "week" ? (
          <div className="weekView">
            {visible.map((d) => (
              <section key={d} aria-current={d === day}>
                <button aria-label={d} onClick={() => set(d)}>
                  {show(d, { weekday: "short", month: undefined })}
                </button>
                <Agenda data={data} day={d} edit={edit} />
                {data.tasks
                  .filter((t) => t.day === d)
                  .map((t) => (
                    <button
                      key={t.id}
                      className={"chip " + t.state}
                      onClick={() => open(t)}
                    >
                      {t.title}
                    </button>
                  ))}
              </section>
            ))}
          </div>
        ) : (
          <div className="dates">
            {"LMXJVSD".split("").map((x) => (
              <small key={x}>{x}</small>
            ))}
            {visible.map((key) => {
              return (
                <button
                  key={key}
                  aria-label={key}
                  aria-current={key === day}
                  className={key.slice(0, 7) !== day.slice(0, 7) ? "faint" : ""}
                  onClick={() => set(key)}
                >
                  {Number(key.slice(-2))}
                  {counts.has(key) && <b>{counts.get(key)}</b>}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="paper">
        <h3>
          {date.toLocaleDateString("es", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </h3>
        <Agenda data={data} day={day} edit={edit} />
        {tasks.map((t) => (
          <button key={t.id} className={t.state} onClick={() => open(t)}>
            {t.title}
          </button>
        ))}
        {due.map((t) => (
          <button key={t.id} className={t.state} onClick={() => open(t)}>
            Vence · {t.title}
          </button>
        ))}
        {!counts.has(day) && <small>Sin actividades programadas</small>}
        <button onClick={() => edit({ kind: "events", day })}>
          <Plus />
          Evento en esta fecha
        </button>
        <button
          onClick={() => open({ title: "", project: null, state: "todo", day })}
        >
          <Plus />
          Planificar tarea
        </button>
      </div>
    </div>
  );
}
