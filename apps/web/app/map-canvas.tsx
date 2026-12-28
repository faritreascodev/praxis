import cytoscape, { type Core } from "cytoscape";
import type { Positions, Position } from "./positions";
import { useState, useEffect, useRef } from "react";
import { Plus, Minus, Maximize2, Shuffle, Undo2 } from "lucide-react";
import { colors, Point, Edge } from "./network";
type Props = {
  positions: Positions;
  nodes: Point[];
  edges: Edge[];
  selected: string;
  select: (id: string) => void;
  dark: boolean;
};
export default function MapCanvas({
  positions,
  nodes,
  edges,
  selected,
  select,
  dark,
}: Props) {
  const canvas = useRef<HTMLDivElement>(null),
    instance = useRef<Core | null>(null);
  const [undo, remember] = useState<Position[]>([]);
  const read = (cy: Core) =>
    cy
      .nodes()
      .map((n) => ({ id: n.id(), x: n.position("x"), y: n.position("y") }));
  function redistribute(cy: Core) {
    remember(read(cy));
    arrange(cy, true);
  }
  function revert() {
    const cy = instance.current;
    if (!cy) return;
    for (const row of undo)
      cy.getElementById(row.id).position({ x: row.x, y: row.y });
    positions.save(undo);
    remember([]);
    fit(cy);
  }
  const callback = useRef(select);
  useEffect(() => {
    callback.current = select;
  }, [select]);
  useEffect(() => {
    if (!canvas.current || !nodes.length) return;
    const cy = cytoscape({
      container: canvas.current,
      elements: [
        ...nodes.map((p) => ({
          data: {
            id: p.id,
            name: p.title.length > 36 ? p.title.slice(0, 35) + "…" : p.title,
            color: colors[p.kind],
          },
        })),
        ...edges.map((edge, i) => ({
          data: { id: "e" + i, source: edge.source, target: edge.target },
          classes: edge.manual ? "manual" : "",
        })),
      ],
      minZoom: 0.07,
      maxZoom: 3,
      boxSelectionEnabled: false,
      selectionType: "single",
      autounselectify: true,
      style: [
        {
          selector: "node",
          style: {
            label: "data(name)",
            "background-color": "data(color)",
            color: dark ? "#f4f5fa" : "#263453",
            "font-size": 12,
            "font-weight": "normal",
            "text-valign": "bottom",
            "text-margin-y": 8,
            "text-wrap": "wrap",
            "text-max-width": "112px",
            "text-background-color": dark ? "#191a20" : "#ffffff",
            "text-background-opacity": 0.85,
            "text-background-padding": "2px",
            width: 23,
            height: 23,
            "border-color": dark ? "#252735" : "#ffffff",
            "border-width": 3,
          },
        },
        {
          selector: "edge",
          style: {
            width: 1.6,
            "line-color": dark ? "#56627d" : "#b5bfd3",
            "curve-style": "bezier",
            "target-arrow-shape": "triangle",
            "target-arrow-color": dark ? "#56627d" : "#b5bfd3",
            "arrow-scale": 0.75,
          },
        },
        {
          selector: ".manual",
          style: {
            "line-style": "dashed",
            "line-color": "#8b79da",
            "target-arrow-shape": "none",
          },
        },
        {
          selector: "node.active",
          style: {
            "border-color": "#a99bf0",
            "border-width": 5,
            width: 33,
            height: 33,
            "font-weight": "bold",
            "z-index": 9,
          },
        },
        {
          selector: "edge.near",
          style: { width: 2.8, "line-color": "#8677df" },
        },
        { selector: ".dim", style: { opacity: 0.37 } },
      ],
      layout: { name: "preset", fit: false },
    });
    instance.current = cy;
    cy.on("tap", "node", (event) => callback.current(event.target.id()));
    cy.on("mouseover", "node", () => {
      if (canvas.current) canvas.current.style.cursor = "pointer";
    });
    cy.on("mouseout", "node", () => {
      if (canvas.current) canvas.current.style.cursor = "grab";
    });
    remember([]);
    const cache = positions.points;
    const placed = nodes.filter((n) => cache.has(n.id));
    if (placed.length) {
      let right = -Infinity,
        top = Infinity;
      for (const p of placed) {
        const { x, y } = cache.get(p.id)!;
        right = Math.max(right, x);
        top = Math.min(top, y);
      }
      let index = 0;
      const columns = Math.ceil(Math.sqrt(nodes.length - placed.length));
      cy.nodes().positions((n) => {
        const saved = cache.get(n.id());
        if (saved) return { x: saved.x, y: saved.y };
        const i = index++;
        return {
          x: right + 160 * (1 + (i % columns)),
          y: top + 110 * Math.floor(i / columns),
        };
      });
      fit(cy);
    } else arrange(cy);
    const missing = nodes.some((n) => !cache.has(n.id));
    if (missing) positions.save(read(cy));
    cy.on("dragfree", "node", (e) => {
      const n = e.target;
      positions.save([{ id: n.id(), x: n.position("x"), y: n.position("y") }]);
      remember([]);
    });
    const observer = new ResizeObserver(() => cy.resize());
    observer.observe(canvas.current);
    return () => {
      observer.disconnect();

      instance.current = null;
      cy.destroy();
    };
  }, [nodes, edges, dark, positions]);
  useEffect(() => {
    const cy = instance.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass("active near dim");
      const item = cy.getElementById(selected);
      if (item.nonempty()) {
        item.addClass("active");
        item.connectedEdges().addClass("near");
        if (item.degree() > 0)
          cy.elements().difference(item.closedNeighborhood()).addClass("dim");
        const pos = item.renderedPosition();
        if (pos.x < 0 || pos.y < 0 || pos.x > cy.width() || pos.y > cy.height())
          cy.center(item);
      }
    });
  }, [selected, nodes, edges, dark]);
  function arrange(cy: Core, persist = false) {
    const count = cy.nodes().length;
    if (count === 1) {
      cy.center();
      return;
    }
    const layout =
      cy.edges().length && count < 160
        ? cy.layout({
            name: "cose",
            animate: false,
            randomize: true,
            nodeRepulsion: () => 800000,
            idealEdgeLength: () => 130,
            componentSpacing: 130,
            numIter: 450,
            padding: 60,
            fit: false,
          })
        : cy.layout({
            name: "grid",
            avoidOverlap: true,
            nodeDimensionsIncludeLabels: true,
            padding: 50,
            fit: false,
          });
    layout.one("layoutstop", () => {
      fit(cy);
      if (persist) positions.save(read(cy));
    });
    layout.run();
  }
  function fit(cy = instance.current) {
    if (!cy) return;
    cy.fit(undefined, 48);
    if (cy.zoom() > 1.3) {
      cy.zoom(1.3);
      cy.center();
    }
  }
  function zoom(factor: number) {
    const cy = instance.current;
    if (cy)
      cy.zoom({
        level: cy.zoom() * factor,
        renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
      });
  }
  return (
    <div className="map">
      <div
        className="canvas"
        ref={canvas}
        aria-label="Grafo interactivo. Usa la lista para seleccionar con teclado."
      />
      <div className="mapTools">
        <button aria-label="Acercar" onClick={() => zoom(1.25)}>
          <Plus />
        </button>
        <button aria-label="Alejar" onClick={() => zoom(0.8)}>
          <Minus />
        </button>
        <button aria-label="Ajustar vista" onClick={() => fit()}>
          <Maximize2 />
        </button>
        <button
          aria-label="Redistribuir"
          disabled={nodes.length < 2}
          onClick={() => instance.current && redistribute(instance.current)}
        >
          <Shuffle />
        </button>
        {undo.length > 0 && (
          <button aria-label="Deshacer distribución" onClick={revert}>
            <Undo2 />
          </button>
        )}
      </div>
    </div>
  );
}
