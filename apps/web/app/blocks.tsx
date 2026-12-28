import {
  useImperativeHandle,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowUp,
  ArrowDown,
  GripVertical,
  Plus,
  Trash2,
  Undo2,
} from "lucide-react";
import type { Note } from "./model";
import "./blocks.css";
const types = {
  text: "Texto",
  heading: "Encabezado",
  list: "Lista",
  check: "Pendiente",
  quote: "Cita",
  code: "Código",
};
export type ContentBlock = {
  type: keyof typeof types;
  text: string;
  checked?: boolean;
};
type Row = ContentBlock & { key: string };
const row = (b: ContentBlock): Row => ({ ...b, key: crypto.randomUUID() });
export function Blocks({
  note,
  read,
  changed,
}: {
  note?: Note;
  read: RefObject<() => ContentBlock[]>;
  changed: () => void;
}) {
  const [rows, update] = useState<Row[]>(() =>
    (note?.blocks || [{ type: "text" as const, text: note?.body || "" }]).map(
      row,
    ),
  );
  useImperativeHandle(
    read,
    () => () =>
      rows.map(({ type, text, checked }) => ({ type, text, checked })),
    [rows],
  );
  function set(next: Row[]) {
    changed();
    update(next);
  }
  const [cursor, highlight] = useState(0);
  const choices = Object.keys(types) as Row["type"][];
  const [removed, remember] = useState<{ block: Row; index: number }>();
  const root = useRef<HTMLDivElement>(null);
  function change(index: number, patch: Partial<ContentBlock>) {
    set(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }
  const pending = useRef<number | null>(null);
  function focus(i: number) {
    pending.current = i;
  }
  useLayoutEffect(() => {
    if (pending.current !== null) {
      root.current?.querySelectorAll("textarea")[pending.current]?.focus();
      pending.current = null;
    }
  }, [rows]);
  function insert(index: number, b = row({ type: "text", text: "" })) {
    if (rows.length >= 200) return;
    const next = [...rows];
    next.splice(index, 0, b);
    set(next);
    focus(index);
  }
  function move(i: number, to: number) {
    if (to < 0 || to >= rows.length || i < 0 || i >= rows.length || i === to)
      return;
    const next = [...rows];
    next.splice(i, 1);
    next.splice(to, 0, rows[i]);
    set(next);
    focus(to);
  }
  function remove(index: number) {
    remember({ block: rows[index], index });
    set(rows.filter((_, i) => i !== index));
    focus(Math.max(index - 1, 0));
  }
  const size = rows.reduce((sum, b) => sum + b.text.length, 0);
  return (
    <div className="blocks" ref={root}>
      <div className="line">
        <b>Contenido</b>
        <small>
          {rows.length} / 200 · {size.toLocaleString("es")} caracteres
        </small>
      </div>

      {rows.map((b, i) => (
        <div
          key={b.key}
          className={"piece " + b.type}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            move(
              rows.findIndex(
                (r) => r.key === e.dataTransfer.getData("application/x-praxis"),
              ),
              i,
            );
          }}
        >
          <div className="line">
            <span
              draggable
              onDragStart={(e) =>
                e.dataTransfer.setData("application/x-praxis", b.key)
              }
              title="Arrastrar bloque"
            >
              <GripVertical />
            </span>
            <select
              aria-label={"Tipo de bloque " + (i + 1)}
              value={b.type}
              onChange={(e) => {
                change(i, { type: e.target.value as Row["type"] });
                focus(i);
              }}
            >
              {Object.entries(types).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label={"Subir bloque " + (i + 1)}
              disabled={!i}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp />
            </button>
            <button
              type="button"
              aria-label={"Bajar bloque " + (i + 1)}
              disabled={i === rows.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </button>
            <button
              type="button"
              aria-label={"Eliminar bloque " + (i + 1)}
              disabled={rows.length === 1}
              onClick={() => remove(i)}
            >
              <Trash2 />
            </button>
          </div>
          <div className="line">
            {b.type === "check" && (
              <input
                aria-label={"Marcar bloque " + (i + 1)}
                type="checkbox"
                checked={!!b.checked}
                onChange={(e) => change(i, { checked: e.target.checked })}
              />
            )}
            <textarea
              aria-label={i === 0 ? "Contenido" : "Contenido " + (i + 1)}
              rows={2}
              maxLength={30000}
              value={b.text}
              placeholder={
                b.type === "text"
                  ? "Escribe en Markdown o pulsa / para elegir un bloque…"
                  : types[b.type]
              }
              onChange={(e) => {
                if (e.target.value === "/") highlight(0);
                change(i, { text: e.target.value });
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (
                  b.text === "/" &&
                  !e.altKey &&
                  !e.shiftKey &&
                  ["ArrowUp", "ArrowDown", "Enter", "Escape"].includes(e.key)
                ) {
                  e.preventDefault();
                  if (e.key === "Escape") {
                    change(i, { text: "" });
                    return;
                  }
                  if (e.key === "Enter") {
                    change(i, { type: choices[cursor], text: "" });
                    return;
                  }
                  highlight(
                    (cursor +
                      (e.key === "ArrowDown" ? 1 : -1) +
                      choices.length) %
                      choices.length,
                  );
                  return;
                }
                if (e.altKey && ["ArrowDown", "ArrowUp"].includes(e.key)) {
                  e.preventDefault();
                  move(i, i + (e.key === "ArrowDown" ? 1 : -1));
                }
                if (e.key === "Enter" && e.shiftKey) {
                  e.preventDefault();
                  insert(i + 1);
                }
                if (e.key === "Backspace" && !b.text && rows.length > 1) {
                  e.preventDefault();
                  remove(i);
                }
              }}
            />
          </div>
          {b.text === "/" && (
            <div className="line slash" aria-label="Tipos de bloque">
              {Object.entries(types).map(([k, v]) => (
                <button
                  aria-pressed={k === choices[cursor]}
                  key={k}
                  type="button"
                  onClick={() => {
                    change(i, { type: k as Row["type"], text: "" });
                    focus(i);
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      <div className="line">
        <button
          type="button"
          disabled={rows.length >= 200}
          onClick={() => insert(rows.length)}
        >
          <Plus />
          Añadir bloque
        </button>
        {removed && (
          <button
            type="button"
            disabled={rows.length >= 200}
            onClick={() => {
              insert(Math.min(rows.length, removed.index), removed.block);
              remember(undefined);
            }}
          >
            <Undo2 />
            Deshacer
          </button>
        )}
      </div>
      <small>
        Shift + Enter añade otro bloque. Alt + ↑ ↓ lo mueve. Ctrl/Cmd + S
        guarda.
      </small>
      {size > 30000 && (
        <p role="alert">Reduce el texto a menos de 30 000 caracteres.</p>
      )}
    </div>
  );
}
