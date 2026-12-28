import {
  NotebookText,
  CalendarDays,
  Plus,
  Inbox,
  ArrowUpRight,
} from "lucide-react";
import type { Data } from "./model";
import type { Editor } from "./records";
import { Agenda } from "./calendar";
import { addDays, eventsOn, range } from "./dates";
export function DayRail({
  data,
  date,
  read,
  edit,
  select,
}: {
  data: Data;
  date: string;
  read: (id: string) => void;
  edit: (e: Editor) => void;
  select: (id: string) => void;
}) {
  const upcoming = range(addDays(date, 1), 60)
    .map((day) => ({ day, item: eventsOn(data.events, day)[0] }))
    .find((x) => x.item);
  const next = upcoming?.item;
  const inbox = data.tasks.filter((t) => t.state === "inbox").length;
  return (
    <div className="rail">
      <div className="line">
        <CalendarDays />
        <b>Agenda</b>
        <button
          aria-label="Agregar evento"
          onClick={() => edit({ kind: "events", day: date })}
        >
          <Plus />
        </button>
      </div>
      <Agenda data={data} day={date} edit={edit} />
      {!eventsOn(data.events, date).length && (
        <button
          className="suggest"
          onClick={() => edit({ kind: "events", day: date })}
        >
          Reserva un bloque de tiempo <kbd>E</kbd>
        </button>
      )}
      {next && (
        <button
          className="stack"
          onClick={() => edit({ kind: "events", item: next })}
        >
          <small>
            Siguiente · {upcoming!.day} · {next.starts}
          </small>
          {next.title}
        </button>
      )}
      <hr />
      <div className="line">
        <NotebookText />
        <b>Notas a mano</b>
        <button
          aria-label="Agregar nota"
          onClick={() => edit({ kind: "notes" })}
        >
          <Plus />
        </button>
      </div>
      {data.notes.slice(0, 4).map((n) => (
        <button className="stack" key={n.id} onClick={() => read(n.id)}>
          {n.title}
          <small>
            {n.pinned ? "Fijada · " : ""}
            {n.notebook}
          </small>
        </button>
      ))}
      {!data.notes.length && (
        <button className="suggest" onClick={() => edit({ kind: "notes" })}>
          Captura tu primera idea <kbd>N</kbd>
        </button>
      )}
      <hr />
      <button className="review" onClick={() => select("inbox")}>
        <Inbox />
        {inbox ? inbox + " en bandeja" : "Revisar bandeja"}
        <ArrowUpRight />
      </button>
    </div>
  );
}
