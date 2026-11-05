"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";

export interface GraphNode {
  key: string;
  label: string;
  color: string;
  connected: boolean;
  connectedAt: string | null;
}

interface Props {
  nodes: GraphNode[];
  editable: boolean;
  onToggle?: (key: string, connected: boolean) => void;
}

type Pt = { x: number; y: number };

const LAYOUTS = {
  wide: { w: 1000, h: 600, rx: 365, ry: 215, node: { w: 224, h: 76 }, done: { w: 210, h: 116 }, font: 19, doneFont: 40 },
  tall: { w: 620, h: 940, rx: 185, ry: 335, node: { w: 236, h: 82 }, done: { w: 230, h: 128 }, font: 22, doneFont: 44 },
};

/** Point where the ray from a rectangle's centre toward `to` leaves the rectangle. */
function edgePoint(c: Pt, w: number, h: number, to: Pt): Pt {
  const dx = to.x - c.x;
  const dy = to.y - c.y;
  if (!dx && !dy) return c;
  const sx = dx ? w / 2 / Math.abs(dx) : Infinity;
  const sy = dy ? h / 2 / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  return { x: c.x + dx * s, y: c.y + dy * s };
}

/** Smooth S-curve, like a cable hanging between two sockets. */
function cable(a: Pt, b: Pt) {
  const horizontal = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) * 0.6;
  if (horizontal) {
    const mx = (b.x - a.x) * 0.55;
    return `M ${a.x} ${a.y} C ${a.x + mx} ${a.y}, ${b.x - mx} ${b.y}, ${b.x} ${b.y}`;
  }
  const my = (b.y - a.y) * 0.55;
  return `M ${a.x} ${a.y} C ${a.x} ${a.y + my}, ${b.x} ${b.y - my}, ${b.x} ${b.y}`;
}

