import { useConnection } from "./offline/panel";
import { offlineSearch } from "./offline/search";
import { useEffect, useState } from "react";
import {
  Search,
  Network as MapIcon,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import { Data, states } from "./model";
import { colors, kinds, Network, Point } from "./network";
import "./discover.css";
type Results = {
  items: { id: string; excerpt: string; day: string | null }[];
  more: boolean;
};
export function Discover({
  net,
  data,
  open,
  explore,
  params,
  set,
}: {
  net: Network;
  data: Data;
  open: (p: Point) => void;
  explore: (id: string) => void;
  params: Record<string, string>;
  set: (p: Record<string, string>) => void;
}) {
  const connection = useConnection();
  const local =
    connection.enabled && (connection.offline || connection.pending > 0);
  const [response, show] = useState<Results | null>(null),
    [error, fail] = useState("");
  const offset = Number(params.offset || 0);
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v),
  ).toString();
  useEffect(() => {
    const controller = new AbortController();
    show(null);
    fail("");
    if (params.from && params.to && params.from > params.to) {
      fail("La fecha final debe ser igual o posterior al inicio.");
      return;
    }
    const timer = setTimeout(async () => {
      try {
        if (local) {
          show(offlineSearch(data, params));
          return;
        }
        const result = await fetch("/api/v1/search?" + query, {
          signal: controller.signal,
        });
        if (!result.ok)
          throw Error(
            result.status === 401
              ? "Sesión caducada. Recarga para entrar de nuevo."
              : "No se pudo buscar. Revisa los filtros.",
          );
        const body: Results = await result.json();
        if (!controller.signal.aborted) show(body);
      } catch (e) {
        if (!controller.signal.aborted) fail((e as Error).message);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, net, params.from, params.to, local]);
  function field(key: string) {
    return {
      value: params[key] || "",
      onChange: (e: { target: { value: string } }) =>
        set({
          ...params,
          ...(key === "kind" ? { notebook: "", pinned: "", state: "" } : {}),
          [key]: e.target.value,
          offset: "",
        }),
    };
  }
  return (
    <div className="discover">
      {local && (
        <small>Buscando en la copia local. El orden puede variar.</small>
      )}
      <div className="nodeQuery">
        <Search />
        <input
          type="search"
          autoFocus
          maxLength={180}
          placeholder="Buscar texto, frase o #etiqueta…"
          aria-label="Consulta"
          {...field("q")}
        />
        <button onClick={() => set({})}>
          <RotateCcw />
          Limpiar
        </button>
      </div>
      <small>
        Usa comillas para frases, OR para alternativas y − para excluir. Ejemplo
        «diseño OR arquitectura -borrador».
      </small>
      <div className="facets">
        <label>
          Tipo
          <select {...field("kind")}>
            <option value="">Todos</option>
            {Object.entries(kinds).map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Proyecto
          <select {...field("project")}>
            <option value="">Todos</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Desde
          <input type="date" {...field("from")} />
        </label>
        <label>
          Hasta
          <input type="date" {...field("to")} />
        </label>
        {params.kind === "notes" && (
          <>
            <label>
              Cuaderno
              <select {...field("notebook")}>
                <option value="">Todos</option>
                {Array.from(new Set(data.notes.map((n) => n.notebook))).map(
                  (n) => (
                    <option key={n}>{n}</option>
                  ),
                )}
              </select>
            </label>
            <label className="line">
              <input
                type="checkbox"
                checked={!!params.pinned}
                onChange={(e) =>
                  set({
                    ...params,
                    pinned: e.target.checked ? "true" : "",
                    offset: "",
                  })
                }
              />{" "}
              Solo fijadas
            </label>
          </>
        )}
        {params.kind === "tasks" && (
          <label>
            Estado
            <select {...field("state")}>
              <option value="">Todos</option>
              {Object.entries(states).map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {(params.from || params.to) && (
        <small>
          Notas por fecha de edición UTC. Los demás registros usan su fecha de
          agenda o contable. Se omiten los que no tienen fecha.
        </small>
      )}
      <div role="status">
        {error ||
          (!response
            ? "Buscando…"
            : response.items.length
              ? "Resultados " +
                (offset + 1) +
                " – " +
                (offset + response.items.length)
              : "Sin resultados. Prueba con menos filtros.")}
      </div>
      {response?.items.map((hit) => {
        const p = net.points.get(hit.id);
        return p ? (
          <div className="hit" key={p.id}>
            <button onClick={() => open(p)}>
              <small>
                <i style={{ background: colors[p.kind] }} />
                {kinds[p.kind]} {hit.day}
              </small>
              <b>{p.title}</b>
              <span>{hit.excerpt || p.detail}</span>
            </button>
            <button
              aria-label={"Ubicar " + p.title + " en el grafo"}
              onClick={() => explore(p.id)}
            >
              <MapIcon />
              Grafo
            </button>
          </div>
        ) : null;
      })}
      {(!!offset || response?.more) && (
        <div className="line">
          <button
            disabled={!offset}
            onClick={() => set({ ...params, offset: String(offset - 25) })}
          >
            <ChevronLeft />
            Anterior
          </button>
          <button
            disabled={!response?.more}
            onClick={() => set({ ...params, offset: String(offset + 25) })}
          >
            Siguiente
            <ChevronRight />
          </button>
        </div>
      )}
    </div>
  );
}
