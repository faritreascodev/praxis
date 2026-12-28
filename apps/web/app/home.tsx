import { useEffect, useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import type { Data } from "./model";
import { today } from "./model";
import {
  addDays,
  daysBetween,
  duration,
  eventsOn,
  range,
  show,
  weekStart,
} from "./dates";
import {
  goalProgress,
  habitWeek,
  isLate,
  notices,
  openTasks,
  sum,
  timeBetween,
} from "./metrics";
import { Meter } from "./goals";
import { debtOf, flowOf, forecast, inMonth, isDebt } from "./finance";
import { money } from "./ledger";
import { DayToggle, type ToggleHabit } from "./habits";

const widgets = {
  today: "Hoy",
  notices: "Avisos",
  next: "Próximos compromisos",
  goals: "Objetivos activos",
  habits: "Hábitos de hoy",
  courses: "En aprendizaje",
  projects: "Proyectos que requieren atención",
  time: "Tiempo de la semana",
  money: "Dinero",
};
type Widget = keyof typeof widgets;
export function Home({
  data,
  visit,
  go,
  toggle,
  busy,
}: {
  data: Data;
  visit: (p: { id: string; kind: string }) => void;
  go: (view: string) => void;
  toggle: ToggleHabit;
  busy: boolean;
}) {
  const [hidden, hide] = useState<Widget[]>([]),
    [editing, edit] = useState(false);
  useEffect(() => {
    try {
      hide(JSON.parse(localStorage.praxisHome || "[]"));
    } catch {
      localStorage.removeItem("praxisHome");
    }
  }, []);
  const now = today(),
    open = openTasks(data);
  const plan = open.filter((t) => t.day === now),
    agenda = eventsOn(data.events, now);
  const alerts = notices(data, now, new Date());
  const next = range(addDays(now, 1), 14)
    .flatMap((day) => eventsOn(data.events, day).map((e) => ({ day, e })))
    .slice(0, 5);
  const goals = data.goals
    .filter((g) => g.state === "active")
    .sort((a, b) => (a.due || "9").localeCompare(b.due || "9"))
    .slice(0, 6);
  const habits = data.habits.filter((h) => h.state === "active");
  const courses = data.courses.filter((c) => c.state === "doing").slice(0, 6);
  const projects = data.projects
    .filter((p) => p.state !== "done" && p.state !== "paused")
    .map((p) => ({
      p,
      late: open.filter((t) => t.project === p.id && isLate(t, now)).length,
      idle: !open.some((t) => t.project === p.id),
      ending: !!p.due && p.due <= addDays(now, 7),
    }))
    .filter((x) => x.late || x.idle || x.ending)
    .slice(0, 6);
  const from = weekStart(now);
  const week = timeBetween(data, from, addDays(from, 7)),
    last = timeBetween(data, addDays(from, -7), from);
  const year = now.slice(0, 4);
  const length = daysBetween(year + "-01-01", year + "-12-31") + 1;
  const passed = daysBetween(year + "-01-01", now) + 1;
  const cash = forecast(data, now),
    flow = flowOf(inMonth(data.movements, now.slice(0, 7)));
  const owes = data.accounts
    .filter((a) => a.kind === "loan" && a.state === "active")
    .reduce((n, a) => n + debtOf(data, a).left, 0);
  const item = (id: string, kind: string, title: string, text: ReactNode) => (
    <button
      className="stack"
      key={kind + id + String(text)}
      onClick={() => visit({ id, kind })}
    >
      {title}
      <small>{text}</small>
    </button>
  );
  const none = (text: string, view: string, action: string) => (
    <p className="lead">
      {text}{" "}
      <button className="inline" onClick={() => go(view)}>
        {action}
      </button>
    </p>
  );
  const content: Record<Widget, ReactNode> = {
    today:
      plan.length || agenda.length ? (
        <>
          {agenda.map((e) =>
            item(e.id, "events", e.title, e.starts + " – " + e.ends),
          )}
          {plan.map((t) =>
            item(
              t.id!,
              "tasks",
              t.title,
              data.projects.find((p) => p.id === t.project)?.name || "Tarea",
            ),
          )}
        </>
      ) : (
        none("Nada planificado para hoy.", "inbox", "Revisar la bandeja")
      ),
    notices: alerts.length ? (
      <>
        {alerts.slice(0, 6).map((n) => item(n.id, n.kind, n.title, n.text))}
        {alerts.length > 6 && (
          <button onClick={() => go("upcoming")}>
            Ver los {alerts.length}
          </button>
        )}
      </>
    ) : (
      <p className="lead">Sin vencimientos ni avisos.</p>
    ),
    next: next.length
      ? next.map(({ day, e }) =>
          item(
            e.id,
            "events",
            e.title,
            show(day, { weekday: "short" }) + " · " + e.starts,
          ),
        )
      : none("Sin eventos en dos semanas.", "calendar", "Abrir calendario"),
    goals: goals.length
      ? goals.map((g) => (
          <button
            className="stack"
            key={g.id}
            onClick={() => visit({ id: g.id, kind: "goals" })}
          >
            {g.title}
            <Meter value={goalProgress(g)} label={g.title} />
          </button>
        ))
      : none("Aún no hay objetivos activos.", "goals", "Definir uno"),
    habits: habits.length
      ? habits.map((h) => (
          <div className="row" key={h.id}>
            <span className="detail">
              {h.title}
              <small>
                {habitWeek(h.days, now)} de {h.per_week} esta semana
              </small>
            </span>
            <DayToggle habit={h} day={now} toggle={toggle} busy={busy} />
          </div>
        ))
      : none("Sin hábitos activos.", "habits", "Crear uno"),
    courses: courses.length
      ? courses.map((c) => (
          <button
            className="stack"
            key={c.id}
            onClick={() => visit({ id: c.id, kind: "courses" })}
          >
            {c.title}
            <Meter value={c.progress} label={c.title} />
          </button>
        ))
      : none("Nada en progreso.", "learning", "Abrir biblioteca"),
    projects: projects.length ? (
      projects.map(({ p, late, idle, ending }) =>
        item(
          p.id,
          "projects",
          p.name,
          [
            late && late + (late === 1 ? " vencida" : " vencidas"),
            idle && "Sin próxima tarea",
            ending && "Fecha " + show(p.due!),
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      )
    ) : (
      <p className="lead">Ningún proyecto necesita atención.</p>
    ),
    time: (
      <button className="stack" onClick={() => go("focus")}>
        <span className="figure">{duration(sum(week))}</span>
        <small>La semana pasada, {duration(sum(last))}</small>
      </button>
    ),
    money:
      data.accounts.some((a) => !isDebt(a)) || owes > 0 ? (
        <button className="stack" onClick={() => go("money")}>
          <span className="figure">{money(cash.available)}</span>
          <small>
            Este mes entró {money(flow.income)} y salió {money(flow.expense)}
          </small>
          <small>A fin de mes, {money(cash.end)}</small>
          {owes > 0 && <small>Debes {money(owes)}</small>}
        </button>
      ) : (
        none("Aún no registras tu dinero.", "money", "Empezar")
      ),
  };
  return (
    <>
      <div className="yearBar">
        <small>
          {year} · día {passed} de {length}
        </small>
        <progress
          max={length}
          value={passed}
          aria-label={"Avance de " + year}
        />
        <button aria-expanded={editing} onClick={() => edit(!editing)}>
          <SlidersHorizontal />
          Personalizar
        </button>
      </div>
      {editing && (
        <fieldset className="widgetPicker">
          <legend>Bloques visibles</legend>
          {(Object.keys(widgets) as Widget[]).map((w) => (
            <label className="line" key={w}>
              <input
                type="checkbox"
                checked={!hidden.includes(w)}
                onChange={() => {
                  const next = hidden.includes(w)
                    ? hidden.filter((x) => x !== w)
                    : [...hidden, w];
                  hide(next);
                  localStorage.praxisHome = JSON.stringify(next);
                }}
              />
              {widgets[w]}
            </label>
          ))}
        </fieldset>
      )}
      <div className="widgets">
        {(Object.keys(widgets) as Widget[])
          .filter((w) => !hidden.includes(w))
          .map((w) => (
            <div className="widget" key={w}>
              <h3>{widgets[w]}</h3>
              {content[w]}
            </div>
          ))}
      </div>
    </>
  );
}