export function ProgressGraph({ nodes, editable, onToggle }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<"wide" | "tall">("wide");
  const [drag, setDrag] = useState<{ key: string; p: Pt } | null>(null);
  const [burst, setBurst] = useState(0);
  const L = LAYOUTS[mode];
  const center = { x: L.w / 2, y: L.h / 2 };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setMode(e.contentRect.width < 640 ? "tall" : "wide"));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const placed = useMemo(() => {
    const n = nodes.length;
    return nodes.map((node, i) => {
      // Start top-left and go clockwise, like the sketch; spread evenly for any number of nodes.
      const a = -Math.PI * 0.78 + (i / n) * Math.PI * 2;
      const c = { x: center.x + Math.cos(a) * L.rx, y: center.y + Math.sin(a) * L.ry };
      const port = edgePoint(c, L.node.w, L.node.h, center);
      const dock = edgePoint(center, L.done.w, L.done.h, c);
      return { ...node, c, port, dock, path: cable(port, dock) };
    });
  }, [nodes, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = nodes.length > 0 && nodes.every((n) => n.connected);
  const count = nodes.filter((n) => n.connected).length;

  const toSvg = useCallback((e: { clientX: number; clientY: number }): Pt => {
    const s = svg.current!;
    const pt = s.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = s.getScreenCTM();
    const r = m ? pt.matrixTransform(m.inverse()) : pt;
    return { x: r.x, y: r.y };
  }, []);

  const overDone = (p: Pt) => Math.abs(p.x - center.x) < L.done.w / 2 + 70 && Math.abs(p.y - center.y) < L.done.h / 2 + 70;

  const connect = (key: string, on: boolean) => {
    if (on) {
      setBurst((b) => b + 1);
      try {
        navigator.vibrate?.(18);
      } catch {}
    }
    onToggle?.(key, on);
  };

  const startDrag = (key: string, e: React.PointerEvent) => {
    if (!editable) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDrag({ key, p: toSvg(e) });
  };
  const moveDrag = (e: React.PointerEvent) => {
    if (drag) setDrag({ key: drag.key, p: toSvg(e) });
  };
  const endDrag = () => {
    if (!drag) return;
    if (overDone(drag.p)) connect(drag.key, true);
    setDrag(null);
  };

  const dragging = drag ? placed.find((n) => n.key === drag.key) : null;
  const snapped = drag ? overDone(drag.p) : false;
  const tempPath = dragging && drag ? cable(dragging.port, snapped ? dragging.dock : drag.p) : null;

  return (
    <div ref={wrap} className="relative w-full select-none">
      <svg
        ref={svg}
        viewBox={`0 0 ${L.w} ${L.h}`}
        className="block w-full"
        style={{ touchAction: editable ? "none" : "auto" }}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => setDrag(null)}
        role="img"
        aria-label={`Progress: ${count} of ${nodes.length} parts done`}
      >
        <defs>
          <filter id="pg-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <linearGradient id="pg-done" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff3b57" />
            <stop offset="1" stopColor="#690E22" />
          </linearGradient>
          <pattern id="pg-dots" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.4" fill="#0b0b0d" opacity="0.07" />
          </pattern>
        </defs>
        <rect width={L.w} height={L.h} fill="url(#pg-dots)" />

        {/* Pending guides */}
        {placed.map((n) =>
          n.connected || drag?.key === n.key ? null : (
            <path key={`g-${n.key}`} d={n.path} fill="none" stroke="#0b0b0d" strokeOpacity="0.1" strokeWidth="2.5" strokeDasharray="2 10" strokeLinecap="round" />
          ),
        )}

        {/* Live cables */}
        {placed.map((n) =>
          n.connected ? (
            <g key={`c-${n.key}-${n.connectedAt ?? ""}`} className="pg-cable">
              <path id={`pg-path-${n.key}`} d={n.path} fill="none" stroke={n.color} strokeWidth="14" strokeOpacity="0.28" filter="url(#pg-glow)" />
              <path d={n.path} fill="none" stroke={n.color} strokeWidth="5" strokeLinecap="round" pathLength={1} className="pg-draw" />
              {/* One ball per cable, flowing toward DONE */}
              <g className="pg-ball" style={{ animationDelay: "0.6s" }}>
                <circle r="11" fill={n.color} opacity="0.3">
                  <animateMotion dur="2.4s" repeatCount="indefinite" begin="0.7s" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.45 0 0.55 1">
                    <mpath href={`#pg-path-${n.key}`} />
                  </animateMotion>
                </circle>
                <circle r="6.5" fill={n.color} stroke="#fff" strokeWidth="2.5">
                  <animateMotion dur="2.4s" repeatCount="indefinite" begin="0.7s" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.45 0 0.55 1">
                    <mpath href={`#pg-path-${n.key}`} />
                  </animateMotion>
                </circle>
              </g>
            </g>
          ) : null,
        )}

        {/* Cable being dragged */}
        {tempPath && dragging && (
          <g pointerEvents="none">
            <path d={tempPath} fill="none" stroke={dragging.color} strokeWidth="12" strokeOpacity={snapped ? 0.35 : 0.15} filter="url(#pg-glow)" />
            <path d={tempPath} fill="none" stroke={dragging.color} strokeWidth="4.5" strokeLinecap="round" strokeDasharray={snapped ? undefined : "10 8"} />
            <circle cx={snapped ? dragging.dock.x : drag!.p.x} cy={snapped ? dragging.dock.y : drag!.p.y} r={snapped ? 10 : 8} fill={dragging.color} stroke="#fff" strokeWidth="3" />
          </g>
        )}

        {/* DONE */}
        <g transform={`translate(${center.x} ${center.y})`} data-done>
          <g key={burst} className={burst ? "pg-bump" : undefined}>
            {done && <rect x={-L.done.w / 2 - 14} y={-L.done.h / 2 - 14} width={L.done.w + 28} height={L.done.h + 28} rx="34" fill="#E31737" opacity="0.18" className="pg-pulse" />}
            {snapped && <rect x={-L.done.w / 2 - 10} y={-L.done.h / 2 - 10} width={L.done.w + 20} height={L.done.h + 20} rx="30" fill="none" stroke={dragging?.color} strokeWidth="3" strokeDasharray="8 7" className="pg-spin" />}
            <rect
              x={-L.done.w / 2}
              y={-L.done.h / 2}
              width={L.done.w}
              height={L.done.h}
              rx="24"
              fill={done ? "url(#pg-done)" : "#0B0B0D"}
              style={{ filter: "drop-shadow(0 18px 30px rgba(11,11,13,0.28))" }}
            />
            <text y={-4} textAnchor="middle" fill="#fff" fontSize={L.doneFont} fontWeight="700" letterSpacing="-1.5" style={{ fontFamily: "var(--font-geist-sans)" }}>
              DONE
            </text>
            <text y={L.doneFont * 0.78} textAnchor="middle" fill="#fff" opacity="0.6" fontSize={L.font * 0.78} style={{ fontFamily: "var(--font-geist-mono)" }}>
              {done ? "ALL PARTS COMPLETE" : `${count} / ${nodes.length} CONNECTED`}
            </text>
          </g>
          {burst > 0 && <circle key={`r${burst}`} r={L.done.w / 2} fill="none" stroke="#E31737" strokeWidth="3" className="pg-ripple" />}
        </g>

        {/* Nodes */}
        {placed.map((n) => (
          <g key={n.key} transform={`translate(${n.c.x} ${n.c.y})`} data-node={n.key} data-connected={n.connected ? "true" : "false"}>
            <rect
              x={-L.node.w / 2}
              y={-L.node.h / 2}
              width={L.node.w}
              height={L.node.h}
              rx="20"
              fill="#fff"
              stroke={n.connected ? n.color : "#0b0b0d"}
              strokeOpacity={n.connected ? 0.9 : 0.1}
              strokeWidth={n.connected ? 2.5 : 1.5}
              style={{ filter: "drop-shadow(0 10px 22px rgba(11,11,13,0.12))", transition: "stroke 0.4s" }}
            />
            <circle cx={-L.node.w / 2 + 30} cy={0} r="13" fill={n.connected ? n.color : "#f1f1f2"} style={{ transition: "fill 0.4s" }} />
            {n.connected ? (
              <path d={`M ${-L.node.w / 2 + 24} 0 l 4.5 4.5 l 8 -9`} stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <circle cx={-L.node.w / 2 + 30} cy={0} r="4" fill={n.color} />
            )}
            <text x={-L.node.w / 2 + 54} y={-3} fontSize={L.font} fontWeight="600" fill="#0b0b0d" letterSpacing="-0.4" style={{ fontFamily: "var(--font-geist-sans)" }}>
              {n.label}
            </text>
            <text x={-L.node.w / 2 + 54} y={L.font * 0.95} fontSize={L.font * 0.62} fill={n.connected ? n.color : "#8b8a87"} letterSpacing="1.2" style={{ fontFamily: "var(--font-geist-mono)" }}>
              {n.connected ? "DONE" : "IN PROGRESS"}
            </text>
          </g>
        ))}

        {/* Ports (drag handles) — drawn last so they sit on top */}
        {placed.map((n) => (
          <g key={`p-${n.key}`}>
            <circle cx={n.port.x} cy={n.port.y} r={editable && !n.connected ? 11 : 7} fill={n.connected ? n.color : "#fff"} stroke={n.color} strokeWidth="3" />
            {editable && !n.connected && (
              <circle
                cx={n.port.x}
                cy={n.port.y}
                r="26"
                fill="transparent"
                className="cursor-grab active:cursor-grabbing"
                data-port={n.key}
                onPointerDown={(e) => startDrag(n.key, e)}
              >
                <title>Drag to DONE to mark {n.label} complete</title>
              </circle>
            )}
            {editable && !n.connected && !drag && <circle cx={n.port.x} cy={n.port.y} r="11" fill="none" stroke={n.color} strokeWidth="2" className="pg-hint" pointerEvents="none" />}
          </g>
        ))}
      </svg>

      {/* Accessible / keyboard controls for staff, mirrored over the graph */}
      {editable && (
        <div className="mt-4 flex flex-wrap justify-center gap-2" aria-label="Progress controls">
          {nodes.map((n) => (
            <button
              key={n.key}
              type="button"
              onClick={() => connect(n.key, !n.connected)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition ${n.connected ? "bg-ink text-white hover:bg-char" : "bg-white text-ink hairline hover:bg-paper"}`}
              aria-pressed={n.connected}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: n.color }} />
              {n.label}
              {n.connected ? <X className="h-3 w-3 opacity-60" aria-label="disconnect" /> : <Check className="h-3 w-3 opacity-40" aria-label="connect" />}
            </button>
          ))}
        </div>
      )}

      <style>{`
        .pg-draw { stroke-dasharray: 1; stroke-dashoffset: 1; animation: pg-draw 0.9s cubic-bezier(0.65,0,0.35,1) forwards; }
        @keyframes pg-draw { to { stroke-dashoffset: 0; } }
        .pg-ball { opacity: 0; animation: pg-fade 0.4s ease forwards; }
        @keyframes pg-fade { to { opacity: 1; } }
        .pg-bump { animation: pg-bump 0.7s cubic-bezier(0.34,1.56,0.64,1); transform-box: fill-box; transform-origin: center; }
        @keyframes pg-bump { 0% { transform: scale(1); } 35% { transform: scale(1.09); } 100% { transform: scale(1); } }
        .pg-ripple { animation: pg-ripple 0.9s ease-out forwards; transform-box: fill-box; transform-origin: center; }
        @keyframes pg-ripple { from { opacity: 0.7; transform: scale(1); } to { opacity: 0; transform: scale(1.9); } }
        .pg-pulse { animation: pg-pulse 2.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
        @keyframes pg-pulse { 0%,100% { opacity: 0.12; transform: scale(0.98); } 50% { opacity: 0.3; transform: scale(1.03); } }
        .pg-spin { animation: pg-dash 0.6s linear infinite; }
        @keyframes pg-dash { to { stroke-dashoffset: -30; } }
        .pg-hint { animation: pg-hint 1.8s ease-out infinite; transform-box: fill-box; transform-origin: center; }
        @keyframes pg-hint { from { opacity: 0.8; transform: scale(1); } to { opacity: 0; transform: scale(2.4); } }
        @media (prefers-reduced-motion: reduce) { .pg-draw { animation: none; stroke-dashoffset: 0; } .pg-pulse, .pg-hint, .pg-spin { animation: none; } }
      `}</style>
    </div>
  );
}
