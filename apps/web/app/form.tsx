import { useEffect, useRef, useState, type ReactNode } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { Data, Result } from "./model";
import { today } from "./model";
import { iso, repeats } from "./dates";
import { levels } from "./metrics";
import { accountKinds } from "./finance";
import {
  activities,
  autonomies,
  courseKinds,
  courseStates,
  goalStates,
  ownerships,
  priorities,
  projectStates,
} from "./labels";

export type FormKind =
  | "goals"
  | "projects"
  | "courses"
  | "skills"
  | "evidence"
  | "time_entries"
  | "habits"
  | "accounts"
  | "categories"
  | "reviews";
export type Values = Record<string, unknown>;
export type FormState = { kind: FormKind; item?: Values; preset?: Values };
type Field = {
  name: string;
  label: string;
  type?:
    | "text"
    | "area"
    | "date"
    | "datetime"
    | "number"
    | "select"
    | "ref"
    | "url"
    | "money"
    | "results";
  // Shown when creating. Later it keeps its value.
  fixed?: boolean;
  options?: (d: Data) => [string, string][];
  empty?: string;
  suggest?: (d: Data) => string[];
  required?: boolean;
  half?: boolean;
  min?: number;
  max?: number;
  hint?: string;
  start?: () => unknown;
};
const entries = (o: Record<string, string>) => () => Object.entries(o);
const indexed = (list: string[]) => () =>
  list.map((v, i): [string, string] => [String(i), i + " · " + v]);
const refs =
  (kind: "goals" | "courses" | "skills" | "projects" | "tasks") =>
  (d: Data): [string, string][] =>
    kind === "projects"
      ? d.projects.map((p) => [p.id, p.name])
      : d[kind]
          .filter((r) => !("state" in r) || r.state !== "done")
          .map((r) => [r.id!, r.title]);
const area: Field = {
  name: "area",
  label: "Área",
  half: true,
  suggest: (d) =>
    Array.from(
      new Set([...d.goals, ...d.skills, ...d.habits].map((x) => x.area)),
    ).filter(Boolean),
};
const title: Field = { name: "title", label: "Título", required: true };
const detail: Field = { name: "detail", label: "Notas", type: "area" };
const priority: Field = {
  name: "priority",
  label: "Prioridad",
  type: "select",
  half: true,
  options: () => priorities.map((p, i) => [String(i), p]),
  start: () => 0,
};
const ref = (
  name: string,
  label: string,
  kind: Parameters<typeof refs>[0],
  empty: string,
): Field => ({ name, label, type: "ref", options: refs(kind), empty });
const goalRef = ref("goal", "Objetivo", "goals", "Sin objetivo");

export const forms: Record<
  FormKind,
  { create: string; edit: string; fields: Field[] }
