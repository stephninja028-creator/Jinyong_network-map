import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Sparkles,
  Heart,
  Shuffle,
  RefreshCw,
  Search,
  Download,
  Copy,
  Check,
  Feather,
  BookOpen,
  Zap,
} from "lucide-react";
import { toPng } from "html-to-image";
import {
  allCharacters,
  BOOKS,
  characterMap,
  type Character,
  type BookId,
} from "@/data";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialChar1Id?: string | null;
}

interface FateResult {
  title: string;
  matchScore: string;
  story: string;
  comboMove: string;
  yuelaoVerdict: string;
}

const LOADING_TEXTS = [
  "月老正将《葵花宝典》与《降龙十八掌》打结中...",
  "三生石上正刻下无稽之谈...",
  "正在计算打狗棒法与九阳神功的生化反应...",
  "月老喝了三斤烧刀子，正在胡乱牵线...",
  "脑洞星人正在跨越金庸十四书寻找宿命...",
];

export default function FateMatcherModal({
  isOpen,
  onClose,
  initialChar1Id,
}: Props) {
  const [char1Id, setChar1Id] = useState<string>("guo_jing");
  const [char2Id, setChar2Id] = useState<string>("dongfang_bubai");
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMsgIndex, setLoadingMsgIndex] = useState<number>(0);
  const [result, setResult] = useState<FateResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 人物选择弹窗状态
  const [selectingSlot, setSelectingChar] = useState<"char1" | "char2" | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<BookId | "all">("all");

  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const resultCardRef = useRef<HTMLDivElement>(null);

  // 设置初始人物
  useEffect(() => {
    if (initialChar1Id && characterMap.has(initialChar1Id)) {
      setChar1Id(initialChar1Id);
      // 选择一个不同书的随机人物作为char2
      const candidateList = allCharacters.filter((c) => c.id !== initialChar1Id);
      if (candidateList.length > 0) {
        const rand = candidateList[Math.floor(Math.random() * candidateList.length)];
        setChar2Id(rand.id);
      }
    }
  }, [initialChar1Id]);

  // 加载动画提示切换
  useEffect(() => {
    if (!loading) return;
    const interval = setInterval(() => {
      setLoadingMsgIndex((prev) => (prev + 1) % LOADING_TEXTS.length);
    }, 1800);
    return () => clearInterval(interval);
  }, [loading]);

  if (!isOpen) return null;

  const char1 = characterMap.get(char1Id) || allCharacters[0];
  const char2 = characterMap.get(char2Id) || allCharacters[1];

  // 随机乱牵红线
  const handleRandomize = () => {
    const idx1 = Math.floor(Math.random() * allCharacters.length);
    let idx2 = Math.floor(Math.random() * allCharacters.length);
    while (idx2 === idx1 && allCharacters.length > 1) {
      idx2 = Math.floor(Math.random() * allCharacters.length);
    }
    setChar1Id(allCharacters[idx1].id);
    setChar2Id(allCharacters[idx2].id);
    setResult(null);
    setError(null);
  };

  // 交换左右人物
  const handleSwap = () => {
    setChar1Id(char2Id);
    setChar2Id(char1Id);
    setResult(null);
  };

  // 提交生成羁绊
  const handleGenerate = async () => {
    if (char1Id === char2Id) {
      setError("红线不能牵给自己哦，请选择两位不同的江湖大侠！");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    const book1 = BOOKS.find((b) => char1.books.includes(b.id))?.title || "金庸作品";
    const book2 = BOOKS.find((b) => char2.books.includes(b.id))?.title || "金庸作品";

    const payloadChar1 = {
      name: char1.name,
      faction: char1.faction,
      bookName: book1,
      bio: char1.bio,
      skills: char1.skills,
    };

    const payloadChar2 = {
      name: char2.name,
      faction: char2.faction,
      bookName: book2,
      bio: char2.bio,
      skills: char2.skills,
    };

    try {
      const response = await fetch("/api/match-fate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          char1: payloadChar1,
          char2: payloadChar2,
        }),
      });

      if (!response.ok) {
        throw new Error("生成羁绊失败，请重试");
      }

      const data = await response.json();
      setResult(data);
    } catch (err: any) {
      console.error(err);
      setError("AI 月老酒喝多了暂时打盹，请重试牵线！");
    } finally {
      setLoading(false);
    }
  };

  // 导出图片
  const handleExportCard = async () => {
    if (!resultCardRef.current || isExporting) return;
    try {
      setIsExporting(true);
      const dataUrl = await toPng(resultCardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        style: {
          transform: "scale(1)",
        },
      });
      const link = document.createElement("a");
      link.download = `【月老红线】${char1.name}_${char2.name}_宿命羁绊.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Failed to export fate card:", err);
    } finally {
      setIsExporting(false);
    }
  };

  // 复制文本
  const handleCopyText = () => {
    if (!result) return;
    const text = `【金庸月老红线局 · 奇妙羁绊】\n组合：${char1.name} × ${char2.name}\n称号：${result.title}\n契合度：${result.matchScore}\n\n【前世今生】\n${result.story}\n\n【合体绝学】\n${result.comboMove}\n\n【月老判词】\n${result.yuelaoVerdict}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 人物选择过滤
  const filteredCharacters = allCharacters.filter((c) => {
    const matchesSearch =
      c.name.includes(searchQuery) ||
      (c.alias && c.alias.includes(searchQuery)) ||
      c.faction.includes(searchQuery);
    const matchesBook =
      selectedBook === "all" ? true : c.books.includes(selectedBook);
    return matchesSearch && matchesBook;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md animate-fade-in">
      {/* 主弹窗容器 */}
      <div className="relative flex flex-col w-full max-w-2xl max-h-[92vh] rounded-lg border-2 border-[#a63a2e]/40 bg-[#f7f3e9] shadow-2xl overflow-hidden text-foreground">
        {/* 背景水墨纹理 */}
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(#a63a2e 0.5px, transparent 0.5px), radial-gradient(#2b2b2b 0.5px, #f7f3e9 0.5px)`,
            backgroundSize: "20px 20px",
            backgroundPosition: "0 0, 10px 10px",
          }}
        />

        {/* 顶部标题栏 */}
        <header className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-[#a63a2e]/30 bg-[#efe7d8]/90">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded bg-[#a63a2e] text-[#f2ede2] shadow-md">
              <Heart size={20} className="fill-[#f2ede2] animate-pulse" />
            </div>
            <div>
              <h2 className="font-brush text-2xl tracking-widest text-[#a63a2e] flex items-center gap-2">
                千里姻缘一线牵
                <span className="text-xs font-sans tracking-normal bg-[#a63a2e]/10 text-[#a63a2e] px-2 py-0.5 rounded border border-[#a63a2e]/30">
                  月老红线局
                </span>
              </h2>
              <p className="text-xs text-muted-foreground tracking-wider">
                选择两位大侠，AI 乱牵线生成搞怪、反差、脑洞大开的奇妙羁绊！
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-muted-foreground hover:bg-black/10 transition-colors"
            aria-label="关闭"
          >
            <X size={20} />
          </button>
        </header>

        {/* 内容区 */}
        <div className="relative z-10 flex-1 overflow-y-auto p-5 sm:p-6 thin-scroll">
          {/* 选择人物展示双人组 */}
          <div className="relative flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl border border-[#a63a2e]/20 bg-[#f0e8d9]/70 shadow-inner">
            {/* 左人物 A */}
            <div className="flex-1 flex flex-col items-center text-center p-3 rounded-lg border border-border/60 bg-white/70 shadow-xs hover:border-[#a63a2e]/40 transition-all w-full">
              <div className="text-[11px] font-semibold text-[#a63a2e] tracking-widest mb-1 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a63a2e]" />
                红线左端
              </div>
              <div className="relative flex h-16 w-16 my-2 items-center justify-center rounded-sm bg-[#a63a2e] text-[#f2ede2] font-brush text-2xl font-bold shadow-md shadow-[#a63a2e]/25">
                {char1.name.slice(0, 2)}
              </div>
              <h3 className="font-brush text-2xl font-bold text-foreground">
                {char1.name}
              </h3>
              <p className="text-xs text-muted-foreground tracking-wide mt-0.5">
                {char1.faction} · 《
                {BOOKS.find((b) => char1.books.includes(b.id))?.shortTitle}》
              </p>
              <button
                onClick={() => setSelectingChar("char1")}
                className="mt-3 flex items-center gap-1 text-xs text-[#a63a2e] font-medium border border-[#a63a2e]/30 px-3 py-1 rounded bg-[#a63a2e]/5 hover:bg-[#a63a2e] hover:text-[#f2ede2] transition-colors"
              >
                <RefreshCw size={12} />
                更换人物
              </button>
            </div>

            {/* 中间红线连接互动 */}
            <div className="flex flex-col items-center justify-center gap-2 shrink-0 my-2 sm:my-0">
              <div className="relative flex items-center justify-center">
                <div className="h-0.5 w-12 sm:w-16 bg-gradient-to-r from-transparent via-[#a63a2e] to-transparent animate-pulse" />
                <div className="mx-2 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#a63a2e] bg-[#f7f3e9] shadow-md shadow-[#a63a2e]/30">
                  <Heart size={20} className="text-[#a63a2e] fill-[#a63a2e]" />
                </div>
                <div className="h-0.5 w-12 sm:w-16 bg-gradient-to-r from-transparent via-[#a63a2e] to-transparent animate-pulse" />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSwap}
                  className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground bg-black/5 hover:bg-black/10 px-2 py-0.5 rounded transition-colors"
                  title="互换位置"
                >
                  <RefreshCw size={11} /> 互换
                </button>
                <button
                  onClick={handleRandomize}
                  className="flex items-center gap-1 text-[11px] text-[#a63a2e] font-semibold bg-[#a63a2e]/10 hover:bg-[#a63a2e]/20 px-2.5 py-0.5 rounded transition-colors"
                  title="随机匹配两位大侠"
                >
                  <Shuffle size={11} /> 乱牵红线
                </button>
              </div>
            </div>

            {/* 右人物 B */}
            <div className="flex-1 flex flex-col items-center text-center p-3 rounded-lg border border-border/60 bg-white/70 shadow-xs hover:border-[#a63a2e]/40 transition-all w-full">
              <div className="text-[11px] font-semibold text-[#a63a2e] tracking-widest mb-1 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a63a2e]" />
                红线右端
              </div>
              <div className="relative flex h-16 w-16 my-2 items-center justify-center rounded-sm bg-[#a63a2e] text-[#f2ede2] font-brush text-2xl font-bold shadow-md shadow-[#a63a2e]/25">
                {char2.name.slice(0, 2)}
              </div>
              <h3 className="font-brush text-2xl font-bold text-foreground">
                {char2.name}
              </h3>
              <p className="text-xs text-muted-foreground tracking-wide mt-0.5">
                {char2.faction} · 《
                {BOOKS.find((b) => char2.books.includes(b.id))?.shortTitle}》
              </p>
              <button
                onClick={() => setSelectingChar("char2")}
                className="mt-3 flex items-center gap-1 text-xs text-[#a63a2e] font-medium border border-[#a63a2e]/30 px-3 py-1 rounded bg-[#a63a2e]/5 hover:bg-[#a63a2e] hover:text-[#f2ede2] transition-colors"
              >
                <RefreshCw size={12} />
                更换人物
              </button>
            </div>
          </div>

          {/* 生成按钮 */}
          <div className="mt-5 flex justify-center">
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="seal-chip relative flex items-center gap-2 rounded-md bg-[#a63a2e] px-10 py-3.5 text-base font-bold tracking-[0.2em] text-[#f2ede2] shadow-lg shadow-[#a63a2e]/30 hover:bg-[#8e2d23] active:scale-95 disabled:opacity-60 transition-all cursor-pointer"
            >
              <Sparkles size={18} className={loading ? "animate-spin" : ""} />
              <span>
                {loading
                  ? "AI 月老正在系红线..."
                  : "牵连红线 · AI 缔结奇缘"}
              </span>
            </button>
          </div>

          {/* 错误提示 */}
          {error && (
            <div className="mt-4 p-3 rounded text-center text-xs text-red-700 bg-red-100 border border-red-300">
              {error}
            </div>
          )}

          {/* 加载状态 */}
          {loading && (
            <div className="mt-8 flex flex-col items-center justify-center py-10 space-y-4">
              <div className="relative flex items-center justify-center h-20 w-20">
                <div className="absolute inset-0 rounded-full border-4 border-t-[#a63a2e] border-r-transparent border-b-[#a63a2e] border-l-transparent animate-spin" />
                <Heart size={32} className="text-[#a63a2e] fill-[#a63a2e] animate-pulse" />
              </div>
              <p className="font-brush text-xl text-[#a63a2e] tracking-widest text-center animate-pulse">
                {LOADING_TEXTS[loadingMsgIndex]}
              </p>
              <p className="text-xs text-muted-foreground">
                基于 Gemini 大模型脑洞实时推演，稍等片刻...
              </p>
            </div>
          )}

          {/* 结果展示卡片 */}
          {result && !loading && (
            <div className="mt-6 animate-fade-in">
              <div
                ref={resultCardRef}
                className="relative rounded-xl border-2 border-[#a63a2e]/60 bg-[#faf6ed] p-6 shadow-xl text-foreground space-y-5"
                style={{
                  backgroundImage: "radial-gradient(#a63a2e 0.3px, transparent 0.3px)",
                  backgroundSize: "16px 16px",
                }}
              >
                {/* 印章角落 */}
                <div className="absolute top-4 right-4 flex items-center gap-1.5 opacity-80 pointer-events-none">
                  <div className="border border-[#a63a2e] px-2 py-0.5 rounded text-[10px] font-bold text-[#a63a2e] uppercase tracking-widest font-brush">
                    月老赤线认证
                  </div>
                </div>

                {/* 结果头部 */}
                <div className="border-b border-[#a63a2e]/30 pb-4 pr-24">
                  <div className="inline-block bg-[#a63a2e] text-[#f2ede2] text-xs px-2.5 py-0.5 rounded-xs font-semibold tracking-wider mb-2">
                    羁绊契合度：{result.matchScore}
                  </div>
                  <h3 className="font-brush text-2xl sm:text-3xl font-bold text-[#a63a2e] leading-tight">
                    {result.title}
                  </h3>
                  <div className="mt-2 text-xs text-muted-foreground flex items-center gap-2">
                    <span className="font-semibold text-foreground">{char1.name}</span>
                    <span className="text-[#a63a2e] font-bold">♥</span>
                    <span className="font-semibold text-foreground">{char2.name}</span>
                  </div>
                </div>

                {/* 搞笑前世今生故事 */}
                <div>
                  <h4 className="flex items-center gap-2 font-brush text-lg font-bold text-[#a63a2e] mb-2">
                    <Feather size={16} />
                    【奇妙羁绊 · 前世今生】
                  </h4>
                  <p className="text-sm leading-relaxed text-foreground/90 font-serif-sc text-justify bg-[#f2ede2]/80 p-4 rounded-lg border border-[#a63a2e]/20 shadow-inner whitespace-pre-line">
                    {result.story}
                  </p>
                </div>

                {/* 合体绝学 */}
                <div>
                  <h4 className="flex items-center gap-2 font-brush text-lg font-bold text-[#a63a2e] mb-2">
                    <Zap size={16} />
                    【独创合体绝学】
                  </h4>
                  <div className="rounded-lg border border-[#a63a2e]/30 bg-[#a63a2e]/5 p-3.5 text-sm font-medium text-[#a63a2e] tracking-wide flex items-start gap-2.5">
                    <span className="shrink-0 text-xl">⚔️</span>
                    <div className="flex-1">
                      {result.comboMove}
                    </div>
                  </div>
                </div>

                {/* 月老打油诗 */}
                <div>
                  <h4 className="flex items-center gap-2 font-brush text-lg font-bold text-[#a63a2e] mb-2">
                    <BookOpen size={16} />
                    【月老断语】
                  </h4>
                  <div className="relative rounded-lg border border-dashed border-[#a63a2e]/50 bg-white/60 p-4 text-center">
                    <p className="font-brush text-lg leading-relaxed text-foreground/90 whitespace-pre-line">
                      {result.yuelaoVerdict}
                    </p>
                  </div>
                </div>

                {/* 水印落款 */}
                <div className="pt-2 flex items-center justify-between text-[11px] text-muted-foreground/70 border-t border-border/50">
                  <span>金庸武侠人物图谱 · 千里姻缘一线牵</span>
                  <span>AI 生成 · 仅供娱乐</span>
                </div>
              </div>

              {/* 卡片操作工具栏 */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={handleExportCard}
                  disabled={isExporting}
                  className="flex items-center gap-1.5 rounded-sm bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90 transition-all"
                >
                  <Download size={14} />
                  <span>{isExporting ? "导出中..." : "导出姻缘名片"}</span>
                </button>
                <button
                  onClick={handleCopyText}
                  className="flex items-center gap-1.5 rounded-sm border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-accent transition-all"
                >
                  {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                  <span>{copied ? "已复制羁绊文案" : "复制羁绊文字"}</span>
                </button>
                <button
                  onClick={handleRandomize}
                  className="flex items-center gap-1.5 rounded-sm border border-[#a63a2e]/40 bg-[#a63a2e]/10 px-4 py-2 text-xs font-semibold text-[#a63a2e] hover:bg-[#a63a2e] hover:text-white transition-all"
                >
                  <Shuffle size={14} />
                  <span>再换一对</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============ 人物选择弹窗 (Sub-modal) ============ */}
      {selectingSlot && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in">
          <div className="flex flex-col w-full max-w-lg max-h-[80vh] rounded-lg border border-border bg-[#f7f3e9] shadow-2xl overflow-hidden">
            <header className="flex items-center justify-between px-5 py-3 border-b border-border bg-[#efe7d8]">
              <h3 className="font-brush text-xl text-foreground flex items-center gap-2">
                选择大侠（{selectingSlot === "char1" ? "红线左端" : "红线右端"}）
              </h3>
              <button
                onClick={() => setSelectingChar(null)}
                className="p-1 text-muted-foreground hover:text-foreground rounded"
              >
                <X size={18} />
              </button>
            </header>

            {/* 搜索与书目筛选 */}
            <div className="p-4 border-b border-border/60 bg-white/40 space-y-3">
              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  type="text"
                  placeholder="搜索人物、别号、门派..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded border border-border bg-white pl-9 pr-3 py-1.5 text-xs text-foreground focus:border-[#a63a2e] focus:outline-none"
                />
              </div>

              {/* 书目标签 */}
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto thin-scroll">
                <button
                  onClick={() => setSelectedBook("all")}
                  className={`px-2 py-0.5 text-[11px] rounded transition-colors ${
                    selectedBook === "all"
                      ? "bg-[#a63a2e] text-[#f2ede2] font-semibold"
                      : "bg-black/5 text-muted-foreground hover:bg-black/10"
                  }`}
                >
                  全览
                </button>
                {BOOKS.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setSelectedBook(b.id)}
                    className={`px-2 py-0.5 text-[11px] rounded transition-colors ${
                      selectedBook === b.id
                        ? "bg-[#a63a2e] text-[#f2ede2] font-semibold"
                        : "bg-black/5 text-muted-foreground hover:bg-black/10"
                    }`}
                  >
                    {b.shortTitle}
                  </button>
                ))}
              </div>
            </div>

            {/* 人物列表 */}
            <div className="flex-1 overflow-y-auto p-3 thin-scroll">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {filteredCharacters.map((c) => {
                  const isSelected =
                    (selectingSlot === "char1" && c.id === char1Id) ||
                    (selectingSlot === "char2" && c.id === char2Id);
                  const isOtherSelected =
                    (selectingSlot === "char1" && c.id === char2Id) ||
                    (selectingSlot === "char2" && c.id === char1Id);

                  return (
                    <button
                      key={c.id}
                      disabled={isOtherSelected}
                      onClick={() => {
                        if (selectingSlot === "char1") {
                          setChar1Id(c.id);
                        } else {
                          setChar2Id(c.id);
                        }
                        setSelectingChar(null);
                        setResult(null);
                      }}
                      className={`flex items-center gap-2.5 p-2 rounded text-left border transition-all ${
                        isSelected
                          ? "border-[#a63a2e] bg-[#a63a2e]/10 text-[#a63a2e] font-semibold"
                          : isOtherSelected
                            ? "opacity-40 border-border bg-gray-100 cursor-not-allowed"
                            : "border-border/60 bg-white/70 hover:border-[#a63a2e]/50 hover:bg-white text-foreground"
                      }`}
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#a63a2e] text-[#f2ede2] font-brush text-sm">
                        {c.name.slice(0, 1)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium truncate">
                          {c.name}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {c.faction}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredCharacters.length === 0 && (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  未找到匹配的人物
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
