import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Repeat2 } from "lucide-react";
import type { Data, Habit } from "./model";
import { today } from "./model";
import type { FormState } from "./form";
import { habitWeek } from "./metrics";
import { addDays, range, show, weekStart } from "./dates";

export type ToggleHabit = (h: Habit, day: string, on: boolean) => void;
export function DayToggle({
  habit,
  day,
  toggle,
  busy,
}: {
  habit: Habit;
  day: string;
  toggle: ToggleHabit;
  busy: boolean;
}) {
  const on = habit.days.includes(day);
  return (
    <button
      className="tick"
      aria-pressed={on}
      aria-label={habit.title + " · " + show(day, { weekday: "long" })}
      disabled={busy || day > today()}
      onClick={() => toggle(habit, day, !on)}
    >
      {on && <Check />}
    </button>
  );
}
export function Habits({
  data,
  form,
  toggle,
  busy,
}: {
  data: Data;
  form: (f: FormState) => void;
  toggle: ToggleHabit;
  busy: boolean;
}) {
  const [start, move] = useState(() => weekStart(today()));
  const days = range(start, 7);
  const current = weekStart(today());
  const history = range(addDays(current, -77), 84).filter(
    (_, i) => i % 7 === 0,
  );
  const paused = data.habits.filter((h) => h.state === "paused");
  return (
    <>
      <div className="line switcher">
        <button
          aria-label="Semana anterior"
          onClick={() => move(addDays(start, -7))}
        >
          <ChevronLeft />
        </button>
        <h2>
          {show(start)} – {show(days[6])}
        </h2>
        <button
          aria-label="Semana siguiente"
          disabled={start >= current}
          onClick={() => move(addDays(start, 7))}
        >
          <ChevronRight />
        </button>
      </div>
      {data.habits
        .filter((h) => h.state === "active")
        .map((h) => (
          <div className="habit" key={h.id}>
            <button
              className="detail"
              onClick={() => form({ kind: "habits", item: h })}
            >
              <span>{h.title}</span>
              <small>
                {habitWeek(h.days, start)} de {h.per_week} esta semana
              </small>
            </button>
            <div className="week">
              {days.map((d) => (
                <div key={d}>
                  <small aria-hidden="true">
                    {show(d, {
                      day: undefined,
                      month: undefined,
                      weekday: "narrow",
                    })}
                  </small>
                  <DayToggle habit={h} day={d} toggle={toggle} busy={busy} />
                </div>
              ))}
            </div>
            <div
              className="trail"
              role="img"
              aria-label={
                history.filter((w) => habitWeek(h.days, w) >= h.per_week)
                  .length + " de las últimas 12 semanas cumplidas"
              }
            >
              {history.map((w) => (
                <i
                  key={w}
                  title={"Semana del " + show(w) + ": " + habitWeek(h.days, w)}
                  style={{
                    height:
                      4 +
                      20 * Math.min(1, habitWeek(h.days, w) / h.per_week) +
                      "px",
                  }}
                  data-on={habitWeek(h.days, w) >= h.per_week}
                />
              ))}
            </div>
          </div>
        ))}
      {paused.length > 0 && (
        <details>
          <summary>En pausa · {paused.length}</summary>
          {paused.map((h) => (
            <button
              key={h.id}
              onClick={() => form({ kind: "habits", item: h })}
            >
              {h.title}
            </button>
          ))}
        </details>
      )}
      {!data.habits.length && (
        <div className="empty">
          <Repeat2 />
          <h3>Sin hábitos todavía</h3>
          Elige una frecuencia semanal que puedas sostener.
        </div>
      )}
    </>
  );
}
