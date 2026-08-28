/**
 * 水墨江湖 · 人物关系图谱画布
 * 评审修订版：
 * - 主角节点 = 朱砂方印（印章质感，带印泥噪点边缘）
 * - 要角/配角节点 = 墨点（不规则墨晕，radial gradient + 粗糙滤镜）
 * - 关系线 = 毛笔行线：以两段不同宽度的路径叠加模拟提按笔意，浓淡虚实有别
 * - 姓名标签 = 纸上批注：衬线字 + 宣纸描边
 */
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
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
import { zoom, zoomIdentity, zoomTransform, type ZoomBehavior } from "d3-zoom";
import { drag } from "d3-drag";
import type { BookId, Character, Relation } from "@/data";
import { RELATION_STYLES, BOOKS } from "@/data";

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

// 国画浅色水粉色系，让每部小说背后的背景云浮现淡雅且高辨识度的色彩
const BOOK_BG_COLORS: Record<BookId, { color: string; text: string }> = {
  tianlong: { color: "#dbeaf7", text: "天龙八部" },       // 碧落蓝 / 浅青蓝 (天空蓝)
  shediao: { color: "#fdf0c2", text: "射雕英雄传" },     // 秋香黄 / 黄栌 (温暖沙金黄)
  shendiao: { color: "#ffdbe3", text: "神雕侠侣" },       // 桃花红 / 妃色 (柔美桃花粉)
  xiaoao: { color: "#dcf5d4", text: "笑傲江湖" },       // 竹叶青 / 竹绿 (清爽竹叶绿)
  yitian: { color: "#ffe1ce", text: "倚天屠龙记" },     // 朱砂橘 / 浅绯 (柔和杏橙橘)
  ludingji: { color: "#ebdbf7", text: "鹿鼎记" },       // 帝王紫 / 紫藤 (淡雅紫罗兰)
  feihuwaizhuan: { color: "#e1e8e0", text: "飞狐外传" },   // 寒霜灰 / 浅黛 (苍松浅黛绿)
  xueshanfeihu: { color: "#daf0f7", text: "雪山飞狐" },   // 雪山白 / 冰川青 (剔透冰川青)
  lianchengjue: { color: "#d4dfe8", text: "连城诀" },     // 沧海灰 / 浅黛 (深邃淡蓝灰)
  baimaxiaoxifeng: { color: "#fcf1d4", text: "白马啸西风" }, // 大漠沙 / 浅驼 (西域风沙金)
  shujianenchoulu: { color: "#dbe0f5", text: "书剑恩仇录" }, // 藏青灰 / 绛紫灰 (绛紫淡青灰)
  xiakexing: { color: "#ebdccb", text: "侠客行" },       // 玄墨灰 / 浅烟 (古朴茶褐灰)
  bixuejian: { color: "#ffdcd4", text: "碧血剑" },       // 铜锈红 / 浅赭 (浅赭朱砂红)
  yuanyangdao: { color: "#cafae9", text: "鸳鸯刀" },     // 翡翠绿 / 浅碧 (晶莹浅翡翠)
};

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
  
  // Minimap interactions and viewport tracking refs
  const minimapSvgRef = useRef<SVGSVGElement>(null);
  const viewfinderRef = useRef<SVGRectElement>(null);
  const [isDraggingMinimap, setIsDraggingMinimap] = useState(false);

  // Card dragging states for moving the minimap panel itself
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDraggingCard, setIsDraggingCard] = useState(false);
  const cardDragStartRef = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });

  const handleCardDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingCard(true);
    cardDragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      offsetX: dragOffset.x,
      offsetY: dragOffset.y,
    };
  };

  const handleCardDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCard) return;
    const dx = e.clientX - cardDragStartRef.current.x;
    const dy = e.clientY - cardDragStartRef.current.y;
    setDragOffset({
      x: cardDragStartRef.current.offsetX + dx,
      y: cardDragStartRef.current.offsetY + dy,
    });
  };

  const handleCardDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingCard) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDraggingCard(false);
    }
  };

  const [forceRenderVal, forceRender] = useState(0);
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

  // Compute graph boundaries dynamically to fit the mini-map exactly
  const bounds = useMemo(() => {
    if (nodes.length === 0) return { x: -200, y: -200, width: 400, height: 400 };
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      const nx = n.x ?? 0;
      const ny = n.y ?? 0;
      if (nx < minX) minX = nx;
      if (nx > maxX) maxX = nx;
      if (ny < minY) minY = ny;
      if (ny > maxY) maxY = ny;
    }
    // Add layout padding
    const padding = 160;
    minX -= padding;
    maxX += padding;
    minY -= padding;
    maxY += padding;
    return {
      x: minX,
      y: minY,
      width: Math.max(200, maxX - minX),
      height: Math.max(200, maxY - minY),
    };
  }, [nodes, forceRenderVal]);

  // Keep a stable ref to boundaries to avoid stale closures in d3 callbacks
  const boundsRef = useRef(bounds);
  useEffect(() => {
    boundsRef.current = bounds;
  }, [bounds]);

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
        
        // Directly update the viewfinder position on the mini-map without triggering a full re-render
        const rect = viewfinderRef.current;
        if (svg && rect) {
          const { width: vW, height: vH } = svg.getBoundingClientRect();
          const k = event.transform.k;
          const tx = event.transform.x;
          const ty = event.transform.y;

          const x = -tx / k;
          const y = -ty / k;
          const width = vW / k;
          const height = vH / k;

          rect.setAttribute("x", String(x));
          rect.setAttribute("y", String(y));
          rect.setAttribute("width", String(width));
          rect.setAttribute("height", String(height));
          rect.setAttribute("stroke-width", String(boundsRef.current.width / 130));
        }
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

  // Sync viewfinder overlay when bounds resize or during simulation cool-down
  useEffect(() => {
    const svg = svgRef.current;
    const rect = viewfinderRef.current;
    if (!svg || !rect) return;
    try {
      const t = zoomTransform(svg);
      const { width: vW, height: vH } = svg.getBoundingClientRect();
      const k = t.k;
      const tx = t.x;
      const ty = t.y;

      const x = -tx / k;
      const y = -ty / k;
      const width = vW / k;
      const height = vH / k;

      rect.setAttribute("x", String(x));
      rect.setAttribute("y", String(y));
      rect.setAttribute("width", String(width));
      rect.setAttribute("height", String(height));
      rect.setAttribute("stroke-width", String(bounds.width / 130));
    } catch (e) {
      // Zoom transform might be uninitialized initially
    }
  }, [bounds, forceRenderVal]);

  // Center viewport relative to clicked / dragged minimap location
  const handleMinimapPointer = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    const minimapSvg = minimapSvgRef.current;
    const mainSvg = svgRef.current;
    if (!minimapSvg || !mainSvg || !zoomRef.current) return;

    const rect = minimapSvg.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const pctX = Math.max(0, Math.min(1, mx / rect.width));
    const pctY = Math.max(0, Math.min(1, my / rect.height));

    const gX = bounds.x + pctX * bounds.width;
    const gY = bounds.y + pctY * bounds.height;

    const { width: vW, height: vH } = mainSvg.getBoundingClientRect();
    let k = 1;
    try {
      const currentTransform = zoomTransform(mainSvg);
      k = currentTransform.k;
    } catch (err) {
      // Use fallback zoom scale if d3 transform throws
    }

    const tx = vW / 2 - k * gX;
    const ty = vH / 2 - k * gY;

    const newTransform = zoomIdentity.translate(tx, ty).scale(k);
    select(mainSvg).call(zoomRef.current.transform, newTransform);
  }, [bounds]);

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
    <div className="relative w-full h-full overflow-hidden">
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
        {/* 小说背景水彩晕开滤镜 */}
        <filter id="bg-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="38" />
        </filter>
        <marker
          id="relation-arrow"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 8 4 L 0 8 z" fill={INK_MID} opacity={0.8} />
        </marker>
      </defs>
      <g ref={gRef}>
        {/* ===== 最底层：小说水墨烟云背景 ===== */}
        <g filter="url(#bg-blur)" style={{ pointerEvents: "none" }}>
          {BOOKS.map((book) => {
            const bookNodes = nodes.filter((n) => n.char.books.includes(book.id));
            if (bookNodes.length === 0) return null;

            const config = BOOK_BG_COLORS[book.id];
            if (!config) return null;

            return (
              <g key={`bg-cloud-${book.id}`}>
                {bookNodes.map((n) => {
                  if (n.x == null || n.y == null) return null;
                  return (
                    <circle
                      key={`bg-circle-${book.id}-${n.id}`}
                      cx={n.x}
                      cy={n.y}
                      r={105}
                      fill={config.color}
                      opacity={0.52}
                    />
                  );
                })}
              </g>
            );
          })}
        </g>

        {/* ===== 中层：书名宣纸大字题字（大字、极淡） ===== */}
        <g style={{ pointerEvents: "none" }}>
          {BOOKS.map((book) => {
            const bookNodes = nodes.filter((n) => n.char.books.includes(book.id));
            if (bookNodes.length === 0) return null;

            const config = BOOK_BG_COLORS[book.id];
            if (!config) return null;

            // 计算该小说所有节点的几何重心
            const avgX = bookNodes.reduce((sum, n) => sum + (n.x ?? 0), 0) / bookNodes.length;
            const avgY = bookNodes.reduce((sum, n) => sum + (n.y ?? 0), 0) / bookNodes.length;

            // 如果节点特别少，大字题字向下稍微偏移，避免正好被单个圆圆心处的节点挡住
            const offsetY = bookNodes.length <= 2 ? 65 : 0;

            return (
              <g key={`bg-text-${book.id}`} opacity={0.14}>
                <text
                  x={avgX}
                  y={avgY + offsetY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={INK_DARK}
                  fontSize={26}
                  fontWeight={700}
                  style={{
                    fontFamily: "'Ma Shan Zheng', 'Noto Serif SC', serif",
                    letterSpacing: "4px",
                  }}
                >
                  {config.text}
                </text>
              </g>
            );
          })}
        </g>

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
                  markerEnd={focusId && active ? "url(#relation-arrow)" : undefined}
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
                          <tspan x="0" y="-0.72em" fontSize={r * 0.56}>{n.char.name[0]}</tspan>
                          <tspan x="0" y="0.08em" fontSize={r * 0.56}>{n.char.name[1]}</tspan>
                          <tspan x="0" y="0.88em" fontSize={r * 0.56}>{n.char.name[2]}</tspan>
                        </>
                      ) : (
                        <>
                          <tspan x="0.45em" y="-0.4em" fontSize={r * 0.46}>{n.char.name[0]}</tspan>
                          <tspan x="0.45em" y="0.6em" fontSize={r * 0.46}>{n.char.name[1]}</tspan>
                          <tspan x="-0.45em" y="-0.4em" fontSize={r * 0.46}>{n.char.name[2]}</tspan>
                          <tspan x="-0.45em" y="0.6em" fontSize={r * 0.46}>{n.char.name[3]}</tspan>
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

    {/* ===== 右上角：水墨微缩导航图 (舆图) - 不起眼、不影响，且支持拖拽 ===== */}
    <div
      className={`absolute right-5 z-20 hidden flex-col items-end gap-1.5 md:flex ${bookFilter === "shediao" ? "top-[220px]" : "top-[120px]"}`}
      style={{
        transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
        pointerEvents: "auto",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="flex flex-col overflow-hidden border border-border/70 bg-[#f7f3e9]/95 backdrop-blur-sm shadow-lg transition-shadow duration-300"
        style={{
          boxShadow:
            "2px 3px 12px -4px oklch(0.28 0.012 75 / 0.25), inset 0 0 24px oklch(0.9 0.02 85 / 0.5)",
          width: "180px",
        }}
      >
        {/* 舆图标题栏 (作为拖拽手柄) */}
        <div
          onPointerDown={handleCardDragStart}
          onPointerMove={handleCardDragMove}
          onPointerUp={handleCardDragEnd}
          onPointerCancel={handleCardDragEnd}
          className="flex items-center justify-between border-b border-[#847d6e]/20 px-2.5 py-1.5 bg-[#ebdccb]/30 select-none cursor-move active:bg-[#ebdccb]/50 transition-colors"
          title="鼠标按下拖拽可移动地图位置"
        >
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-0.5 bg-primary/70" />
            <span className="font-brush text-sm tracking-wider text-foreground/80">江湖舆图</span>
          </div>
          <span className="font-mono text-[9px] text-muted-foreground/60 select-none">MINIMAP</span>
        </div>

        {/* 舆图画布 */}
        <div className="relative h-[135px] w-full p-1 bg-[#fcf9f2] overflow-hidden">
          <svg
            ref={minimapSvgRef}
            className="h-full w-full select-none touch-none animate-fade-in"
            style={{ cursor: isDraggingMinimap ? "grabbing" : "grab" }}
            viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              const minimapSvg = minimapSvgRef.current;
              if (minimapSvg) {
                minimapSvg.setPointerCapture(e.pointerId);
              }
              setIsDraggingMinimap(true);
              handleMinimapPointer(e);
            }}
            onPointerMove={(e) => {
              if (isDraggingMinimap) {
                e.stopPropagation();
                handleMinimapPointer(e);
              }
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              const minimapSvg = minimapSvgRef.current;
              if (minimapSvg) {
                minimapSvg.releasePointerCapture(e.pointerId);
              }
              setIsDraggingMinimap(false);
            }}
            onPointerCancel={(e) => {
              e.stopPropagation();
              const minimapSvg = minimapSvgRef.current;
              if (minimapSvg) {
                minimapSvg.releasePointerCapture(e.pointerId);
              }
              setIsDraggingMinimap(false);
            }}
          >
            {/* 舆图中的连线 */}
            <g>
              {links.map((l, i) => {
                const s = l.source as GraphNode;
                const t = l.target as GraphNode;
                if (typeof s === "string" || typeof t === "string") return null;
                if (s.x == null || t.x == null) return null;
                return (
                  <line
                    key={`mini-link-${i}`}
                    x1={s.x}
                    y1={s.y}
                    x2={t.x}
                    y2={t.y}
                    stroke={INK_DARK}
                    strokeWidth={bounds.width / 320}
                    opacity={0.12}
                  />
                );
              })}
            </g>

            {/* 舆图中的节点：微小的水墨圆点，与各部小说背景色呼应 */}
            <g>
              {nodes.map((n) => {
                if (n.x == null || n.y == null) return null;
                const r = nodeRadius(n.char);
                const bookId = n.char.books[0];
                const bgConfig = BOOK_BG_COLORS[bookId];
                const dotColor = bgConfig ? bgConfig.color : INK_DARK;
                const isSelected = n.id === selectedId;
                
                return (
                  <circle
                    key={`mini-node-${n.id}`}
                    cx={n.x}
                    cy={n.y}
                    r={r * 0.7}
                    fill={isSelected ? CINNABAR : dotColor}
                    stroke={INK_DARK}
                    strokeWidth={bounds.width / 500}
                    opacity={0.8}
                  />
                );
              })}
            </g>

            {/* 视口指示器 */}
            <rect
              ref={viewfinderRef}
              fill="rgba(166, 58, 46, 0.04)"
              stroke={CINNABAR}
              strokeWidth={bounds.width / 130}
              strokeDasharray={`${bounds.width / 150} ${bounds.width / 220}`}
            />
          </svg>
        </div>
      </div>

      {/* 舆图小注释 */}
      <span className="font-brush text-[11px] tracking-wider text-foreground/50 pointer-events-none mr-1 select-none hidden md:inline">
        按住标题栏拖移 · 舆图内拖动定睛
      </span>
    </div>
  </div>
  );
}
