import { Data } from "./model";
import { Editor } from "./records";
import { money } from "./ledger";
import { FileText, CalendarDays, PencilLine } from "lucide-react";
import { projectStates } from "./labels";
import { show } from "./dates";
import { flowOf } from "./finance";
export function ProjectContext({
  id,
  data,
  edit,
  read,
  manage,
}: {
  manage: () => void;
  id: string;
  data: Data;
  edit: (e: Editor) => void;
  read: (id: string) => void;
}) {
  const project = data.projects.find((p) => p.id === id)!;
  const goal = data.goals.find((g) => g.id === project.goal);
  const events = data.events.filter((e) => e.project === id);
  const notes = data.notes.filter((e) => e.project === id);
  const journal = data.journal.filter((e) => e.project === id);
  const spending = flowOf(data.movements.filter((m) => m.project === id));
  return (
    <details className="context" open>
      <summary>
        Contexto del proyecto · {notes.length} notas · {events.length} eventos ·{" "}
        {journal.length} asientos
      </summary>
      {project.detail && <p>{project.detail}</p>}
      <div className="line">
        <button onClick={manage}>
          <PencilLine />
          Editar proyecto
        </button>
        {project.state && project.state !== "active" && (
          <small className="tag">{projectStates[project.state]}</small>
        )}
        {project.due && <small>Hasta {show(project.due)}</small>}
        {goal && <small>Objetivo · {goal.title}</small>}
        {(spending.expense > 0 || spending.income > 0) && (
          <small>
            Entró {money(spending.income)} · Salió {money(spending.expense)}
          </small>
        )}
      </div>
      <div className="line">
        {notes.map((n) => (
          <button key={n.id} onClick={() => read(n.id)}>
            <FileText />
            {n.title}
          </button>
        ))}
        {events.map((e) => (
          <button key={e.id} onClick={() => edit({ kind: "events", item: e })}>
            <CalendarDays />
            {e.day} · {e.title}
          </button>
        ))}
        {journal.map((j) => (
          <small key={j.id}>
            {j.title} · {j.debit} / {j.credit} · {money(j.cents)}
          </small>
        ))}
      </div>
      <div className="line">
        <button onClick={() => edit({ kind: "notes" })}>+ Nota</button>
        <button onClick={() => edit({ kind: "events" })}>+ Evento</button>
        <button onClick={() => edit({ kind: "journal" })}>+ Asiento</button>
      </div>
    </details>
  );
}
