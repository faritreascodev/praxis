import { Data } from "./model";
import { Editor } from "./records";
import { money } from "./ledger";
import { FileText, CalendarDays } from "lucide-react";
export function ProjectContext({
  id,
  data,
  edit,
  read,
}: {
  id: string;
  data: Data;
  edit: (e: Editor) => void;
  read: (id: string) => void;
}) {
  const events = data.events.filter((e) => e.project === id);
  const notes = data.notes.filter((e) => e.project === id);
  const journal = data.journal.filter((e) => e.project === id);
  return (
    <details className="context" open>
      <summary>
        Contexto del proyecto · {notes.length} notas · {events.length} eventos ·{" "}
        {journal.length} asientos
      </summary>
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
