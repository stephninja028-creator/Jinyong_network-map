/**
 * 水墨江湖 · 人物关系图谱画布
 * 评审修订版：
 * - 主角节点 = 朱砂方印（印章质感，带印泥噪点边缘）
 * - 要角/配角节点 = 墨点（不规则墨晕，radial gradient + 粗糙滤镜）
 * - 关系线 = 毛笔行线：以两段不同宽度的路径叠加模拟提按笔意，浓淡虚实有别
 * - 姓名标签 = 纸上批注：衬线字 + 宣纸描边
 */
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceCenter,
  forceCollide,
  forceX,
  forceY,
  type Simulation,
  type SimulationNodeDatum,
} from "d3-force";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import { drag } from "d3-drag";
import type { BookId, Character, Relation } from "@/data";
import { RELATION_STYLES } from "@/data";

interface GraphNode extends SimulationNodeDatum {
  id: string;
  char: Character;
}

interface GraphLink {
  source: GraphNode | string;
  target: GraphNode | string;
  rel: Relation;
}

interface Props {
  characters: Character[];
  relations: Relation[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  bookFilter: BookId | "all";
}

function nodeRadius(c: Character): number {
  switch (c.importance) {
    case "protagonist":
      return 28;
    case "major":
      return 21;
    default:
      return 14;
  }
}

const INK_DARK = "#33302a";
const INK_MID = "#57534a";
const CINNABAR = "#a63a2e";
const PAPER = "#f2ede2";

export default function GraphCanvas({
  characters,
  relations,
  selectedId,
  onSelect,
  bookFilter,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const simRef = useRef<Simulation<GraphNode, undefined> | null>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [, forceRender] = useState(0);
  const [hoverId, setHoverId] = useState<string | null>(null);

  const { nodes, links } = useMemo(() => {
    const nodes: GraphNode[] = characters.map((c) => ({ id: c.id, char: c }));
    const nodeIds = new Set(nodes.map((n) => n.id));
    const links: GraphLink[] = relations
      .filter((r) => nodeIds.has(r.source) && nodeIds.has(r.target))
      .map((r) => ({ source: r.source, target: r.target, rel: r }));
    return { nodes, links };
  }, [characters, relations]);

  const adjacency = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const l of links) {
      const s = typeof l.source === "string" ? l.source : l.source.id;
      const t = typeof l.target === "string" ? l.target : l.target.id;
      if (!map.has(s)) map.set(s, new Set());
      if (!map.has(t)) map.set(t, new Set());
      map.get(s)!.add(t);
      map.get(t)!.add(s);
    }
    return map;
  }, [links]);

  const focusId = hoverId ?? selectedId;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const { width, height } = svg.getBoundingClientRect();

    const sim = forceSimulation<GraphNode>(nodes)
      .force(
        "link",
        forceLink<GraphNode, GraphLink & { source: GraphNode; target: GraphNode }>(
          links as (GraphLink & { source: GraphNode; target: GraphNode })[],
        )
          .id((d) => d.id)
          .distance((l) => {
            const rel = (l as unknown as GraphLink).rel;
            return rel.type === "family" || rel.type === "lover" ? 92 : 132;
          })
          .strength(0.35),
      )
      .force("charge", forceManyBody().strength(-390))
      .force("center", forceCenter(width / 2, height / 2))
      .force(
        "collide",
        forceCollide<GraphNode>().radius((d) => nodeRadius(d.char) + 26),
      )
      .force("x", forceX(width / 2).strength(0.045))
      .force("y", forceY(height / 2).strength(0.06))
      .on("tick", () => forceRender((v) => v + 1));

    simRef.current = sim;
    return () => {
      sim.stop();
    };
  }, [nodes, links]);

  useEffect(() => {
    const svg = svgRef.current;
    const g = gRef.current;
    if (!svg || !g) return;
    const zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.25, 3])
      .filter((event) => !event.button)
      .on("zoom", (event) => {
        g.setAttribute("transform", event.transform.toString());
      });
    zoomRef.current = zoomBehavior;
    const sel = select(svg);
    sel.call(zoomBehavior);
    sel.on("dblclick.zoom", null);
    return () => {
      sel.on(".zoom", null);
    };
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !zoomRef.current) return;
    select(svg).call(zoomRef.current.transform, zoomIdentity);
  }, [bookFilter]);

  const attachDrag = useCallback((el: SVGGElement | null, node: GraphNode) => {
    if (!el) return;
    const dragBehavior = drag<SVGGElement, unknown>()
      .on("start", (event) => {
        if (!event.active) simRef.current?.alphaTarget(0.25).restart();
        node.fx = node.x;
        node.fy = node.y;
      })
      .on("drag", (event) => {
        node.fx = event.x;
        node.fy = event.y;
      })
      .on("end", (event) => {
        if (!event.active) simRef.current?.alphaTarget(0);
        node.fx = null;
        node.fy = null;
      });
    select(el).call(dragBehavior);
  }, []);

  const isDimmed = useCallback(
    (id: string) => {
      if (!focusId) return false;
      if (id === focusId) return false;
      return !adjacency.get(focusId)?.has(id);
    },
    [focusId, adjacency],
  );

  const linkActive = useCallback(
    (l: GraphLink) => {
      if (!focusId) return true;
      const s = typeof l.source === "string" ? l.source : l.source.id;
      const t = typeof l.target === "string" ? l.target : l.target.id;
      return s === focusId || t === focusId;
    },
    [focusId],
  );

  /** 伪随机（稳定）——给每个节点一个固定的"手写偏差" */
  const jitter = (id: string, salt: number) => {
    let h = salt;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
    return (h / 997 - 0.5) * 2; // -1 ~ 1
  };

  return (
    <svg
      ref={svgRef}
      className="h-full w-full touch-none select-none"
      onClick={(e) => {
        if (e.target === svgRef.current) onSelect(null);
      }}
      role="img"
      aria-label="金庸武侠人物关系图谱"
    >
      <defs>
        {/* 墨点径向渐变：中心浓、边缘晕开 */}
        <radialGradient id="ink-major" cx="42%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#2b2822" />
          <stop offset="72%" stopColor={INK_DARK} />
          <stop offset="100%" stopColor="#4a463d" />
        </radialGradient>
        <radialGradient id="ink-secondary" cx="42%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#5c574b" />
          <stop offset="75%" stopColor="#6e695c" />
          <stop offset="100%" stopColor="#837d6d" />
        </radialGradient>
        <radialGradient id="seal-red" cx="45%" cy="42%" r="70%">
          <stop offset="0%" stopColor="#b34335" />
          <stop offset="70%" stopColor={CINNABAR} />
          <stop offset="100%" stopColor="#8f3226" />
        </radialGradient>
        {/* 墨迹粗糙边缘滤镜 */}
        <filter id="ink-rough" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.5" />
        </filter>
        {/* 印章粗糙边缘（更强） */}
        <filter id="seal-rough" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.14" numOctaves="2" seed="3" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" />
        </filter>
        {/* 毛笔线条轻晕 */}
        <filter id="brush-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="1" seed="11" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" />
        </filter>
      </defs>
      <g ref={gRef}>
        {/* ===== 连线层：毛笔行线（两层叠加模拟提按） ===== */}
        <g filter="url(#brush-soft)">
          {links.map((l, i) => {
            const s = l.source as GraphNode;
            const t = l.target as GraphNode;
            if (typeof s === "string" || typeof t === "string") return null;
            if (s.x == null || t.x == null) return null;
            const style = RELATION_STYLES[l.rel.type];
            const active = linkActive(l);
            const dx = (t.x ?? 0) - (s.x ?? 0);
            const dy = (t.y ?? 0) - (s.y ?? 0);
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const bend = 14 + jitter(l.rel.source + l.rel.target, i) * 6;
            const mx = ((s.x ?? 0) + (t.x ?? 0)) / 2 - (dy / dist) * bend;
            const my = ((s.y ?? 0) + (t.y ?? 0)) / 2 + (dx / dist) * bend;
            const midX = ((s.x ?? 0) + (t.x ?? 0)) / 2 - (dy / dist) * (bend * 0.55);
            const midY = ((s.y ?? 0) + (t.y ?? 0)) / 2 + (dx / dist) * (bend * 0.55);
            const d = `M ${s.x} ${s.y} Q ${mx} ${my} ${t.x} ${t.y}`;
            const baseW = active && focusId ? 2.4 : 1.4;
            return (
              <g
                key={`${l.rel.source}-${l.rel.target}-${i}`}
                opacity={active ? (focusId ? 0.92 : 0.5) : 0.07}
                style={{ transition: "opacity 200ms" }}
              >
                {/* 底层淡墨宽线（笔腹） */}
                <path
                  d={d}
                  fill="none"
                  stroke={style.color}
                  strokeWidth={baseW * 2.2}
                  strokeLinecap="round"
                  opacity={0.16}
                />
                {/* 上层浓墨细线（笔锋） */}
                <path
                  d={d}
                  fill="none"
                  stroke={style.color}
                  strokeWidth={baseW}
                  strokeDasharray={style.dash}
                  strokeLinecap="round"
                  opacity={0.85}
                />
                {focusId && active && (
                  <text
                    x={midX}
                    y={midY}
                    textAnchor="middle"
                    fontSize={11.5}
                    fill={style.color}
                    style={{ fontFamily: "'Noto Serif SC', serif" }}
                    paintOrder="stroke"
                    stroke={PAPER}
                    strokeWidth={3.5}
                  >
                    {l.rel.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
        {/* ===== 节点层 ===== */}
        <g>
          {nodes.map((n) => {
            if (n.x == null || n.y == null) return null;
            const r = nodeRadius(n.char);
            const dimmed = isDimmed(n.id);
            const isSelected = n.id === selectedId;
            const isFocus = n.id === focusId;
            const isProtagonist = n.char.importance === "protagonist";
            const rot = jitter(n.id, 13) * 6; // 印章微倾
            return (
              <g
                key={n.id}
                ref={(el) => attachDrag(el, n)}
                transform={`translate(${n.x},${n.y})`}
                opacity={dimmed ? 0.15 : 1}
                style={{ transition: "opacity 200ms", cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(n.id);
                }}
                onMouseEnter={() => setHoverId(n.id)}
                onMouseLeave={() => setHoverId(null)}
              >
                {/* 聚焦墨晕圈 */}
                {isFocus && (
                  <circle
                    r={r + 8}
                    fill="none"
                    stroke={isProtagonist || isSelected ? CINNABAR : INK_MID}
                    strokeWidth={0.9}
                    opacity={0.55}
                    strokeDasharray="1 4"
                    strokeLinecap="round"
                  />
                )}

                {isProtagonist ? (
                  /* ===== 主角：朱砂方印 ===== */
                  <g transform={`rotate(${rot})`}>
                    <rect
                      x={-r}
                      y={-r}
                      width={r * 2}
                      height={r * 2}
                      rx={3}
                      fill="url(#seal-red)"
                      filter="url(#seal-rough)"
                    />
                    {/* 印面内框 */}
                    <rect
                      x={-r + 4}
                      y={-r + 4}
                      width={r * 2 - 8}
                      height={r * 2 - 8}
                      rx={1.5}
                      fill="none"
                      stroke={PAPER}
                      strokeWidth={0.8}
                      opacity={0.55}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={PAPER}
                      style={{
                        fontFamily: "'Ma Shan Zheng', 'Noto Serif SC', serif",
                        pointerEvents: "none",
                      }}
                    >
                      {n.char.name.length === 2 ? (
                        <>
                          <tspan x="0" y="-0.45em" fontSize={r * 0.75}>{n.char.name[0]}</tspan>
                          <tspan x="0" y="0.55em" fontSize={r * 0.75}>{n.char.name[1]}</tspan>
                        </>
                      ) : n.char.name.length === 3 ? (
                        <>
                          <tspan x="0.45em" y="-0.4em" fontSize={r * 0.46}>{n.char.name[0]}</tspan>
                          <tspan x="0.45em" y="0.6em" fontSize={r * 0.46}>{n.char.name[1]}</tspan>
                          <tspan x="-0.45em" y="-0.4em" fontSize={r * 0.46}>{n.char.name[2]}</tspan>
                          <tspan x="-0.45em" y="0.6em" fontSize={r * 0.46}>印</tspan>
                        </>
                      ) : (
                        <>
                          <tspan x="0.45em" y="-0.4em" fontSize={r * 0.46}>{n.char.name[0]}</tspan>
                          <tspan x="0.45em" y="0.6em" fontSize={r * 0.46}>{n.char.name[1]}</tspan>
                          <tspan x="-0.45em" y="-0.4em" fontSize={r * 0.46}>{n.char.name[2]}</tspan>
                          <tspan x="-0.45em" y="0.6em" fontSize={r * 0.46}>{n.char.name[3] || "印"}</tspan>
                        </>
                      )}
                    </text>
                  </g>
                ) : (
                  /* ===== 要角/配角：墨点 ===== */
                  <g>
                    <circle
                      r={r}
                      fill={
                        isSelected
                          ? "url(#seal-red)"
                          : n.char.importance === "major"
                            ? "url(#ink-major)"
                            : "url(#ink-secondary)"
                      }
                      filter="url(#ink-rough)"
                      opacity={n.char.importance === "secondary" ? 0.88 : 0.96}
                    />
                    {/* 墨点飞白高光 */}
                    <circle
                      cx={-r * 0.3}
                      cy={-r * 0.32}
                      r={r * 0.22}
                      fill={PAPER}
                      opacity={0.12}
                    />
                    {r >= 19 && (
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={PAPER}
                        fontWeight={600}
                        style={{
                          fontFamily: "'Noto Serif SC', serif",
                          pointerEvents: "none",
                        }}
                      >
                        {n.char.name.length <= 3 ? (
                          <tspan x="0" y="0.05em" fontSize={r * 0.58}>{n.char.name}</tspan>
                        ) : (
                          <>
                            <tspan x="0" y="-0.42em" fontSize={r * 0.46}>{n.char.name.slice(0, 2)}</tspan>
                            <tspan x="0" y="0.58em" fontSize={r * 0.46}>{n.char.name.slice(2)}</tspan>
                          </>
                        )}
                      </text>
                    )}
                  </g>
                )}

                {/* 姓名批注（纸上小楷） */}
                {(isProtagonist || r < 19 || n.char.name.length > 3 || isFocus) && (
                  <text
                    y={r + 15}
                    textAnchor="middle"
                    fill={INK_DARK}
                    fontSize={isProtagonist ? 13.5 : 12.5}
                    fontWeight={isProtagonist ? 600 : 500}
                    style={{
                      fontFamily: "'Noto Serif SC', serif",
                      pointerEvents: "none",
                    }}
                    paintOrder="stroke"
                    stroke={PAPER}
                    strokeWidth={3}
                  >
                    {n.char.name}
                  </text>
                )}

                {/* 跨书朱批小印 */}
                {bookFilter === "all" && n.char.books.length > 1 && (
                  <g transform={`translate(${r * 0.78},${-r * 0.78}) rotate(${jitter(n.id, 29) * 10})`}>
                    <rect
                      x={-7}
                      y={-7}
                      width={14}
                      height={14}
                      rx={1.5}
                      fill={CINNABAR}
                      opacity={0.92}
                      filter="url(#seal-rough)"
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={PAPER}
                      fontSize={9}
                      style={{
                        fontFamily: "'Noto Serif SC', serif",
                        pointerEvents: "none",
                      }}
                    >
                      跨
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}
