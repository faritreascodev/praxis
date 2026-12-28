import { useEffect, useRef, useState } from "react";
import { Search, CornerDownLeft } from "lucide-react";
export type Command = {
  label: string;
  group: string;
  run: () => void;
  key?: string;
  extra?: string;
};
export function Commands({
  advanced,
  items,
  close,
}: {
  advanced: (q: string) => void;
  items: Command[];
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, search] = useState(""),
    [index, pick] = useState(0);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const results = items
    .filter(
      (i) =>
        !q ||
        [i.label, i.group, i.extra]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .slice(0, 50);
  function choose(item: Command) {
    dialog.current?.close();
    close();
    item.run();
  }
  return (
    <dialog className="commands" ref={dialog} onCancel={close}>
      <div className="line">
        <Search />
        <input
          autoFocus
          aria-label="Buscar o ejecutar"
          placeholder="Buscar o ejecutar una acción…"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            pick(0);
          }}
          onKeyDown={(e) => {
            if (!results.length) return;
            if (e.key === "Enter") choose(results[index]);
            if (["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              const next =
                (index + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                results.length;
              pick(next);
              dialog.current
                ?.querySelectorAll("button")
                [next]?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        <kbd>Esc</kbd>
      </div>
      <div>
        {results.map((item, i) => (
          <button
            key={i}
            aria-current={i === index}
            onClick={() => choose(item)}
          >
            <small>{item.group}</small>
            {item.label}
            {item.key && <kbd>{item.key}</kbd>}
          </button>
        ))}
        {!results.length && <p>Sin resultados</p>}
      </div>
      <small>
        <button onClick={() => advanced(q)}>Búsqueda avanzada · B</button>↑ ↓
        Seleccionar <CornerDownLeft /> Abrir
      </small>
    </dialog>
  );
}
