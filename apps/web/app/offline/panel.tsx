import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  CloudCheck,
  CloudOff,
  CloudDownload,
  RotateCw,
  TriangleAlert,
  X,
} from "lucide-react";
import { subscribe, snapshot, sync, enable, disable } from "./client";
import { find, type Payload, type Choice } from "./operations";
import { states, type State, type Data } from "../model";
import "./panel.css";
export const useConnection = () =>
  useSyncExternalStore(subscribe, snapshot, snapshot);
function Detail({ row, label }: { row?: Payload; label: string }) {
  return (
    <div>
      <h4>{label}</h4>
      {row ? (
        <>
          <b>{String(row.title || row.name || row.label || "Registro")}</b>
          <p>
            {[
              row.day,
              row.starts,
              row.ends,
              states[row.state as State],
              row.notebook,
              row.body,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </>
      ) : (
        <p>Sin registro</p>
      )}
    </div>
  );
}
export function OfflinePanel({ data }: { data: Data }) {
  const state = useConnection();
  const trigger = useRef<HTMLButtonElement>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [ready, mark] = useState(false);
  const [name, rename] = useState("");
  const issue = state.conflict,
    c = issue?.change;
  const local = c && (find(data, c.path, c.id) || c.body);
  const status = state.syncing
    ? "Sincronizando"
    : issue
      ? "Revisar cambios"
      : state.offline
        ? "Sin conexión"
        : state.pending
          ? "Pendientes"
          : state.enabled
            ? "Al día"
            : "Modo offline";
  const Icon = issue
    ? TriangleAlert
    : state.offline
      ? CloudOff
      : state.syncing || state.pending
        ? RotateCw
        : state.enabled
          ? CloudCheck
          : CloudDownload;
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.ready.then(() => mark(true));
  }, []);
  async function toggle() {
    wait(true);
    fail("");
    try {
      if (state.enabled) await disable();
      else await enable();
    } catch (e) {
      fail(
        e instanceof TypeError
          ? "Comprueba la conexión e inténtalo de nuevo."
          : (e as Error).message,
      );
    } finally {
      wait(false);
    }
  }
  const resolve = (choice: Choice) => void sync(choice, name);
  return (
    <>
      <button
        ref={trigger}
        className="syncButton"
        data-warning={!!issue || state.offline}
        aria-label={"Sincronización · " + status}
        onClick={() => ref.current?.showModal()}
      >
        <Icon />
        <span>{status}</span>
        {!!state.pending && <b>{state.pending}</b>}
      </button>
      <div role="status" className="srOnly">
        {status} · {state.pending} cambios pendientes
      </div>
      <dialog
        ref={ref}
        className="syncPanel"
        aria-labelledby="syncTitle"
        onClose={() => {
          fail("");
          trigger.current?.focus();
        }}
      >
        <div className="line">
          <Icon />
          <h2 id="syncTitle">
            {issue ? "Resolver conflicto" : "Sincronización"}
          </h2>
          <button
            aria-label="Cerrar sincronización"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        {state.enabled ? (
          <>
            <p role="status">
              {status} · {state.pending}{" "}
              {state.pending === 1 ? "cambio pendiente" : "cambios pendientes"}
            </p>
            {state.confirmed && (
              <small>
                Última confirmación ·{" "}
                {new Date(state.confirmed).toLocaleString("es")}
              </small>
            )}
            {issue && c ? (
              <>
                <p>
                  Revisa las dos versiones antes de continuar. Los cambios
                  pendientes se enviarán en orden.
                </p>
                <div className="compare">
                  <Detail label="Este dispositivo" row={local} />
                  <Detail label="Servidor" row={issue.remote} />
                </div>
                {c.path === "projects" ? (
                  <label>
                    Otro nombre para el proyecto
                    <input
                      maxLength={80}
                      value={name}
                      onChange={(e) => rename(e.target.value)}
                    />
                  </label>
                ) : null}
                <div className="choicesSync">
                  {c.path === "projects" ? (
                    <button
                      className="primary"
                      disabled={state.syncing || !name.trim()}
                      onClick={() => resolve("rename")}
                    >
                      Renombrar y enviar
                    </button>
                  ) : null}
                  {issue.code === 409 && c.method !== "POST" && (
                    <button
                      disabled={state.syncing}
                      onClick={() => resolve("mine")}
                    >
                      Conservar mis cambios
                    </button>
                  )}
                  {c.method === "PUT" &&
                    !/^(projects|reviews)\//.test(c.path) &&
                    [404, 409].includes(issue.code) && (
                      <button
                        className="primary"
                        disabled={state.syncing}
                        onClick={() => resolve("copy")}
                      >
                        Guardar como copia
                      </button>
                    )}
                  <button
                    disabled={state.syncing}
                    onClick={() => {
                      if (
                        confirm(
                          "¿Descartar los cambios locales de este registro?",
                        )
                      )
                        resolve("server");
                    }}
                  >
                    Usar versión del servidor
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>
                  Los cambios se guardan en este navegador y se envían al volver
                  a conectarte con PRAXIS abierto. Para consultar versiones
                  necesitas conexión.
                </p>
                <div className="choicesSync">
                  <button
                    className="primary"
                    disabled={state.syncing}
                    onClick={() => sync()}
                  >
                    Sincronizar ahora
                  </button>
                  <button
                    disabled={busy || !!state.pending || state.offline}
                    onClick={toggle}
                  >
                    Eliminar copia local
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <p>
              Activa el acceso sin conexión solo en un dispositivo de confianza.
              Este navegador conservará tus notas, tareas, proyectos, calendario
              y contabilidad hasta que elimines la copia o cierres sesión.
            </p>
            <p>
              Abre PRAXIS con conexión antes de salir. Tu sesión debe seguir
              vigente. Si caduca, vuelve a identificarte para sincronizar.
            </p>
            {!ready && (
              <p>
                {process.env.NODE_ENV === "production"
                  ? "Preparando la aplicación. Si no avanza, comprueba que tu navegador permita almacenamiento y service workers."
                  : "Para trabajar sin red, abre la compilación de producción."}
              </p>
            )}
            <button
              className="primary"
              disabled={!ready || busy || state.offline}
              onClick={toggle}
            >
              {busy ? "Preparando…" : "Activar sin conexión"}
            </button>
          </>
        )}
        {(error || state.error) && <p role="alert">{error || state.error}</p>}
      </dialog>
    </>
  );
}
