import cytoscape, { type Core } from "cytoscape";
import { useEffect, useRef } from "react";
import { Plus, Minus, Maximize2, Shuffle } from "lucide-react";
import { colors, Point, Edge } from "./network";
type Props = {
  nodes: Point[];
  edges: Edge[];
  selected: string;
  select: (id: string) => void;
  dark: boolean;
};
export default function MapCanvas({
  nodes,
  edges,
  selected,
  select,
  dark,
}: Props) {
  const canvas = useRef<HTMLDivElement>(null),
    instance = useRef<Core | null>(null);
  const positions = useRef(new Map<string, { x: number; y: number }>());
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
            name: p.title.length > 24 ? p.title.slice(0, 23) + "…" : p.title,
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
    const cache = positions.current;
    if (nodes.every((p) => cache.has(p.id))) {
      cy.nodes().positions((n) => cache.get(n.id())!);
      fit(cy);
    } else arrange(cy);
    const observer = new ResizeObserver(() => cy.resize());
    observer.observe(canvas.current);
    return () => {
      observer.disconnect();
      cy.nodes().forEach((n) => {
        cache.set(n.id(), { ...n.position() });
      });
      instance.current = null;
      cy.destroy();
    };
  }, [nodes, edges, dark]);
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
  function arrange(cy: Core) {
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
    layout.one("layoutstop", () => fit(cy));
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
          onClick={() => instance.current && arrange(instance.current)}
        >
          <Shuffle />
        </button>
      </div>
    </div>
  );
}
