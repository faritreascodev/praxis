import { useState } from "react";
import { ChevronLeft, ChevronRight, PencilLine } from "lucide-react";
import type { Data } from "./model";
import { today } from "./model";
import { forms, type FormState } from "./form";
import { summary } from "./metrics";
import {
  addDays,
  duration,
  periodName,
  periodOf,
  periods,
  type Period,
} from "./dates";
import { money } from "./ledger";

export function Reviews({
  data,
  form,
}: {
  data: Data;
  form: (f: FormState) => void;
}) {
  const [kind, scale] = useState<Period>("week"),
    [day, move] = useState(today);
  const { start, next } = periodOf(kind, day);
  const previous = periodOf(kind, addDays(start, -1)).start;
  const now = summary(data, kind, start),
    before = summary(data, kind, previous);
  const review = data.reviews.find((r) => r.kind === kind && r.day === start);
  const rows: [string, string, string][] = [
    ["Tareas completadas", String(now.completed), String(before.completed)],
    ["Tiempo registrado", duration(now.time), duration(before.time)],
    [
      "Práctica sin asistencia de IA",
      duration(now.practice),
      duration(before.practice),
    ],
    ["Evidencias", String(now.evidence), String(before.evidence)],
    ["Hábitos marcados", String(now.habits), String(before.habits)],
    ["Ingresos menos gastos", money(now.money), money(before.money)],
  ];
  const write = () =>
    form(
      review
        ? { kind: "reviews", item: review }
        : { kind: "reviews", preset: { kind, day: start } },
    );
  return (
    <>
      <div className="line switcher">
        {(Object.keys(periods) as Period[]).map((p) => (
          <button key={p} aria-pressed={p === kind} onClick={() => scale(p)}>
            {periods[p]}
          </button>
        ))}
      </div>
      <div className="line switcher">
        <button
          aria-label="Período anterior"
          onClick={() => move(addDays(start, -1))}
        >
          <ChevronLeft />
        </button>
        <h2>{periodName(kind, start)}</h2>
        <button
          aria-label="Período siguiente"
          disabled={next > today()}
          onClick={() => move(next)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Indicador</th>
              <th>Este período</th>
              <th>Anterior</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b]) => (
              <tr key={label}>
                <td>{label}</td>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="line">
        <h3>Reflexión</h3>
        <button onClick={write}>
          <PencilLine />
          {review ? "Editar" : "Escribir"}
        </button>
      </div>
      {review ? (
        <div className="reflection">
          {forms.reviews.fields.map((f) => {
            const text = review[f.name as "wins"];
            return (
              text && (
                <div key={f.name}>
                  <b>{f.label}</b>
                  <p>{text}</p>
                </div>
              )
            );
          })}
        </div>
      ) : (
        <p className="lead">Este período aún no tiene una revisión escrita.</p>
      )}
      {data.reviews.length > 0 && (
        <details>
          <summary>Revisiones anteriores · {data.reviews.length}</summary>
          {data.reviews.map((r) => (
            <button
              key={r.id}
              className="stack"
              onClick={() => {
                scale(r.kind);
                move(r.day);
              }}
            >
              {periods[r.kind]} · {periodName(r.kind, r.day)}
            </button>
          ))}
        </details>
      )}
    </>
  );
}
