import { useState } from "react";
import {
  CalendarDays,
  CalendarRange,
  SquareCheckBig,
  Target,
} from "lucide-react";
import type { Data } from "./model";
import { today } from "./model";
import { eventsOn, range, show } from "./dates";
import { isLate, openTasks } from "./metrics";
import type { Point } from "./network";

export function Upcoming({
  data,
  visit,
}: {
  data: Data;
  visit: (p: Pick<Point, "id" | "kind">) => void;
}) {
  const [span, extend] = useState(14);
  const now = today();
  const late = openTasks(data).filter((t) => isLate(t, now));
  const task = (t: Data["tasks"][number], note: string) => (
    <button
      className="stack"
      key={"t" + t.id}
      onClick={() => visit({ id: t.id!, kind: "tasks" })}
    >
      <span className="line">
        <SquareCheckBig />
        {t.title}
      </span>
      <small>
        {[note, data.projects.find((p) => p.id === t.project)?.name]
          .filter(Boolean)
          .join(" · ")}
      </small>
    </button>
  );
  const days = range(now, span)
    .map((day) => ({
      day,
      events: eventsOn(data.events, day),
      planned: openTasks(data).filter((t) => t.day === day && !isLate(t, now)),
      due: openTasks(data).filter((t) => t.due === day && t.day !== day),
      goals: data.goals.filter((g) => g.state === "active" && g.due === day),
    }))
    .filter(
      (d) => d.events.length + d.planned.length + d.due.length + d.goals.length,
    );
  return (
    <div className="agenda">
      {late.length > 0 && (
        <section className="late">
          <h3>Vencidas · {late.length}</h3>
          {late.map((t) =>
            task(
              t,
              t.due && t.due < now
                ? "Venció el " + show(t.due)
                : "Planificada para el " + show(t.day!),
            ),
          )}
        </section>
      )}
      {days.map((d) => (
        <section key={d.day}>
          <h3>
            {d.day === now ? "Hoy · " : ""}
            {show(d.day, { weekday: "long", month: "long" })}
          </h3>
          {d.events.map((e) => (
            <button
              className="stack"
              key={e.id}
              onClick={() => visit({ id: e.id, kind: "events" })}
            >
              <span className="line">
                <CalendarDays />
                {e.title}
              </span>
              <small>
                {e.starts} – {e.ends}
              </small>
            </button>
          ))}
          {d.planned.map((t) =>
            task(t, t.due === d.day ? "Planificada y vence" : "Planificada"),
          )}
          {d.due.map((t) => task(t, "Fecha límite"))}
          {d.goals.map((g) => (
            <button
              className="stack"
              key={g.id}
              onClick={() => visit({ id: g.id, kind: "goals" })}
            >
              <span className="line">
                <Target />
                {g.title}
              </span>
              <small>Fecha del objetivo</small>
            </button>
          ))}
        </section>
      ))}
      {!days.length && !late.length && (
        <div className="empty">
          <CalendarRange />
          <h3>Nada en los próximos {span} días</h3>
          Las tareas con fecha y los eventos aparecerán aquí.
        </div>
      )}
      <button onClick={() => extend(span + 30)}>Ver 30 días más</button>
    </div>
  );
}