> = {
  goals: {
    create: "Nuevo objetivo",
    edit: "Editar objetivo",
    fields: [
      title,
      { name: "why", label: "Por qué importa", type: "area" },
      area,
      {
        name: "year",
        label: "Ciclo",
        type: "number",
        half: true,
        min: 2000,
        max: 2200,
        required: true,
        start: () => Number(today().slice(0, 4)),
      },
      { name: "starts", label: "Desde", type: "date", half: true },
      { name: "due", label: "Fecha objetivo", type: "date", half: true },
      priority,
      {
        name: "state",
        label: "Estado",
        type: "select",
        half: true,
        options: entries(goalStates),
        start: () => "active",
      },
      { name: "results", label: "Resultados clave", type: "results" },
    ],
  },
  projects: {
    create: "Nuevo proyecto",
    edit: "Editar proyecto",
    fields: [
      { name: "name", label: "Nombre", required: true, max: 80 },
      { name: "detail", label: "Descripción", type: "area" },
      goalRef,
      { name: "due", label: "Fecha objetivo", type: "date", half: true },
      {
        name: "state",
        label: "Estado",
        type: "select",
        half: true,
        options: entries(projectStates),
        start: () => "active",
      },
    ],
  },
  courses: {
    create: "Nuevo recurso",
    edit: "Editar recurso",
    fields: [
      title,
      {
        name: "kind",
        label: "Tipo",
        type: "select",
        half: true,
        options: entries(courseKinds),
        start: () => "course",
      },
      { name: "author", label: "Autor o instructor", half: true, max: 160 },
      {
        name: "platform",
        label: "Plataforma",
        half: true,
        max: 80,
        suggest: (d) =>
          Array.from(new Set(d.courses.map((c) => c.platform))).filter(Boolean),
      },
      { name: "url", label: "Enlace", type: "url", half: true },
      {
        name: "ownership",
        label: "Adquisición",
        type: "select",
        half: true,
        options: entries(ownerships),
        start: () => "owned",
      },
      {
        name: "state",
        label: "Estado",
        type: "select",
        half: true,
        options: entries(courseStates),
        start: () => "pending",
      },
      {
        name: "progress",
        label: "Avance en %",
        type: "number",
        half: true,
        min: 0,
        max: 100,
        hint: "Vacío significa sin confirmar",
      },
      priority,
      goalRef,
      detail,
    ],
  },
  skills: {
    create: "Nueva competencia",
    edit: "Editar competencia",
    fields: [title, area, detail],
  },
  evidence: {
    create: "Registrar evidencia",
    edit: "Editar evidencia",
    fields: [
      {
        name: "skill",
        label: "Competencia",
        type: "ref",
        options: refs("skills"),
        required: true,
        empty: "Elige una competencia",
      },
      { ...title, label: "Qué hiciste" },
      {
        name: "level",
        label: "Nivel demostrado",
        type: "select",
        half: true,
        options: indexed(levels),
        start: () => 1,
      },
      {
        name: "autonomy",
        label: "Cómo lo hiciste",
        type: "select",
        half: true,
        options: entries(autonomies),
        start: () => "docs",
      },
      {
        name: "day",
        label: "Fecha",
        type: "date",
        half: true,
        required: true,
        start: today,
      },
      { name: "url", label: "Enlace a la evidencia", type: "url", half: true },
      ref("course", "Recurso relacionado", "courses", "Ninguno"),
      detail,
    ],
  },
  time_entries: {
    create: "Registrar tiempo",
    edit: "Corregir registro",
    fields: [
      title,
      {
        name: "starts",
        label: "Inicio",
        type: "datetime",
        half: true,
        required: true,
        start: () => new Date(Date.now() - 36e5).toISOString(),
      },
      {
        name: "ends",
        label: "Fin",
        type: "datetime",
        half: true,
        start: () => new Date().toISOString(),
      },
      {
        name: "kind",
        label: "Actividad",
        type: "select",
        half: true,
        options: entries(activities),
        start: () => "work",
      },
      {
        name: "autonomy",
        label: "Autonomía",
        type: "ref",
        half: true,
        options: entries(autonomies),
        empty: "No aplica",
      },
      ref("task", "Tarea", "tasks", "Ninguna"),
      ref("project", "Proyecto", "projects", "Ninguno"),
      ref("goal", "Objetivo", "goals", "Ninguno"),
      ref("course", "Recurso", "courses", "Ninguno"),
      ref("skill", "Competencia", "skills", "Ninguna"),
      detail,
    ],
  },
  habits: {
    create: "Nuevo hábito",
    edit: "Editar hábito",
    fields: [
      title,
      area,
      {
        name: "per_week",
        label: "Veces por semana",
        type: "number",
        min: 1,
        max: 7,
        half: true,
        required: true,
        start: () => 3,
      },
      {
        name: "state",
        label: "Estado",
        type: "select",
        options: entries({ active: "Activo", paused: "En pausa" }),
        start: () => "active",
      },
      detail,
    ],
  },
  accounts: {
    create: "Nueva cuenta",
    edit: "Editar cuenta",
    fields: [
      { ...title, label: "Nombre" },
      {
        name: "kind",
        label: "Tipo",
        type: "select",
        half: true,
        // Debts have their own form, with who and how they are paid.
        options: () =>
          Object.entries(accountKinds).filter(
            ([kind]) => kind !== "loan" && kind !== "receivable",
          ),
        start: () => "bank",
      },
      {
        name: "opening",
        label: "Saldo inicial",
        type: "money",
        half: true,
        required: true,
        start: () => 0,
        hint: "En tarjetas, lo que debes",
      },
      {
        name: "target_cents",
        label: "Cuánto quieres reunir",
        type: "money",
        half: true,
        min: 0.01,
        hint: "Opcional, para ahorrar",
      },
      { name: "due", label: "Fecha de la meta", type: "date", half: true },
      {
        name: "state",
        label: "Estado",
        type: "select",
        options: entries({ active: "Activa", archived: "Archivada" }),
        start: () => "active",
      },
      detail,
    ],
  },
  categories: {
    create: "Nueva categoría",
    edit: "Editar categoría",
    fields: [
      { ...title, label: "Nombre" },
      {
        name: "kind",
        label: "Tipo",
        type: "select",
        half: true,
        fixed: true,
        options: entries({ expense: "Gasto", income: "Ingreso" }),
        start: () => "expense",
      },
      {
        name: "budget_cents",
        label: "Límite mensual",
        type: "money",
        half: true,
        min: 0.01,
        hint: "Opcional, solo para gastos",
      },
    ],
  },
  reviews: {
    create: "Escribir revisión",
    edit: "Editar revisión",
    fields: [
      { name: "wins", label: "¿Qué completé?", type: "area" },
      { name: "lessons", label: "¿Qué aprendí?", type: "area" },
      { name: "obstacles", label: "¿Qué lo dificultó?", type: "area" },
      {
        name: "changes",
        label: "¿Qué continúo, cambio o abandono?",
        type: "area",
      },
      { name: "next", label: "Próximas prioridades", type: "area" },
    ],
  },
};
export const repeatOptions = Object.entries(repeats);

