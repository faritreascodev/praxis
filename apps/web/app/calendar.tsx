import { useState } from "react";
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
  return data.events
    .filter((e) => e.day === day)
    .map((e) => (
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
  const tasks = data.tasks.filter((t) => t.day === day);
  const counts = new Map<string, number>();
  for (const t of [...data.tasks, ...data.events])
    if (t.day) counts.set(t.day, 1 + (counts.get(t.day) || 0));
  return (
    <div className="calendar">
      <div>
        <div className="line">
          <h2>
            {date.toLocaleDateString("es", { month: "long", year: "numeric" })}
          </h2>
          <button onClick={() => set(today())}>Hoy</button>
          {[-1, 1].map((i) => (
            <button
              key={i}
              aria-label={i === 1 ? "Mes siguiente" : "Mes anterior"}
              onClick={() => set(iso(1, month + i))}
            >
              {i === 1 ? <ChevronRight /> : <ChevronLeft />}
            </button>
          ))}
        </div>
        <div className="dates">
          {"LMXJVSD".split("").map((x) => (
            <small key={x}>{x}</small>
          ))}
          {Array.from({ length: 42 }, (_, i) => {
            const key = iso(i + 1 - ((first.getDay() + 6) % 7));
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
