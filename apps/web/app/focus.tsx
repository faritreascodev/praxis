import { useEffect, useState } from "react";
import { Pause, Play, Plus, Timer } from "lucide-react";
import type { Data, TimeEntry } from "./model";
import { today } from "./model";
import type { FormState } from "./form";
import { activities, autonomies } from "./labels";
import { dayOf, spent, sum, timeBetween } from "./metrics";
import { addDays, clock, duration, show, weekStart } from "./dates";

export function useNow(active: boolean) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}
export type StartTimer = (
  entry: Partial<TimeEntry> & { title: string },
) => void;
export function TimerChip({
  entry,
  open,
}: {
  entry?: TimeEntry;
  open: () => void;
}) {
  const now = useNow(!!entry);
  if (!entry) return null;
  return (
    <button
      className="timerChip"
      onClick={open}
      aria-label={"Temporizador en marcha · " + entry.title}
    >
      <Timer />
      <span>{clock(spent(entry, now))}</span>
    </button>
  );
}
export function Focus({
  data,
  start,
  stop,
  form,
  busy,
}: {
  data: Data;
  start: StartTimer;
  stop: (e: TimeEntry) => void;
  form: (f: FormState) => void;
  busy: boolean;
}) {
  const running = data.time_entries.find((e) => !e.ends);
  const now = useNow(!!running);
  const [target, aim] = useState(25),
    [limit, more] = useState(20);
  useEffect(() => aim(Number(localStorage.praxisFocus) || 25), []);
  const from = weekStart(today());
  const week = timeBetween(data, from, addDays(from, 7));
  const groups = new Map<string, TimeEntry[]>();
  for (const e of week) {
    const name =
      data.projects.find((p) => p.id === e.project)?.name ||
      data.goals.find((g) => g.id === e.goal)?.title ||
      data.courses.find((c) => c.id === e.course)?.title ||
      activities[e.kind];
    groups.set(name, [...(groups.get(name) || []), e]);
  }
  const totals = Array.from(groups, ([name, list]) => ({
    name,
    ms: sum(list),
  })).sort((a, b) => b.ms - a.ms);
  const history = data.time_entries.filter((e) => e.ends);
  const elapsed = running ? spent(running, now) : 0;
  const reached = elapsed >= target * 60000;
  const open = data.tasks.filter((t) => t.state !== "done");
  return (
    <>
      <div className="focusCard">
        {running ? (
          <>
            <small>{activities[running.kind]}</small>
            <h2>{running.title}</h2>
            <div className="clock" role="timer">
              {clock(elapsed)}
            </div>
            <progress
              max={target * 60000}
              value={Math.min(elapsed, target * 60000)}
              aria-label="Avance del bloque"
            />
            <p role="status">
              {reached
                ? "Bloque cumplido. Puedes parar o seguir."
                : "Bloque de " + target + " min"}
            </p>
            <div className="line">
              <button
                className="primary"
                disabled={busy}
                onClick={() => stop(running)}
              >
                <Pause />
                Detener y guardar
              </button>
              <button
                onClick={() => form({ kind: "time_entries", item: running })}
              >
                Editar
              </button>
            </div>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = Object.fromEntries(new FormData(e.currentTarget));
              const task = open.find((t) => t.id === v.task);
              const title = String(v.what).trim() || task?.title;
              if (!title) return;
              start({
                title,
                kind: String(v.kind),
                task: task?.id ?? null,
                project: task?.project ?? null,
                goal: task?.goal ?? null,
              });
            }}
          >
            <div className="fields">
              <label>
                ¿En qué vas a trabajar?
                <input
                  name="what"
                  maxLength={240}
                  placeholder="Escribe una actividad o elige una tarea"
                />
              </label>
              <label className="half">
                Tarea
                <select name="task">
                  <option value="">Ninguna</option>
                  {open.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="half">
                Actividad
                <select name="kind">
                  {Object.entries(activities).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="half">
                Duración del bloque en min
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={target}
                  onChange={(e) => {
                    const n = e.target.valueAsNumber || 25;
                    aim(n);
                    localStorage.praxisFocus = String(n);
                  }}
                />
              </label>
            </div>
            <button className="primary" disabled={busy}>
              <Play />
              Iniciar
            </button>
          </form>
        )}
      </div>
      <div className="line">
        <h3>Esta semana · {duration(sum(week))}</h3>
        <button onClick={() => form({ kind: "time_entries" })}>
          <Plus />
          Registro manual
        </button>
      </div>
      {totals.map((t) => (
        <div className="bar" key={t.name}>
          <span>{t.name}</span>
          <progress max={totals[0].ms} value={t.ms} aria-label={t.name} />
          <small>{duration(t.ms)}</small>
        </div>
      ))}
      {!week.length && <p className="lead">Aún no hay tiempo registrado.</p>}
      {history.length > 0 && <h3>Historial</h3>}
      {history.slice(0, limit).map((e) => (
        <div className="row" key={e.id}>
          <button
            className="detail"
            onClick={() => form({ kind: "time_entries", item: e })}
          >
            <span>{e.title}</span>
            <small>
              {show(dayOf(e.starts), { weekday: "short" })} ·{" "}
              {activities[e.kind]}
              {e.autonomy && " · " + autonomies[e.autonomy]}
            </small>
          </button>
          <small>{duration(spent(e))}</small>
          <button
            aria-label={"Continuar " + e.title}
            disabled={busy || !!running}
            onClick={() => start(e)}
          >
            <Play />
          </button>
        </div>
      ))}
      {history.length > limit && (
        <button onClick={() => more(limit + 20)}>Mostrar más</button>
      )}
    </>
  );
}
