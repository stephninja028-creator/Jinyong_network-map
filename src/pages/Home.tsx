/**
 * 水墨江湖 · 主页面
 * 布局：序幕卷首（hero）→ 全屏图谱画卷（书目印章切换 + 搜索 + 图例 + 详情卷轴）
 * 风格：宣纸底、墨色五阶、朱砂红唯一强调色、书法标题、竖排点缀
 */
import { useMemo, useRef, useState } from "react";
import { Search, ChevronDown, ShieldCheck, X } from "lucide-react";
import GraphCanvas from "@/components/GraphCanvas";
import CharacterPanel from "@/components/CharacterPanel";
import Legend from "@/components/Legend";
import MusicPlayer from "@/components/MusicPlayer";
import {
  BOOKS,
  BOOK_AUDITS,
  RELATION_STYLES,
  characterMap,
  getCharacterAliases,
  getPeopleByBook,
  getRelationsByBook,
  getVerifiedRelationsByBook,
  type BookId,
  type RelationType,
} from "@/data";
import { Link, useSearchParams } from "react-router-dom";
import { useDocumentMetadata } from "@/hooks/useDocumentMetadata";

type Filter = BookId | "all";
type GraphScope = "all" | "core" | "mentioned";

interface HomeProps {
  initialBook?: Filter;
  lockBook?: BookId;
  showHero?: boolean;
}

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "全览" },
  { id: "tianlong", label: "天龙" },
  { id: "shediao", label: "射雕" },
  { id: "shendiao", label: "神雕" },
  { id: "yitian", label: "倚天" },
  { id: "xiaoao", label: "笑傲" },
  { id: "ludingji", label: "鹿鼎" },
  { id: "feihuwaizhuan", label: "飞狐" },
  { id: "xueshanfeihu", label: "雪山" },
  { id: "lianchengjue", label: "连城" },
  { id: "baimaxiaoxifeng", label: "白马" },
  { id: "shujianenchoulu", label: "书剑" },
  { id: "xiakexing", label: "侠客" },
  { id: "bixuejian", label: "碧血" },
  { id: "yuanyangdao", label: "鸳鸯" },
];

// 矢量朱砂印章组件
export function SealLogo({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <div
      className={`relative flex items-center justify-center bg-[#a63a2e] rounded-sm shadow-[0_2px_8px_rgba(166,58,46,0.25)] ${className}`}
      style={{ filter: "url(#seal-rough)" }}
    >
      <div className="absolute inset-1 border border-[#f2ede2] opacity-35 rounded-sm"></div>
      <span className="font-brush text-[#f2ede2] text-xl font-bold leading-none select-none pt-0.5">侠</span>
    </div>
  );
}

