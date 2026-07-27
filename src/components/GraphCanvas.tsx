/**
 * 水墨江湖 · 人物关系图谱画布
 * 高性能渲染版：
 * - 移除 tick 中的 React setState，D3 在 tick 时直接修改 SVG DOM (transform, d, cx/cy)
 * - 拖拽事件监听器只在 DOM 首次挂载时绑定一次 (Map 缓存)
 * - 降低小地图刷新频率（节流 150ms / simulation end 时同步）
 * - 运动模拟过程中关闭复杂墨迹滤镜，布局安定后再开启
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

const BOOK_BG_COLORS: Record<BookId, { color: string; text: string }> = {
  tianlong: { color: "#dbeaf7", text: "天龙八部" },
  shediao: { color: "#fdf0c2", text: "射雕英雄传" },
  shendiao: { color: "#ffdbe3", text: "神雕侠侣" },
  xiaoao: { color: "#dcf5d4", text: "笑傲江湖" },
  yitian: { color: "#ffe1ce", text: "倚天屠龙记" },
  ludingji: { color: "#ebdbf7", text: "鹿鼎记" },
  feihuwaizhuan: { color: "#e1e8e0", text: "飞狐外传" },
  xueshanfeihu: { color: "#daf0f7", text: "雪山飞狐" },
  lianchengjue: { color: "#d4dfe8", text: "连城诀" },
  baimaxiaoxifeng: { color: "#fcf1d4", text: "白马啸西风" },
  shujianenchoulu: { color: "#dbe0f5", text: "书剑恩仇录" },
  xiakexing: { color: "#ebdccb", text: "侠客行" },
  bixuejian: { color: "#ffdcd4", text: "碧血剑" },
  yuanyangdao: { color: "#cafae9", text: "鸳鸯刀" },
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

  // Minimap interactions & refs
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

  const [hoverId, setHoverId] = useState<string | null>(null);

  // 优化 5：节点拖拽绑定防重复 (使用 Set 记住已绑定的节点 ID)
  const dragBoundMapRef = useRef<Set<string>>(new Set());

  // 优化 3：小地图刷新节流时间戳
  const lastMinimapUpdateRef = useRef<number>(0);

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

  const jitter = useCallback((id: string, salt: number) => {
    let h = salt;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
    return (h / 997 - 0.5) * 2;
  }, []);

  const boundsRef = useRef({ x: -200, y: -200, width: 400, height: 400 });

  // 优化 3：直接操作 DOM 更新小地图（节流 150ms 调用或物理运动结束调用）
  const updateMinimapDOM = useCallback(() => {
    if (nodes.length === 0) return;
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
    const padding = 160;
    minX -= padding;
    maxX += padding;
    minY -= padding;
    maxY += padding;
    const width = Math.max(200, maxX - minX);
    const height = Math.max(200, maxY - minY);
    const bounds = { x: minX, y: minY, width, height };
    boundsRef.current = bounds;

    const mSvg = minimapSvgRef.current;
    if (mSvg) {
      mSvg.setAttribute("viewBox", `${minX} ${minY} ${width} ${height}`);
      select(mSvg).selectAll<SVGLineElement, GraphLink>(".mini-link").each(function(l) {
        const s = l.source as GraphNode;
        const t = l.target as GraphNode;
        if (s && t && s.x != null && t.x != null) {
          this.setAttribute("x1", String(s.x));
          this.setAttribute("y1", String(s.y));
          this.setAttribute("x2", String(t.x));
          this.setAttribute("y2", String(t.y));
          this.setAttribute("stroke-width", String(width / 320));
        }
      });
      select(mSvg).selectAll<SVGCircleElement, GraphNode>(".mini-node").each(function(n) {
        if (n.x != null && n.y != null) {
          this.setAttribute("cx", String(n.x));
          this.setAttribute("cy", String(n.y));
          this.setAttribute("stroke-width", String(width / 500));
        }
      });
    }

    const rect = viewfinderRef.current;
    const mainSvg = svgRef.current;
    if (mainSvg && rect) {
      try {
        const t = zoomTransform(mainSvg);
        const { width: vW, height: vH } = mainSvg.getBoundingClientRect();
        const k = t.k;
        const tx = t.x;
        const ty = t.y;

        const vx = -tx / k;
        const vy = -ty / k;
        const vWidth = vW / k;
        const vHeight = vH / k;

        rect.setAttribute("x", String(vx));
        rect.setAttribute("y", String(vy));
        rect.setAttribute("width", String(vWidth));
        rect.setAttribute("height", String(vHeight));
        rect.setAttribute("stroke-width", String(width / 130));
      } catch (e) {
        // Uninitialized zoom
      }
    }
  }, [nodes]);

  const focusId = hoverId ?? selectedId;

  // 优化 1 & 优化 4：核心 Tick 处理机制，无 React setState，直接修改 SVG 元素属性，且运动中关闭复杂滤镜
  useEffect(() => {
    const svg = svgRef.current;
    const g = gRef.current;
    if (!svg || !g) return;
    const { width, height } = svg.getBoundingClientRect();

    // 优化 4：模拟运动开始，加上 CSS 类（关闭滤镜）
    g.classList.add("is-simulating");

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
      .on("tick", () => {
        // 优化 1：无 React setState，直接修改 DOM!
        const gEl = gRef.current;
        if (!gEl) return;

        // 1. 更新节点位置
        select(gEl).selectAll<SVGGElement, GraphNode>(".graph-node").each(function(n) {
          if (n.x != null && n.y != null) {
            this.setAttribute("transform", `translate(${n.x},${n.y})`);
          }
        });

        // 2. 更新背景云圈
        select(gEl).selectAll<SVGCircleElement, GraphNode>(".bg-circle").each(function(n) {
          if (n.x != null && n.y != null) {
            this.setAttribute("cx", String(n.x));
            this.setAttribute("cy", String(n.y));
          }
        });

        // 3. 更新背景小说书名重合重心位置
        BOOKS.forEach((book) => {
          const textEl = gEl.querySelector(`.bg-text-${book.id}`) as SVGTextElement | null;
          if (textEl) {
            const bookNodes = nodes.filter((n) => n.char.books.includes(book.id));
            if (bookNodes.length > 0) {
              const avgX = bookNodes.reduce((sum, n) => sum + (n.x ?? 0), 0) / bookNodes.length;
              const avgY = bookNodes.reduce((sum, n) => sum + (n.y ?? 0), 0) / bookNodes.length;
              const offsetY = bookNodes.length <= 2 ? 65 : 0;
              textEl.setAttribute("x", String(avgX));
              textEl.setAttribute("y", String(avgY + offsetY));
            }
          }
        });

        // 4. 更新关系连线及字样
        select(gEl).selectAll<SVGGElement, GraphLink>(".graph-link").each(function(l, i) {
          const s = l.source as GraphNode;
          const t = l.target as GraphNode;
          if (!s || !t || s.x == null || s.y == null || t.x == null || t.y == null) return;
          const dx = t.x - s.x;
          const dy = t.y - s.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const bend = 14 + jitter(l.rel.source + l.rel.target, i) * 6;
          const mx = (s.x + t.x) / 2 - (dy / dist) * bend;
          const my = (s.y + t.y) / 2 + (dx / dist) * bend;
          const d = `M ${s.x} ${s.y} Q ${mx} ${my} ${t.x} ${t.y}`;

          const paths = this.querySelectorAll("path");
          paths.forEach((p) => p.setAttribute("d", d));

          const label = this.querySelector(".link-label");
          if (label) {
            const midX = (s.x + t.x) / 2 - (dy / dist) * (bend * 0.55);
            const midY = (s.y + t.y) / 2 + (dx / dist) * (bend * 0.55);
            label.setAttribute("x", String(midX));
            label.setAttribute("y", String(midY));
          }
        });

        // 优化 3：小地图每 150ms 节流更新一次
        const now = performance.now();
        if (now - lastMinimapUpdateRef.current > 150) {
          lastMinimapUpdateRef.current = now;
          updateMinimapDOM();
        }
      })
      .on("end", () => {
        // 优化 4：模拟结束，移除 is-simulating 类（开启水墨/印章滤镜）
        gRef.current?.classList.remove("is-simulating");
        updateMinimapDOM();
      });

    simRef.current = sim;
    return () => {
      sim.stop();
      g.classList.remove("is-simulating");
    };
  }, [nodes, links, jitter, updateMinimapDOM]);

  useEffect(() => {
    const svg = svgRef.current;
    const g = gRef.current;
    if (!svg || !g) return;
    const zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.25, 3])
      .filter((event) => !event.button)
      .on("zoom", (event) => {
        g.setAttribute("transform", event.transform.toString());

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

  // 定位小地图交互
  const handleMinimapPointer = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    const minimapSvg = minimapSvgRef.current;
    const mainSvg = svgRef.current;
    if (!minimapSvg || !mainSvg || !zoomRef.current) return;

    const rect = minimapSvg.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const pctX = Math.max(0, Math.min(1, mx / rect.width));
    const pctY = Math.max(0, Math.min(1, my / rect.height));

    const bounds = boundsRef.current;
    const gX = bounds.x + pctX * bounds.width;
    const gY = bounds.y + pctY * bounds.height;

    const { width: vW, height: vH } = mainSvg.getBoundingClientRect();
    let k = 1;
    try {
      const currentTransform = zoomTransform(mainSvg);
      k = currentTransform.k;
    } catch (err) {
      // Fallback
    }

    const tx = vW / 2 - k * gX;
    const ty = vH / 2 - k * gY;

    const newTransform = zoomIdentity.translate(tx, ty).scale(k);
    select(mainSvg).call(zoomRef.current.transform, newTransform);
  }, []);

  // 优化 5：节点拖拽 handler 绑定防重复，保存节点 refs 到 Set / Map
  const attachDragAndDatum = useCallback((el: SVGGElement | null, node: GraphNode) => {
    if (!el) {
      dragBoundMapRef.current.delete(node.id);
      return;
    }
    // 把 node datum 挂载到 DOM 元素，方便 D3 selectAll 数据读取
    (el as any).__data__ = node;

    if (dragBoundMapRef.current.has(node.id)) return;
    dragBoundMapRef.current.add(node.id);

    const dragBehavior = drag<SVGGElement, unknown>()
      .on("start", (event) => {
        if (!event.active) {
          gRef.current?.classList.add("is-simulating");
          simRef.current?.alphaTarget(0.25).restart();
        }
        node.fx = node.x;
        node.fy = node.y;
      })
      .on("drag", (event) => {
        node.fx = event.x;
        node.fy = event.y;
      })
      .on("end", (event) => {
        if (!event.active) {
          simRef.current?.alphaTarget(0);
        }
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
          <filter id="ink-rough" x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.5" />
          </filter>
          <filter id="seal-rough" x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.14" numOctaves="2" seed="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" />
          </filter>
          <filter id="brush-soft" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="1" seed="11" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" />
          </filter>
          <filter id="bg-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="38" />
          </filter>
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
                  {bookNodes.map((n) => (
                    <circle
                      key={`bg-circle-${book.id}-${n.id}`}
                      className="bg-circle"
                      ref={(el) => {
                        if (el) (el as any).__data__ = n;
                      }}
                      cx={n.x ?? 0}
                      cy={n.y ?? 0}
                      r={105}
                      fill={config.color}
                      opacity={0.52}
                    />
                  ))}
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

              const avgX = bookNodes.reduce((sum, n) => sum + (n.x ?? 0), 0) / bookNodes.length;
              const avgY = bookNodes.reduce((sum, n) => sum + (n.y ?? 0), 0) / bookNodes.length;
              const offsetY = bookNodes.length <= 2 ? 65 : 0;

              return (
                <g key={`bg-text-${book.id}`} opacity={0.14}>
                  <text
                    className={`bg-text-${book.id}`}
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
              const style = RELATION_STYLES[l.rel.type];
              const active = linkActive(l);
              const sx = s.x ?? 0;
              const sy = s.y ?? 0;
              const tx = t.x ?? 0;
              const ty = t.y ?? 0;
              const dx = tx - sx;
              const dy = ty - sy;
              const dist = Math.sqrt(dx * dx + dy * dy) || 1;
              const bend = 14 + jitter(l.rel.source + l.rel.target, i) * 6;
              const mx = (sx + tx) / 2 - (dy / dist) * bend;
              const my = (sy + ty) / 2 + (dx / dist) * bend;
              const midX = (sx + tx) / 2 - (dy / dist) * (bend * 0.55);
              const midY = (sy + ty) / 2 + (dx / dist) * (bend * 0.55);
              const d = `M ${sx} ${sy} Q ${mx} ${my} ${tx} ${ty}`;
              const baseW = active && focusId ? 2.4 : 1.4;

              return (
                <g
                  key={`${l.rel.source}-${l.rel.target}-${i}`}
                  className="graph-link"
                  ref={(el) => {
                    if (el) (el as any).__data__ = l;
                  }}
                  opacity={active ? (focusId ? 0.92 : 0.5) : 0.07}
                  style={{ transition: "opacity 200ms" }}
                >
                  <path
                    className="brush-layer-bg"
                    d={d}
                    fill="none"
                    stroke={style.color}
                    strokeWidth={baseW * 2.2}
                    strokeLinecap="round"
                    opacity={0.16}
                  />
                  <path
                    className="brush-layer-fg"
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
                      className="link-label"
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
              const r = nodeRadius(n.char);
              const dimmed = isDimmed(n.id);
              const isSelected = n.id === selectedId;
              const isFocus = n.id === focusId;
              const isProtagonist = n.char.importance === "protagonist";
              const rot = jitter(n.id, 13) * 6;

              return (
                <g
                  key={n.id}
                  className="graph-node"
                  ref={(el) => attachDragAndDatum(el, n)}
                  transform={`translate(${n.x ?? 0},${n.y ?? 0})`}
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

                  {/* 姓名批注 */}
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

      {/* ===== 右上角：水墨微缩导航图 (舆图) ===== */}
      <div
        className="absolute top-[120px] right-5 z-20 flex flex-col items-end gap-1.5"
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
          {/* 舆图标题栏 */}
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
              viewBox={`${boundsRef.current.x} ${boundsRef.current.y} ${boundsRef.current.width} ${boundsRef.current.height}`}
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
                {links.map((l, i) => (
                  <line
                    key={`mini-link-${i}`}
                    className="mini-link"
                    ref={(el) => {
                      if (el) (el as any).__data__ = l;
                    }}
                    x1={(l.source as GraphNode).x ?? 0}
                    y1={(l.source as GraphNode).y ?? 0}
                    x2={(l.target as GraphNode).x ?? 0}
                    y2={(l.target as GraphNode).y ?? 0}
                    stroke={INK_DARK}
                    strokeWidth={boundsRef.current.width / 320}
                    opacity={0.12}
                  />
                ))}
              </g>

              {/* 舆图中的节点 */}
              <g>
                {nodes.map((n) => {
                  const r = nodeRadius(n.char);
                  const bookId = n.char.books[0];
                  const bgConfig = BOOK_BG_COLORS[bookId];
                  const dotColor = bgConfig ? bgConfig.color : INK_DARK;
                  const isSelected = n.id === selectedId;

                  return (
                    <circle
                      key={`mini-node-${n.id}`}
                      className="mini-node"
                      ref={(el) => {
                        if (el) (el as any).__data__ = n;
                      }}
                      cx={n.x ?? 0}
                      cy={n.y ?? 0}
                      r={r * 0.7}
                      fill={isSelected ? CINNABAR : dotColor}
                      stroke={INK_DARK}
                      strokeWidth={boundsRef.current.width / 500}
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
                strokeWidth={boundsRef.current.width / 130}
                strokeDasharray={`${boundsRef.current.width / 150} ${boundsRef.current.width / 220}`}
              />
            </svg>
          </div>
        </div>

        <span className="font-brush text-[11px] tracking-wider text-foreground/50 pointer-events-none mr-1 select-none hidden md:inline">
          按住标题栏拖移 · 舆图内拖动定睛
        </span>
      </div>
    </div>
  );
}
