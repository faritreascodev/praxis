import { useEffect, useRef, useState } from "react";
import {
  CalendarArrowDown,
  Download,
  FileUp,
  KeyRound,
  LogOut,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { Data } from "./model";
import { today } from "./model";
import { direct, RequestError } from "./offline/client";
import { download } from "./csv";
import { calendar } from "./ics";
import { useConnection } from "./offline/panel";

type Device = {
  id: string;
  label: string;
  created: string;
  seen: string;
  lasting: boolean;
  current: boolean;
};
type Removed = { id: string; kind: string; title: string; deleted: string };
const kinds: Record<string, string> = {
  tasks: "Tarea",
  notes: "Nota",
  projects: "Proyecto",
  events: "Evento",
  goals: "Objetivo",
  courses: "Recurso",
  skills: "Competencia",
  evidence: "Evidencia",
  time_entries: "Tiempo",
  habits: "Hábito",
  reviews: "Revisión",
  accounts: "Cuenta",
  categories: "Categoría",
  plans: "Recurrente",
  movements: "Movimiento",
};
export function Settings({
  data,
  refresh,
}: {
  data: Data;
  refresh: () => Promise<unknown>;
}) {
  const connection = useConnection();
  const [devices, know] = useState<Device[] | null>(null);
  const [trash, fill] = useState<Removed[] | null>(null),
    [message, tell] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function run(action: () => Promise<string | void>) {
    wait(true);
    fail("");
    tell("");
    try {
      tell((await action()) || "");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const known = async () => know(await direct("sessions"));
  const list = async () => fill(await direct("trash"));
  useEffect(() => {
    if (connection.offline) return;
    void list().catch(() => fill(null));
    void known().catch(() => know(null));
  }, [connection.offline]);
  return (
    <div className="settings">
      <div role="status">{message}</div>
      {error && <p role="alert">{error}</p>}
      <h2>Tus datos</h2>
      <p className="lead">
        La copia incluye todos los módulos, las versiones de las notas y el
        grafo. Puedes importarla en esta cuenta o en otra. Los registros que ya
        existen se conservan sin cambios.
      </p>
      <div className="line">
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const offline = connection.offline || connection.pending > 0;
              const content = offline
                ? { ...data, owner: undefined, expires: undefined }
                : await direct("export");
              download(
                "praxis-" + today() + ".json",
                JSON.stringify(content),
                "application/json",
              );
              return offline
                ? "Copia local descargada. No incluye versiones ni posiciones del grafo."
                : "Copia completa descargada.";
            })
          }
        >
          <Download />
          Exportar espacio
        </button>
        <button disabled={busy} onClick={() => file.current?.click()}>
          <FileUp />
          Importar copia
        </button>
        <input
          ref={file}
          type="file"
          hidden
          aria-label="Archivo de copia"
          accept=".json,application/json"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            e.target.value = "";
            if (!chosen) return;
            void run(async () => {
              if (chosen.size > 25e6) throw Error("El archivo supera 25 MB.");
              let content: unknown;
              try {
                content = JSON.parse(await chosen.text());
              } catch {
                throw Error("El archivo no es una copia de PRAXIS.");
              }
              try {
                const { added } = await direct("import", "POST", content);
                await refresh();
                return added
                  ? added + " registros recuperados."
                  : "Todo el contenido ya estaba en tu espacio.";
              } catch (e) {
                if (e instanceof RequestError)
                  throw Error(
                    e.code === 409
                      ? "La copia tiene tiempos que se cruzan con los actuales. No se importó nada."
                      : "La copia no es válida o está incompleta. No se importó nada.",
                    { cause: e },
                  );
                throw e;
              }
            });
          }}
        />
        <button
          onClick={() =>
            download("praxis.ics", calendar(data.events), "text/calendar")
          }
        >
          <CalendarArrowDown />
          Exportar calendario
        </button>
      </div>
      <h2>Papelera</h2>
      {trash === null ? (
        <p className="lead">Conéctate para consultar la papelera.</p>
      ) : !trash.length ? (
        <p className="lead">La papelera está vacía.</p>
      ) : (
        trash.map((t) => (
          <div className="row" key={t.id}>
            <span className="detail">
              {t.title}
              <small>
                {kinds[t.kind]} · {new Date(t.deleted).toLocaleString("es")}
              </small>
            </span>
            <button
              disabled={busy}
              aria-label={"Restaurar " + t.title}
              onClick={() =>
                run(async () => {
                  try {
                    await direct("trash/" + t.id + "/restore", "POST");
                  } catch (e) {
                    if (e instanceof RequestError && e.code === 409)
                      throw Error(
                        "Restaura primero el registro del que depende, o cambia el nombre del proyecto que lo sustituye.",
                        { cause: e },
                      );
                    throw e;
                  }
                  await Promise.all([list(), refresh()]);
                  return "Restaurado: " + t.title;
                })
              }
            >
              <RotateCcw />
              Restaurar
            </button>
            <button
              className="danger"
              disabled={busy}
              aria-label={"Eliminar para siempre " + t.title}
              onClick={() => {
                if (
                  confirm(
                    "¿Eliminar «" +
                      t.title +
                      "» para siempre? No se puede deshacer.",
                  )
                )
                  void run(async () => {
                    await direct("trash/" + t.id, "DELETE");
                    await list();
                  });
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))
      )}
      <h2>Dispositivos con sesión</h2>
      <p className="lead">
        Lo que cambias en uno aparece en los demás al momento. Si pierdes uno,
        cierra su sesión desde aquí.
      </p>
      {devices === null ? (
        <p className="lead">Conéctate para consultar los dispositivos.</p>
      ) : (
        devices.map((d) => (
          <div className="row" key={d.id}>
            <span className="detail">
              {d.label || "Otro dispositivo"}
              <small>
                {d.current
                  ? "Este dispositivo"
                  : "Usado el " + new Date(d.seen).toLocaleString("es")}
                {d.lasting ? " · Sesión recordada" : ""}
              </small>
            </span>
            {!d.current && (
              <button
                disabled={busy}
                aria-label={
                  "Cerrar sesión en " + (d.label || "otro dispositivo")
                }
                onClick={() =>
                  void run(async () => {
                    await direct("sessions/" + d.id, "DELETE");
                    await known();
                    return "Sesión cerrada en ese dispositivo.";
                  })
                }
              >
                <LogOut />
                Cerrar sesión
              </button>
            )}
          </div>
        ))
      )}
      <h2>Contraseña</h2>
      <form
        className="password"
        onSubmit={(e) => {
          e.preventDefault();
          const target = e.currentTarget;
          const v = Object.fromEntries(new FormData(target));
          void run(async () => {
            if (v.password !== v.again)
              throw Error("La nueva contraseña no coincide.");
            try {
              await direct("password", "POST", {
                current: v.current,
                password: v.password,
              });
            } catch (x) {
              if (x instanceof RequestError)
                throw Error(
                  x.code === 403
                    ? "La contraseña actual no es correcta."
                    : "No se pudo cambiar. Espera un minuto e inténtalo de nuevo.",
                  { cause: x },
                );
              throw x;
            }
            target.reset();
            return "Contraseña actualizada. Se cerraron las demás sesiones.";
          });
        }}
      >
        {[
          ["current", "Contraseña actual", "current-password"],
          ["password", "Nueva contraseña", "new-password"],
          ["again", "Repite la nueva contraseña", "new-password"],
        ].map(([name, label, complete]) => (
          <label key={name}>
            {label}
            <input
              type="password"
              name={name}
              required
              minLength={name === "current" ? 1 : 12}
              maxLength={128}
              autoComplete={complete}
            />
          </label>
        ))}
        <button className="primary" disabled={busy}>
          <KeyRound />
          Cambiar contraseña
        </button>
      </form>
    </div>
  );
}