const toLocal = (v: unknown) => {
  if (!v) return "";
  const d = new Date(String(v));
  return iso(d) + "T" + d.toTimeString().slice(0, 5);
};
function read(f: Field, raw: string): unknown {
  switch (f.type) {
    case "number":
      return raw === "" ? null : Number(raw);
    case "money":
      return raw === "" ? null : Math.round(Number(raw) * 100);
    case "date":
    case "ref":
      return raw || null;
    case "datetime":
      return raw ? new Date(raw).toISOString() : null;
    case "select":
      return typeof f.start?.() === "number" ? Number(raw) : raw;
    default:
      return raw.trim();
  }
}

export function Results({
  value,
  change,
}: {
  value: Result[];
  change: (r: Result[]) => void;
}) {
  const update = (i: number, patch: Partial<Result>) =>
    change(value.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const number = (
    i: number,
    key: "start" | "current" | "target",
    l: string,
  ) => (
    <label>
      {l}
      <input
        type="number"
        step="any"
        required
        value={Number.isNaN(value[i][key]) ? "" : value[i][key]}
        onChange={(e) => update(i, { [key]: e.target.valueAsNumber })}
      />
    </label>
  );
  return (
    <fieldset className="results">
      <legend>Resultados clave</legend>
      <small>
        El avance del objetivo sale de estas mediciones, no de las tareas
        terminadas.
      </small>
      {value.map((r, i) => (
        <div key={i} className="result">
          <div className="line">
            <input
              aria-label={"Resultado " + (i + 1)}
              placeholder="Qué vas a medir"
              required
              maxLength={240}
              value={r.title}
              onChange={(e) => update(i, { title: e.target.value })}
            />
            <button
              type="button"
              aria-label={"Quitar resultado " + (i + 1)}
              onClick={() => change(value.filter((_, j) => j !== i))}
            >
              <X />
            </button>
          </div>
          <div className="numbers">
            {number(i, "start", "Inicial")}
            {number(i, "current", "Actual")}
            {number(i, "target", "Meta")}
            <label>
              Unidad
              <input
                maxLength={20}
                value={r.unit}
                placeholder="kg, USD, h"
                onChange={(e) => update(i, { unit: e.target.value })}
              />
            </label>
            <label>
              Peso
              <input
                type="number"
                min={1}
                max={10}
                required
                value={Number.isNaN(r.weight) ? "" : r.weight}
                onChange={(e) => update(i, { weight: e.target.valueAsNumber })}
              />
            </label>
          </div>
          {r.start === r.target && (
            <small role="alert">La meta debe ser distinta del inicio.</small>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          change([
            ...value,
            { title: "", unit: "", start: 0, current: 0, target: 1, weight: 1 },
          ])
        }
      >
        <Plus />
        Añadir resultado
      </button>
    </fieldset>
  );
}

export function RecordForm({
  form,
  data,
  busy,
  error,
  close,
  submit,
  remove,
  extra,
}: {
  form: FormState;
  data: Data;
  busy: boolean;
  error: string;
  close: () => void;
  submit: (values: Values) => void;
  remove: () => void;
  extra?: ReactNode;
}) {
  const { create, edit, fields } = forms[form.kind];
  const { item, preset } = form;
  const dialog = useRef<HTMLDialogElement>(null);
  const [results, change] = useState<Result[]>(
    (item?.results as Result[]) || [],
  );
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    dialog.current
      ?.querySelector<HTMLElement>("form input, form textarea, form select")
      ?.focus();
    return () => opener?.focus?.();
  }, []);
  const initial = (f: Field) => {
    const v = item ? item[f.name] : (preset?.[f.name] ?? f.start?.());
    if (f.type === "money") return v == null ? "" : String(Number(v) / 100);
    return f.type === "datetime" ? toLocal(v) : String(v ?? "");
  };
  function control(f: Field) {
    const common = {
      name: f.name,
      required: f.required,
      defaultValue: initial(f),
    };
    if (f.type === "area")
      return <textarea {...common} maxLength={10000} rows={3} />;
    if (f.type === "select" || f.type === "ref") {
      const options = f.options!(data);
      const value = initial(f);
      // Keep a finished record selected even though it is no longer offered.
      if (value && f.type === "ref" && !options.some(([id]) => id === value)) {
        const key = (f.name + "s") as "tasks";
        const row = data[key]?.find((r) => r.id === value);
        options.unshift([value, row?.title || "Registro actual"]);
      }
      return (
        <select {...common}>
          {f.type === "ref" && <option value="">{f.empty}</option>}
          {options.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      );
    }
    return (
      <>
        <input
          {...common}
          type={
            f.type === "datetime"
              ? "datetime-local"
              : f.type === "money"
                ? "number"
                : (f.type ?? "text")
          }
          step={f.type === "money" ? "0.01" : undefined}
          inputMode={f.type === "money" ? "decimal" : undefined}
          min={f.min}
          max={f.type === "number" ? f.max : undefined}
          maxLength={
            f.type === "url"
              ? 2000
              : f.type
                ? undefined
                : (f.max ?? (f.name === "area" ? 60 : 240))
          }
          placeholder={f.type === "url" ? "https://" : undefined}
          list={f.suggest ? "list-" + f.name : undefined}
        />
        {f.suggest && (
          <datalist id={"list-" + f.name}>
            {f.suggest(data).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </datalist>
        )}
      </>
    );
  }
  return (
    <dialog
      ref={dialog}
      className="editor"
      aria-labelledby="formTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            if (!busy) e.currentTarget.requestSubmit();
          }
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (results.some((r) => r.start === r.target)) return;
          const raw = new FormData(e.currentTarget);
          const values: Values = {};
          for (const f of fields)
            values[f.name] =
              f.type === "results"
                ? results
                : read(f, String(raw.get(f.name) ?? ""));
          submit(values);
        }}
      >
        <div className="line">
          <h2 id="formTitle">{item ? edit : create}</h2>
          <button type="button" aria-label="Cerrar" onClick={close}>
            <X />
          </button>
        </div>
        {extra}
        {error && <p role="alert">{error}</p>}
        <div className="fields">
          {fields.map((f) =>
            f.fixed && item ? (
              <input
                key={f.name}
                type="hidden"
                name={f.name}
                value={initial(f)}
              />
            ) : f.type === "results" ? (
              <Results key={f.name} value={results} change={change} />
            ) : (
              <label key={f.name} className={f.half ? "half" : undefined}>
                {f.label}
                {control(f)}
                {f.hint && <small>{f.hint}</small>}
              </label>
            ),
          )}
        </div>
        <div className="formActions">
          {item && (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={remove}
            >
              <Trash2 />
              Eliminar
            </button>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
