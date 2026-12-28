import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { Check } from "./model";
export function Checks({
  value,
  change,
}: {
  value: Check[];
  change: (c: Check[]) => void;
}) {
  const [text, write] = useState("");
  function add() {
    if (!text.trim()) return;
    change([...value, { text: text.trim(), done: false }]);
    write("");
  }
  return (
    <fieldset className="checks">
      <legend>
        Pasos
        {value.length > 0 &&
          " · " + value.filter((c) => c.done).length + " de " + value.length}
      </legend>
      {value.map((c, i) => (
        <div className="line" key={i}>
          <input
            type="checkbox"
            aria-label={c.text}
            checked={c.done}
            onChange={() =>
              change(
                value.map((x, j) => (j === i ? { ...x, done: !x.done } : x)),
              )
            }
          />
          <input
            aria-label={"Texto del paso " + (i + 1)}
            className={c.done ? "done" : ""}
            value={c.text}
            required
            maxLength={240}
            onChange={(e) =>
              change(
                value.map((x, j) =>
                  j === i ? { ...x, text: e.target.value } : x,
                ),
              )
            }
          />
          <button
            type="button"
            aria-label={"Quitar paso " + (i + 1)}
            onClick={() => change(value.filter((_, j) => j !== i))}
          >
            <X />
          </button>
        </div>
      ))}
      {value.length < 100 && (
        <div className="line">
          <button type="button" aria-label="Añadir paso" onClick={add}>
            <Plus />
          </button>
          <input
            aria-label="Nuevo paso"
            placeholder="Añadir un paso y pulsar Enter"
            maxLength={240}
            value={text}
            onChange={(e) => write(e.target.value)}
            onBlur={add}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
        </div>
      )}
    </fieldset>
  );
}
