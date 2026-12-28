import type { Data, Task } from "./model";
import { fold } from "./network";
export type TaskFilter = {
  q?: string;
  project?: string;
  priority?: string;
  done?: boolean;
};
export const matches = (t: Task, f: TaskFilter) =>
  (!f.q || fold(t.title + " " + (t.detail || "")).includes(fold(f.q))) &&
  (!f.project ||
    (f.project === "none" ? !t.project : t.project === f.project)) &&
  (!f.priority || (t.priority || 0) >= Number(f.priority)) &&
  (!f.done || t.state !== "done");
export function TaskFilters({
  data,
  value,
  change,
}: {
  data: Data;
  value: TaskFilter;
  change: (f: TaskFilter) => void;
}) {
  return (
    <div className="filters">
      <input
        type="search"
        aria-label="Filtrar tareas"
        placeholder="Filtrar por texto…"
        value={value.q || ""}
        onChange={(e) => change({ ...value, q: e.target.value })}
      />
      <select
        aria-label="Filtrar por proyecto"
        value={value.project || ""}
        onChange={(e) => change({ ...value, project: e.target.value })}
      >
        <option value="">Todos los proyectos</option>
        <option value="none">Sin proyecto</option>
        {data.projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por prioridad"
        value={value.priority || ""}
        onChange={(e) => change({ ...value, priority: e.target.value })}
      >
        <option value="">Cualquier prioridad</option>
        <option value="1">Importante o urgente</option>
        <option value="2">Solo urgente</option>
      </select>
      <button
        aria-pressed={!!value.done}
        onClick={() => change({ ...value, done: !value.done })}
      >
        Ocultar hechas
      </button>
    </div>
  );
}
