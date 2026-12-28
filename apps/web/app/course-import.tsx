import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Course } from "./model";
import { parseCsv } from "./csv";
import {
  guess,
  readCourses,
  targets,
  type Mapping,
  type Target,
} from "./course-rows";
import { direct } from "./offline/client";
export function CourseImport({
  courses,
  close,
  done,
}: {
  courses: Course[];
  close: () => void;
  done: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [rows, load] = useState<string[][]>([]),
    [map, assign] = useState<Mapping>({}),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [report, tell] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const [header, ...body] = rows;
  const parsed = header ? readCourses(body, map, courses) : [];
  const ready = parsed.filter((p) => p.course),
    repeated = parsed.filter((p) => p.duplicate),
    wrong = parsed.filter((p) => p.problem);
  async function send() {
    wait(true);
    fail("");
    try {
      const { added } = await direct("import", "POST", {
        courses: ready.map((p) => p.course),
      });
      tell(
        `${added} recursos importados, ${repeated.length} repetidos y ${wrong.length} con errores.`,
      );
      done();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className="editor"
      aria-labelledby="importTitle"
      onCancel={close}
    >
      <div className="line">
        <h2 id="importTitle">Importar recursos</h2>
        <button aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {report ? (
        <>
          <p role="status">{report}</p>
          <button className="primary" onClick={close}>
            Listo
          </button>
        </>
      ) : (
        <>
          <label>
            Archivo CSV
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                fail("");
                if (file.size > 5e6) {
                  fail("El archivo supera 5 MB.");
                  return;
                }
                const next = parseCsv(await file.text());
                if (next.length < 2) {
                  load([]);
                  fail("El archivo necesita una fila de títulos y datos.");
                  return;
                }
                load(next);
                assign(guess(next[0]));
              }}
            />
          </label>
          <small>
            Desde Excel, usa Guardar como CSV UTF-8. La primera fila debe tener
            los nombres de las columnas.
          </small>
          {header && (
            <>
              <div className="fields">
                {(Object.keys(targets) as Target[]).map((t) => (
                  <label key={t} className="half">
                    {targets[t]}
                    <select
                      value={map[t] ?? ""}
                      onChange={(e) =>
                        assign({
                          ...map,
                          [t]:
                            e.target.value === ""
                              ? undefined
                              : Number(e.target.value),
                        })
                      }
                    >
                      <option value="">No importar</option>
                      {header.map((h, i) => (
                        <option key={i} value={i}>
                          {h || "Columna " + (i + 1)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <p role="status">
                {ready.length} listos, {repeated.length} repetidos,{" "}
                {wrong.length} con errores
              </p>
              <ul className="preview">
                {ready.slice(0, 5).map((p) => (
                  <li key={p.line}>{p.title}</li>
                ))}
                {wrong.slice(0, 20).map((p) => (
                  <li key={p.line} role="alert">
                    Fila {p.line}. {p.problem}
                  </li>
                ))}
              </ul>
              <button
                className="primary"
                disabled={busy || !ready.length}
                onClick={send}
              >
                {busy ? "Importando…" : "Importar " + ready.length}
              </button>
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
