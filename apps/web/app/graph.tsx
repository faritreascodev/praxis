import type { Positions } from "./positions";
import { useEffect, useSyncExternalStore, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Link2,
  Unlink,
  Network as GraphIcon,
  Check,
  Search,
} from "lucide-react";
import { colors, fold, kinds, Network, Point, Relation, Kind } from "./network";
import MapCanvas from "./map-canvas";
import "./graph.css";

type Props = {
  positions: Positions;
  net: Network;
  id: string;
  select: (id: string) => void;
  open: (p: Point) => void;
  write: (edge: Relation, remove?: boolean) => void;
  busy: boolean;
  dark: boolean;
};
export default function Graph({
  positions,
  net,
  id,
  select,
  open,
  write,
  busy,
  dark,
}: Props) {
  const state = useSyncExternalStore(
    positions.subscribe,
    positions.snapshot,
    positions.snapshot,
  );
  useEffect(() => {
    void positions.load();
    window.addEventListener("online", positions.send);
    return () => window.removeEventListener("online", positions.send);
  }, [positions]);
  const [hidden, hide] = useState<Kind[]>([]),
    [focus, limit] = useState(false),
    [query, search] = useState("");
  const all = useMemo(() => Array.from(net.points.values()), [net]);
  const active = net.points.get(id) || all[0];
  const neighbors = net.adjacent.get(active?.id) || [];
  const root = focus ? active?.id : "";
  const { nodes, edges } = useMemo(() => {
    const near = new Set(net.adjacent.get(root)?.map((x) => x.point.id));
    const nodes = all.filter(
      (p) =>
        !hidden.includes(p.kind) && (!root || root === p.id || near.has(p.id)),
    );
    const ids = new Set(nodes.map((n) => n.id));
    return {
      nodes,
      edges: net.edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
    };
  }, [net, hidden, root, all]);
  function choose(p: Point) {
    select(p.id);
    search("");
    if (hidden.includes(p.kind)) hide(hidden.filter((k) => k !== p.kind));
  }
  if (!active)
    return (
      <div className="empty">
        <GraphIcon />
        <h3>Tu mapa empieza con una idea</h3>Pulsa N para escribir una nota o T
        para crear una tarea.
      </div>
    );
  return (
    <div className="brain">
      <div className="legend">
        {(Object.keys(kinds) as Kind[]).map((k) => (
          <button
            key={k}
            aria-pressed={!hidden.includes(k)}
            onClick={() =>
              hide(
                hidden.includes(k)
                  ? hidden.filter((t) => t !== k)
                  : [...hidden, k],
              )
            }
          >
            <i style={{ background: colors[k] }} />
            {kinds[k]}
          </button>
        ))}
        <button aria-pressed={focus} onClick={() => limit(!focus)}>
          <GraphIcon />
          Solo vecinos
        </button>
      </div>
      <div className="graphGrid">
        <div>
          {state === "idle" || state === "loading" ? (
            <div className="empty" role="status">
              Recuperando posiciones…
            </div>
          ) : state === "unavailable" ? (
            <button onClick={positions.load}>
              No se pudo cargar la distribución. Reintentar
            </button>
          ) : nodes.length ? (
            <MapCanvas
              positions={positions}
              nodes={nodes}
              edges={edges}
              selected={active.id}
              select={select}
              dark={dark}
            />
          ) : (
            <button onClick={() => hide([])}>Restablecer filtros</button>
          )}
          <small>
            <span role="status">
              {state === "saving" ? (
                "Guardando…"
              ) : state === "saved" ? (
                "Posiciones guardadas · "
              ) : state === "error" ? (
                <button onClick={positions.send}>
                  Sin guardar · Reintentar
                </button>
              ) : null}
            </span>
            {nodes.length} {nodes.length === 1 ? "elemento" : "elementos"} ·{" "}
            {edges.length} {edges.length === 1 ? "conexión" : "conexiones"} ·
            Arrastra para mover y usa la rueda para ampliar.
          </small>
        </div>
        <div className="inspector">
          <div className="nodeLookup">
            <Search />
            <input
              placeholder="Localizar en el grafo"
              aria-label="Localizar en el grafo"
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          {query && (
            <div className="matches">
              {all
                .filter((p) => fold(p.title).includes(fold(query)))
                .map((p) => (
                  <button key={p.id} onClick={() => choose(p)}>
                    <small>{kinds[p.kind]}</small>
                    {p.title}
                  </button>
                ))}
            </div>
          )}
          <label className="srOnly" htmlFor="nodes">
            Elemento activo
          </label>
          <select
            id="nodes"
            value={active.id}
            onChange={(e) => choose(net.points.get(e.target.value)!)}
          >
            {all.map((p) => (
              <option value={p.id} key={p.id}>
                {kinds[p.kind]} · {p.title}
              </option>
            ))}
          </select>
          <div aria-live="polite">
            <h3>{active.title}</h3>
            {hidden.includes(active.kind) && (
              <button onClick={() => choose(active)}>
                Mostrar elemento oculto
              </button>
            )}
            <p>{active.detail}</p>
          </div>
          <button className="primary" onClick={() => open(active)}>
            Abrir {kinds[active.kind].toLowerCase()}
            <ArrowUpRight />
          </button>
          <LinkForm
            key={active.id}
            current={active}
            all={all}
            write={write}
            busy={busy}
          />
          <h4>Conexiones · {neighbors.length}</h4>
          {!neighbors.length && (
            <small>
              Conecta este elemento con otro registro para verlos juntos.
            </small>
          )}
          {neighbors.map(({ point, edge }, i) => (
            <div className="line related" key={i}>
              <button onClick={() => choose(point)}>
                <i style={{ background: colors[point.kind] }} />
                <span>
                  {point.title}
                  <small>
                    {edge.label === kinds[point.kind]
                      ? edge.label
                      : edge.label + " · " + kinds[point.kind]}
                  </small>
                </span>
              </button>
              {edge.manual && (
                <button
                  disabled={busy}
                  aria-label={"Desvincular " + point.title}
                  onClick={() => {
                    if (
                      confirm(
                        "¿Quitar el enlace con " +
                          point.title +
                          "? Se conservarán ambos registros.",
                      )
                    )
                      write(edge, true);
                  }}
                >
                  <Unlink />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      <small>
        Las flechas indican relaciones de origen. Las líneas discontinuas son
        vínculos manuales que puedes quitar aquí.
      </small>
    </div>
  );
}
function LinkForm({
  current,
  all,
  write,
  busy,
}: {
  current: Point;
  all: Point[];
  write: Props["write"];
  busy: boolean;
}) {
  const [expanded, set] = useState(false),
    [target, pick] = useState(""),
    [q, search] = useState("");
  if (!expanded)
    return (
      <button onClick={() => set(true)}>
        <Link2 />
        Conectar
      </button>
    );
  const results = all.filter(
    (n) =>
      n.id !== current.id &&
      fold(kinds[n.kind] + " " + n.title + " " + n.detail).includes(fold(q)),
  );
  return (
    <form
      className="linker"
      onSubmit={(e) => {
        e.preventDefault();
        const label = String(new FormData(e.currentTarget).get("label")).trim();
        if (target && label) {
          write({ source: current.id, target, label });
          set(false);
        }
      }}
    >
      <input
        type="search"
        placeholder="Buscar destino…"
        aria-label="Buscar destino"
        value={q}
        onChange={(e) => {
          search(e.target.value);
          pick("");
        }}
      />
      <select
        aria-label="Destino"
        required
        value={target}
        onChange={(e) => pick(e.target.value)}
      >
        <option value="">
          {results.length ? "Elegir registro" : "Sin coincidencias"}
        </option>
        {results.map((n) => (
          <option key={n.id} value={n.id}>
            {kinds[n.kind]} · {n.title}
          </option>
        ))}
      </select>
      <label>
        Relación
        <input
          name="label"
          maxLength={64}
          required
          defaultValue="Relacionado"
          pattern=".*\S.*"
        />
      </label>
      <small>Si ya existe un vínculo manual, se actualizará su nombre.</small>
      <div className="line">
        <button type="button" onClick={() => set(false)}>
          Cancelar
        </button>
        <button className="primary" disabled={busy || !target}>
          <Check />
          Vincular
        </button>
      </div>
    </form>
  );
}