export default function Home({
  initialBook = "all",
  lockBook,
  showHero = true,
}: HomeProps) {
  useDocumentMetadata(
    lockBook === "shediao" ? "射雕英雄传完整人物关系图 · 江湖谱" : "江湖谱 · 金庸武侠人物关系图卷",
    lockBook === "shediao" ? "可搜索、缩放和追踪关系的《射雕英雄传》互动人物图谱。" : "金庸十四部作品人物关系互动图谱。",
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSelectedId = searchParams.get("character");
  const [bookFilter, setBookFilter] = useState<Filter>(lockBook ?? initialBook);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId,
  );
  const [query, setQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState<GraphScope>(() => {
    if (lockBook !== "shediao" || !initialSelectedId) return lockBook === "shediao" ? "core" : "all";
    const initialCharacter = characterMap.get(initialSelectedId);
    if (initialCharacter?.presence === "mentioned-only") return "mentioned";
    return initialCharacter?.importance === "secondary" ? "all" : "core";
  });
  const [relationTypeFilter, setRelationTypeFilter] = useState<RelationType | "all">("all");
  const graphSectionRef = useRef<HTMLDivElement>(null);

  const baseCharacters = useMemo(
    () => getPeopleByBook(bookFilter),
    [bookFilter],
  );
  const characters = useMemo(() => {
    if (lockBook !== "shediao") return baseCharacters;
    if (scopeFilter === "core") {
      return baseCharacters.filter(
        (character) =>
          character.importance !== "secondary" &&
          character.presence !== "mentioned-only",
      );
    }
    if (scopeFilter === "mentioned") {
      return baseCharacters.filter(
        (character) => character.presence === "mentioned-only",
      );
    }
    return baseCharacters.filter(
      (character) => character.presence !== "mentioned-only",
    );
  }, [baseCharacters, lockBook, scopeFilter]);
  const relationPool = useMemo(() => lockBook === "shediao"
    ? getVerifiedRelationsByBook("shediao")
    : getRelationsByBook(bookFilter), [bookFilter, lockBook]);
  const availableRelationTypes = useMemo(
    () => [...new Set<RelationType>(relationPool.map((relation) => relation.type))]
      .sort((left, right) => RELATION_STYLES[left].label.localeCompare(RELATION_STYLES[right].label, "zh-CN")),
    [relationPool],
  );
  const panelRelations = useMemo(
    () => relationPool.filter(
      (relation) => relationTypeFilter === "all" || relation.type === relationTypeFilter,
    ),
    [relationPool, relationTypeFilter],
  );
  const relations = useMemo(() => {
    const visibleIds = new Set(characters.map((character) => character.id));
    return panelRelations.filter(
      (relation) =>
        visibleIds.has(relation.source) && visibleIds.has(relation.target),
    );
  }, [characters, panelRelations]);
  const coreCount = baseCharacters.filter(
    (character) =>
      character.importance !== "secondary" &&
      character.presence !== "mentioned-only",
  ).length;
  const appearingCount = baseCharacters.filter(
    (character) => character.presence === "appeared",
  ).length;
  const mentionedCount = baseCharacters.filter(
    (character) => character.presence === "mentioned-only",
  ).length;

  const searchResults = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return baseCharacters
      .filter(
        (c) =>
          c.name.includes(q) ||
          getCharacterAliases(c).some((alias) => alias.includes(q)) ||
          c.faction.includes(q),
      )
      .slice(0, 8);
  }, [baseCharacters, query]);

  const selectedChar = selectedId
    ? (baseCharacters.find((character) => character.id === selectedId) ??
      (lockBook ? null : characterMap.get(selectedId)) ??
      null)
    : null;

  /** 搜索/详情跳转：若人物不在当前书目筛选内，自动切换书目 */
  const handleNavigate = (id: string) => {
    const c = characterMap.get(id);
    if (!c) return;
    if (!lockBook && bookFilter !== "all" && !c.books.includes(bookFilter)) {
      setBookFilter("all");
    }
    const bookCharacter = baseCharacters.find((character) => character.id === id);
    if (lockBook === "shediao") {
      setScopeFilter(
        bookCharacter?.presence === "mentioned-only"
          ? "mentioned"
          : bookCharacter?.importance === "secondary"
            ? "all"
            : "core",
      );
    }
    setSelectedId(id);
    setSearchParams({ character: id }, { replace: true });
    setQuery("");
  };

  const handleSelect = (id: string | null) => {
    setSelectedId(id);
    setSearchParams(id ? { character: id } : {}, { replace: true });
  };

  const scrollToGraph = () => {
    graphSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const totalRelations = useMemo(() => getRelationsByBook("all").length, []);
  const totalPeople = getPeopleByBook("all").length;

  return (
    <div className="min-h-screen bg-background text-foreground font-serif-sc">
      {/* SVG 粗糙边缘滤镜，供全局使用 */}
      <svg className="absolute h-0 w-0">
        <defs>
          <filter id="seal-rough" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.15" numOctaves="2" seed="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.5" />
          </filter>
        </defs>
      </svg>

      {/* ============ 卷首序幕 ============ */}
      {showHero && <section className="relative flex h-[92vh] min-h-[560px] flex-col overflow-hidden bg-[#f2ede2]">
        {/* 水墨风 misty mountain 蒙太奇背景 */}
        <div
          className="absolute inset-0 bg-cover bg-center mix-blend-multiply opacity-35"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1486873249359-2731bd6dafc7?auto=format&fit=crop&w=1600&q=80')`,
          }}
          role="img"
          aria-label="水墨山水背景"
        />
        {/* 宣纸渐隐，保证文字对比 */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#f2ede2]/95 via-[#f2ede2]/75 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#f2ede2] to-transparent" />

        {/* 顶栏 */}
        <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
          <div className="flex items-center gap-3">
            <SealLogo />
            <div className="leading-tight">
              <p className="font-brush text-2xl">江湖谱</p>
              <p className="text-[10px] tracking-[0.4em] text-muted-foreground">
                金庸人物关系图卷
              </p>
            </div>
          </div>
          <nav className="hidden md:flex flex-wrap items-center justify-end gap-x-4 gap-y-1.5 text-xs xl:text-sm tracking-widest text-foreground/70 max-w-2xl xl:max-w-4xl">
            {BOOKS.map((b) => (
              <button
                key={b.id}
                onClick={() => {
                  setBookFilter(b.id);
                  scrollToGraph();
                }}
                className="transition-colors hover:text-primary font-medium"
              >
                {b.title}
              </button>
            ))}
          </nav>
        </header>

        {/* 主视觉文案：左对齐非对称布局 */}
        <div className="relative z-10 flex flex-1 items-center px-6 sm:px-10 lg:px-20">
          <div className="max-w-2xl">
            <div className="mb-6 flex items-center gap-4">
              <span className="h-px w-14 bg-primary/70" />
              <span className="text-xs tracking-[0.5em] text-primary font-semibold">
                十四部经典 · 众生因缘
              </span>
            </div>
            <h1 className="font-brush text-6xl leading-[1.15] sm:text-7xl lg:text-8xl">
              一张图卷
              <br />
              看尽江湖恩怨
            </h1>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <button
                onClick={scrollToGraph}
                className="seal-chip rounded-sm bg-primary px-8 py-3.5 text-[15px] tracking-[0.2em] text-primary-foreground shadow-md shadow-primary/25 transition-all hover:shadow-lg hover:shadow-primary/30"
              >
                展开图卷
              </button>
              <Link
                to="/game"
                className="seal-chip rounded-sm border border-primary/45 bg-[#f8f1e5]/80 px-7 py-3.5 text-[15px] tracking-[0.2em] text-primary transition-colors hover:bg-primary/5"
              >
                江湖试炼
              </Link>
              <div className="text-xs leading-relaxed tracking-wider text-muted-foreground">
                {totalPeople} 位人物
                <span className="mx-2 text-border">·</span>
                {totalRelations} 段因缘
              </div>
            </div>
          </div>
        </div>

        {/* 竖排点缀 */}
        <div className="vertical-text absolute right-8 top-28 z-10 hidden text-sm text-foreground/45 lg:block font-brush">
          侠之大者 为国为民
        </div>

        {/* 下滑提示 */}
        <button
          onClick={scrollToGraph}
          className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-muted-foreground transition-colors hover:text-primary"
          aria-label="向下滚动查看图谱"
        >
          <ChevronDown size={22} className="animate-bounce" />
        </button>
      </section>}

      {!showHero && lockBook === "shediao" && (
        <header className="flex items-center justify-between border-b border-border/70 bg-[#f2ede2] px-5 py-4 sm:px-10">
          <Link to="/shediao" className="flex items-center gap-3" aria-label="返回射雕英雄传首页">
            <SealLogo className="h-9 w-9" />
            <div>
              <p className="font-brush text-xl">射雕人物图谱</p>
              <p className="text-[10px] tracking-[0.25em] text-muted-foreground">侠之大者 · 为国为民</p>
            </div>
          </Link>
          <Link to="/" className="text-xs tracking-widest text-muted-foreground hover:text-primary">
            金庸宇宙
          </Link>
        </header>
      )}

      {/* ============ 画卷过渡：卷轴分隔 ============ */}
      {showHero && <div className="relative z-10 -mt-10 flex items-center justify-center gap-4 pb-2">
        <span className="h-px w-24 bg-gradient-to-r from-transparent to-border sm:w-40" />
        <span className="font-brush text-lg tracking-[0.5em] text-foreground/55">
          开卷
        </span>
        <span className="h-px w-24 bg-gradient-to-l from-transparent to-border sm:w-40" />
      </div>}

      {/* ============ 图谱画卷 ============ */}
      <section
        ref={graphSectionRef}
        className="relative h-[calc(100dvh-72px)] min-h-[640px] overflow-hidden bg-[#f2ede2] md:h-screen md:min-h-[620px]"
      >
        {/* 极淡水墨意境晕染（利用CSS渐变实现，流畅不卡顿） */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            background: "radial-gradient(circle at 70% 30%, #a8a294 0%, transparent 60%), radial-gradient(circle at 20% 80%, #7d7869 0%, transparent 50%)"
          }}
        />
        <div className="absolute inset-0 bg-background/20 pointer-events-none" />

        {/* 图谱工具栏 */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
          {/* 书目印章切换：古籍题签 + 朱印 */}
          {!lockBook && <div className="pointer-events-auto flex max-w-[95vw] flex-nowrap items-center gap-2 overflow-x-auto pb-2 md:max-w-[70vw] md:flex-wrap md:gap-y-2.5 md:overflow-visible lg:max-w-[75vw]">
            {FILTERS.map((f, idx) => {
              const active = bookFilter === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => {
                    setBookFilter(f.id);
                    handleSelect(null);
                  }}
                  className={`seal-chip relative shrink-0 px-4 pb-2.5 pt-3 text-sm tracking-[0.3em] transition-all duration-200 ${
                    active
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/30"
                      : "bg-[#f7f3e9]/95 text-foreground/70 backdrop-blur-sm hover:text-primary"
                  }`}
                  style={{
                    transform: `rotate(${active ? 0 : (idx % 2 === 0 ? -0.8 : 0.8)}deg)`,
                    borderRadius: "2px",
                    boxShadow: active
                      ? undefined
                      : "1px 2px 8px -3px oklch(0.28 0.012 75 / 0.3), inset 0 0 14px oklch(0.9 0.02 85 / 0.5)",
                    border: active
                      ? "1px solid transparent"
                      : "1px solid oklch(0.85 0.012 82)",
                  }}
                >
                  {/* 题签顶部穿绳孔 */}
                  <span
                    className={`absolute left-1/2 top-1 h-1 w-1 -translate-x-1/2 rounded-full ${
                      active ? "bg-primary-foreground/50" : "bg-border"
                    }`}
                  />
                  {f.label}
                </button>
              );
            })}
          </div>}

          <div className={`pointer-events-auto flex w-full flex-col gap-2 sm:w-auto sm:items-end ${lockBook ? "sm:ml-auto" : ""}`}>
            {lockBook === "shediao" && (
              <div className="flex border border-border bg-[#f7f3e9]/95 p-1 text-xs shadow-sm" aria-label="人物显示范围">
                {([
                  ["core", `核心 ${coreCount}`],
                  ["all", `全部出场 ${appearingCount}`],
                  ["mentioned", `仅被提及 ${mentionedCount}`],
                ] as const).map(([scope, label]) => (
                  <button
                    key={scope}
                    onClick={() => {
                      setScopeFilter(scope);
                      handleSelect(null);
                    }}
                    className={`px-3 py-1.5 tracking-wider transition-colors ${
                      scopeFilter === scope
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-primary"
                    }`}
                    aria-pressed={scopeFilter === scope}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {lockBook === "shediao" && (
              <div className="flex w-full items-start gap-2 sm:justify-end">
                <label className="sr-only" htmlFor="shediao-relation-filter">关系类型筛选</label>
                <select
                  id="shediao-relation-filter"
                  aria-label="关系类型筛选"
                  value={relationTypeFilter}
                  onChange={(event) => setRelationTypeFilter(event.target.value as RelationType | "all")}
                  className="min-w-0 flex-1 border border-border bg-[#f7f3e9]/95 px-3 py-2 text-xs text-foreground shadow-sm outline-none focus:border-primary sm:flex-none"
                >
                  <option value="all">全部关系 · {relationPool.length}</option>
                  {availableRelationTypes.map((type) => (
                    <option key={type} value={type}>
                      {RELATION_STYLES[type].label} · {relationPool.filter((relation) => relation.type === type).length}
                    </option>
                  ))}
                </select>
                <details className="group relative shrink-0">
                  <summary className="flex cursor-pointer list-none items-center gap-1.5 border border-border bg-[#f7f3e9]/95 px-3 py-2 text-xs text-muted-foreground shadow-sm hover:text-primary">
                    <ShieldCheck size={14} /> 审计说明
                  </summary>
                  <div className="absolute right-0 top-full z-40 mt-1 w-72 border border-border bg-[#f7f3e9] p-4 text-xs leading-6 shadow-xl">
                    <strong className="block text-sm text-foreground">指定版本核验完成</strong>
                    <p className="mt-1 text-muted-foreground">{BOOK_AUDITS.shediao.edition}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1">
                      <dt className="text-muted-foreground">逐回审计</dt><dd>{BOOK_AUDITS.shediao.unitsAudited}/{BOOK_AUDITS.shediao.unitsTotal} 回</dd>
                      <dt className="text-muted-foreground">实际出场</dt><dd>{appearingCount} 人</dd>
                      <dt className="text-muted-foreground">仅被提及</dt><dd>{mentionedCount} 人</dd>
                      <dt className="text-muted-foreground">未决身份</dt><dd>{BOOK_AUDITS.shediao.unresolved}</dd>
                      <dt className="text-muted-foreground">饱和扫漏</dt><dd>最后两轮 0 / 0</dd>
                    </dl>
                    <p className="mt-3 border-t border-border pt-3 text-muted-foreground">原著只在本地用于审计，不进入网站、仓库或部署产物。</p>
                  </div>
                </details>
              </div>
            )}

          {/* 搜索 */}
          <div className="relative w-full sm:w-72">
            <div
              className="flex items-center gap-2 border border-border bg-[#f7f3e9]/95 px-3.5 py-2.5 backdrop-blur-sm transition-colors focus-within:border-primary/60"
              style={{
                borderRadius: "2px",
                boxShadow:
                  "1px 2px 8px -3px oklch(0.28 0.012 75 / 0.25), inset 0 0 14px oklch(0.9 0.02 85 / 0.5)",
              }}
            >
              <Search size={15} className="shrink-0 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="寻访人物：姓名 / 别号 / 门派"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/70 font-serif-sc"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="text-muted-foreground hover:text-foreground"
                  aria-label="清空搜索"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            {searchResults.length > 0 && (
              <ul
                className="animate-ink-drop thin-scroll absolute mt-1.5 max-h-72 w-full overflow-y-auto border border-border bg-[#f7f3e9] shadow-lg z-30"
                style={{ borderRadius: "2px" }}
              >
                {searchResults.map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => handleNavigate(c.id)}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-accent"
                    >
                      <span className="text-sm font-semibold">{c.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {c.faction}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          </div>
        </div>

        {/* 当前书目信息（左上角下方） */}
        <div className="pointer-events-none absolute left-5 top-[4.5rem] z-[5] hidden max-w-xs sm:block">
          {bookFilter !== "all" ? (
            (() => {
              const b = BOOKS.find((bk) => bk.id === bookFilter)!;
              return (
                <div className="animate-ink-drop mt-2">
                  <p className="font-brush text-3xl text-foreground/85">
                    {b.title}
                  </p>
                  <p className="mt-0.5 text-xs tracking-[0.3em] text-primary font-bold">
                    {b.era}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground text-justify">
                    {b.description}
                  </p>
                </div>
              );
            })()
          ) : (
            <div className="animate-ink-drop mt-2">
              <p className="font-brush text-3xl text-foreground/85">江湖全览</p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground text-justify">
                多部经典人物同卷呈现，郭靖、黄药师等跨书人物以「跨」字朱印标记，串联不同时代的江湖。
              </p>
            </div>
          )}
        </div>

        {/* 图谱 */}
        <div className="absolute inset-0">
          <GraphCanvas
            characters={characters}
            relations={relations}
            selectedId={selectedId}
            onSelect={handleSelect}
            bookFilter={bookFilter}
          />
        </div>

        {/* 图例 */}
        <Legend />

        {/* 操作提示（右下角，墨批注风） */}
        <div className="pointer-events-none absolute bottom-5 right-5 z-[5] hidden items-center gap-2 md:flex">
          <span className="inline-block h-3.5 w-1 bg-primary/60" />
          <span className="font-brush text-sm tracking-wider text-foreground/60">
            点墨点观生平 · 拖拽移卷 · 滚轮缩放
          </span>
        </div>

        {/* 人物详情卷轴 */}
        <CharacterPanel
          character={selectedChar}
          relations={panelRelations}
          onClose={() => handleSelect(null)}
          onNavigate={handleNavigate}
        />
      </section>

      {/* ============ 卷尾 ============ */}
      <footer className="border-t border-border/60 bg-secondary/40 px-6 py-10 sm:px-10">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 text-center">
          <SealLogo className="h-9 w-9 opacity-85" />
          <p className="font-brush text-xl text-foreground/80 tracking-widest mt-2">
            飞雪连天射白鹿，笑书神侠倚碧鸳
          </p>
          <p className="max-w-xl text-xs leading-relaxed tracking-wider text-muted-foreground">
            {lockBook === "shediao"
              ? "《射雕英雄传》已按用户提供的指定版本完成 40 回逐回审计、身份归并与两轮零新增扫漏；人物与关系均保留章节依据，不宣称超出该版本和审计口径的绝对零遗漏。"
              : "本站覆盖金庸十四部经典作品；除《射雕英雄传》外，其余作品目前仍为人物与关系种子图谱，须按指定版本逐章审计后才会标记为完整。"}
          </p>
        </div>
      </footer>

      {/* 江湖八音盒播放器 */}
      <MusicPlayer />
    </div>
  );
}
