import { useState } from "react";
import {
  CalendarDays,
  CalendarRange,
  Landmark,
  SquareCheckBig,
  Target,
} from "lucide-react";
import type { Data } from "./model";
import { today } from "./model";
import { addDays, eventsOn, range, show } from "./dates";
import { isLate, openTasks } from "./metrics";
import { dueInstallments, flows, pendingDates } from "./finance";
import { money } from "./ledger";

export function Upcoming({
  data,
  visit,
}: {
  data: Data;
  visit: (p: { id: string; kind: string }) => void;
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
  const end = addDays(now, span - 1);
  const series = data.plans.map((plan) => ({
    plan,
    dates: pendingDates(plan, end),
  }));
  const owed = dueInstallments(data, end);
  const payment = (x: (typeof owed)[number], late = false) => (
    <button
      className="stack"
      key={"i" + x.debt.id + x.n}
      onClick={() => visit({ id: x.debt.id, kind: "debts" })}
    >
      <span className="line">
        <Landmark />
        {x.debt.title}
      </span>
      <small>
        {[
          x.debt.kind === "loan" ? "Por pagar" : "Por cobrar",
          x.n ? "Cuota " + x.n : "",
          money(x.cents),
          late ? "Venció el " + show(x.day) : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </small>
    </button>
  );
  const overdue = owed.filter((x) => x.day < now);
  const days = range(now, span)
    .map((day) => ({
      day,
      events: eventsOn(data.events, day),
      planned: openTasks(data).filter((t) => t.day === day && !isLate(t, now)),
      due: openTasks(data).filter((t) => t.due === day && t.day !== day),
      goals: data.goals.filter((g) => g.state === "active" && g.due === day),
      owed: owed.filter((x) => x.day === day),
      money: series.filter((s) => s.dates.includes(day)).map((s) => s.plan),
    }))
    .filter(
      (d) =>
        d.events.length +
        d.planned.length +
        d.due.length +
        d.goals.length +
        d.owed.length +
        d.money.length,
    );
  return (
    <div className="agenda">
      {late.length + overdue.length > 0 && (
        <section className="late">
          <h3>Vencidas · {late.length + overdue.length}</h3>
          {overdue.map((x) => payment(x, true))}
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
          {d.owed.map((x) => payment(x))}
          {d.money.map((p) => (
            <button
              className="stack"
              key={"m" + p.id}
              onClick={() => visit({ id: p.id, kind: "plans" })}
            >
              <span className="line">
                <Landmark />
                {p.title}
              </span>
              <small>
                {flows[p.kind]} · {money(p.cents)}
              </small>
            </button>
          ))}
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
      {!days.length && !late.length && !overdue.length && (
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
