import React, { useRef, useState } from "react";
import { X, Download, Copy, Check, Sparkles, Image as ImageIcon, RefreshCw } from "lucide-react";
import * as htmlToImage from "html-to-image";
import type { Character } from "@/data/types";
import { BOOKS, RELATION_STYLES, characterMap, getRelationsOfCharacter } from "@/data";

interface CharacterCardModalProps {
  character: Character | null;
  isOpen: boolean;
  onClose: () => void;
}

type CardTheme = "paper" | "dark" | "bamboo";

const THEMES: { id: CardTheme; name: string; bg: string; text: string; accent: string; previewColor: string }[] = [
  {
    id: "paper",
    name: "宣纸素笺",
    bg: "bg-[#f5f0e6]",
    text: "text-[#2b2825]",
    accent: "text-[#a63a2e]",
    previewColor: "#f5f0e6",
  },
  {
    id: "dark",
    name: "古墨玄香",
    bg: "bg-[#1f1d1b]",
    text: "text-[#e8e2d5]",
    accent: "text-[#d64536]",
    previewColor: "#1f1d1b",
  },
  {
    id: "bamboo",
    name: "竹影清韵",
    bg: "bg-[#edf1e8]",
    text: "text-[#1e2b22]",
    accent: "text-[#9e3328]",
    previewColor: "#edf1e8",
  },
];

const IMPORTANCE_LABEL = {
  protagonist: "主角",
  major: "要角",
  secondary: "配角",
};

const LEISURE_SEALS: Record<string, string> = {
  protagonist: "侠之大者",
  major: "江湖豪杰",
  secondary: "浮生因缘",
};

export default function CharacterCardModal({
  character,
  isOpen,
  onClose,
}: CharacterCardModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<CardTheme>("paper");
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  if (!isOpen || !character) return null;

  const relations = getRelationsOfCharacter(character.id).slice(0, 4);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  /** 生成并下载 PNG 图片 */
  const handleDownload = async () => {
    if (!cardRef.current || isGenerating) return;
    setIsGenerating(true);
    try {
      // 保证渲染节点样式稳定
      const dataUrl = await htmlToImage.toPng(cardRef.current, {
        quality: 0.98,
        pixelRatio: 2,
        cacheBust: true,
      });

      const link = document.createElement("a");
      link.download = `江湖名片-${character.name}.png`;
      link.href = dataUrl;
      link.click();
      showToast("名片图片已成功导出下载！");
    } catch (err) {
      console.error("生成名片图片失败:", err);
      showToast("生成图片失败，请重试");
    } finally {
      setIsGenerating(false);
    }
  };

  /** 复制图片到剪贴板 */
  const handleCopy = async () => {
    if (!cardRef.current || isGenerating) return;
    setIsGenerating(true);
    try {
      const blob = await htmlToImage.toBlob(cardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      if (blob) {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        setCopied(true);
        showToast("已成功复制名片图片到剪贴板！");
        setTimeout(() => setCopied(false), 2500);
      }
    } catch (err) {
      console.error("复制图片失败:", err);
      showToast("剪贴板暂不支持直接粘贴图片，请点击下载");
    } finally {
      setIsGenerating(false);
    }
  };

  // 风格配置
  const isDark = theme === "dark";
  const isBamboo = theme === "bamboo";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col rounded-lg border border-border/80 bg-card/95 shadow-2xl backdrop-blur-md overflow-hidden">
        {/* Modal 头部 */}
        <div className="flex items-center justify-between border-b border-border/70 px-6 py-4 bg-secondary/30">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded bg-primary/10 text-primary">
              <Sparkles size={16} />
            </div>
            <div>
              <h3 className="font-brush text-xl text-foreground">江湖名片 · 水墨画卷</h3>
              <p className="text-xs text-muted-foreground">导出独属于 {character.name} 的人物名片与生平摘要</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X size={18} />
          </button>
        </div>

        {/* 风格切换条 */}
        <div className="flex items-center justify-between gap-3 border-b border-border/50 px-6 py-3 bg-card">
          <span className="text-xs font-medium text-muted-foreground shrink-0">画卷风格:</span>
          <div className="flex items-center gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                  theme === t.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary/70 text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-black/20"
                  style={{ backgroundColor: t.previewColor }}
                />
                {t.name}
              </button>
            ))}
          </div>
        </div>

        {/* 可滚动名片预览区 */}
        <div className="thin-scroll flex-1 overflow-y-auto p-6 flex justify-center bg-black/5">
          {/* ================= Captured Card Element ================= */}
          <div
            ref={cardRef}
            className={`relative w-[520px] shrink-0 p-8 shadow-xl transition-colors duration-200 select-none ${
              isDark
                ? "bg-[#1d1b19] text-[#e8e2d5]"
                : isBamboo
                ? "bg-[#edf1e8] text-[#1e2b22]"
                : "bg-[#f5f0e6] text-[#2c2825]"
            }`}
            style={{
              fontFamily: '"Noto Serif SC", serif',
              boxShadow: "0 10px 30px -5px rgba(0,0,0,0.3)",
            }}
          >
            {/* 水墨边框线条装饰 */}
            <div
              className={`absolute inset-3 border pointer-events-none ${
                isDark ? "border-[#403b35]" : isBamboo ? "border-[#c4d1be]" : "border-[#d8cfbe]"
              }`}
            />
            <div
              className={`absolute inset-4 border pointer-events-none ${
                isDark ? "border-[#2d2925]" : isBamboo ? "border-[#d8e2d2]" : "border-[#ebdcc8]"
              }`}
            />

            {/* 四角祥云/古风角花纹饰 */}
            <div className="absolute top-4 left-4 w-3 h-3 border-t-2 border-l-2 border-primary/60" />
            <div className="absolute top-4 right-4 w-3 h-3 border-t-2 border-r-2 border-primary/60" />
            <div className="absolute bottom-4 left-4 w-3 h-3 border-b-2 border-l-2 border-primary/60" />
            <div className="absolute bottom-4 right-4 w-3 h-3 border-b-2 border-r-2 border-primary/60" />

            {/* 水墨山水 SVG 背景图腾 (底部晕染) */}
            <svg
              className="absolute bottom-0 inset-x-0 w-full h-32 opacity-15 pointer-events-none mix-blend-multiply"
              viewBox="0 0 500 120"
              preserveAspectRatio="none"
            >
              <path
                d="M0 120 L0 80 Q 60 40 120 70 T 250 50 T 380 80 T 500 60 L 500 120 Z"
                fill={isDark ? "#ffffff" : "#3d362d"}
              />
              <path
                d="M0 120 L0 90 Q 90 60 180 85 T 350 70 L 500 100 L 500 120 Z"
                fill={isDark ? "#dedede" : "#1a1612"}
                opacity="0.6"
              />
            </svg>

            {/* 卡片头部：顶端抬头与闲章 */}
            <div className="relative z-10 flex items-center justify-between border-b border-primary/20 pb-4 mb-5">
              <div className="flex items-center gap-2">
                {/* 顶端小印章 */}
                <div className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#a63a2e] text-[#f2ede2] font-brush text-xs font-bold shadow-sm">
                  侠
                </div>
                <div>
                  <span className="font-brush text-base tracking-[0.2em] font-semibold">
                    江湖谱 · 金庸人物名片
                  </span>
                </div>
              </div>

              {/* 闲章效果 */}
              <div className="rounded border-2 border-[#a63a2e] px-2 py-0.5 text-[11px] font-bold text-[#a63a2e] tracking-widest font-brush rotate-[-3deg] shadow-xs">
                {LEISURE_SEALS[character.importance] || "江湖名义"}
              </div>
            </div>

            {/* 卡片主体网格：人物信息 + 竖排名言/书目 */}
            <div className="relative z-10 flex gap-6">
              {/* 左侧主内容 */}
              <div className="flex-1 min-w-0">
                {/* 姓名与朱砂名字印章 */}
                <div className="flex items-start gap-4 mb-4">
                  {/* 大朱砂全名印章 */}
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-sm bg-[#a63a2e] text-[#f2ede2] shadow-md p-2">
                    {character.name.length === 2 ? (
                      <div className="flex flex-col items-center font-brush text-2xl leading-none tracking-widest">
                        <span>{character.name[0]}</span>
                        <span className="mt-1">{character.name[1]}</span>
                      </div>
                    ) : character.name.length === 3 ? (
                      <div className="flex flex-col items-center font-brush text-[19px] leading-none gap-0.5">
                        <span>{character.name[0]}</span>
                        <span>{character.name[1]}</span>
                        <span>{character.name[2]}</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1 font-brush text-base leading-none text-center">
                        <span>{character.name[2]}</span>
                        <span>{character.name[0]}</span>
                        <span>{character.name[3]}</span>
                        <span>{character.name[1]}</span>
                      </div>
                    )}
                  </div>

                  {/* 姓名与别号 */}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-brush text-3xl font-bold leading-tight">
                      {character.name}
                    </h2>
                    {character.alias && (
                      <p
                        className={`text-sm mt-0.5 font-medium tracking-wide ${
                          isDark ? "text-[#b0a99c]" : "text-[#6b6255]"
                        }`}
                      >
                        {character.alias}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {character.books.map((b) => {
                        const book = BOOKS.find((bk) => bk.id === b);
                        return (
                          <span
                            key={b}
                            className="rounded-xs border border-[#a63a2e]/60 px-1.5 py-0.5 text-[10px] tracking-widest font-bold text-[#a63a2e]"
                          >
                            《{book?.shortTitle || b}》
                          </span>
                        );
                      })}
                      <span
                        className={`rounded-xs px-1.5 py-0.5 text-[10px] tracking-widest ${
                          isDark ? "bg-[#38332c] text-[#d1c8ba]" : "bg-[#e8dfcf] text-[#4d453a]"
                        }`}
                      >
                        {IMPORTANCE_LABEL[character.importance]}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 门派与身份 */}
                <div
                  className={`rounded-sm p-2.5 mb-3 text-xs leading-relaxed border ${
                    isDark
                      ? "bg-[#282522] border-[#3a352f]"
                      : isBamboo
                      ? "bg-[#e2e8dc] border-[#c8d4c1]"
                      : "bg-[#eae3d5] border-[#dacfb9]"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1 text-[11px] font-bold text-[#a63a2e] tracking-wider font-brush">
                    <span>❖ 门派身份</span>
                  </div>
                  <div className="font-semibold text-sm">
                    {character.faction} <span className="opacity-40 font-normal">|</span> {character.role}
                  </div>
                </div>

                {/* 武功绝学 */}
                {character.skills && character.skills.length > 0 && (
                  <div className="mb-3">
                    <div className="text-[11px] font-bold text-[#a63a2e] tracking-wider font-brush mb-1.5">
                      ❖ 武功绝学
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {character.skills.map((skill) => (
                        <span
                          key={skill}
                          className={`rounded-xs px-2 py-0.5 text-xs font-medium border ${
                            isDark
                              ? "border-[#403a33] bg-[#2a2622] text-[#dcd4c6]"
                              : "border-[#d8cea1]/80 bg-[#f7f2e6] text-[#3d372e]"
                          }`}
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* 生平摘要 */}
                <div className="mb-3">
                  <div className="text-[11px] font-bold text-[#a63a2e] tracking-wider font-brush mb-1">
                    ❖ 生平纪略
                  </div>
                  <p
                    className={`text-xs leading-relaxed text-justify font-serif-sc line-clamp-4 ${
                      isDark ? "text-[#d6cebf]" : "text-[#3f3931]"
                    }`}
                  >
                    {character.bio}
                  </p>
                </div>

                {/* 江湖因缘 (精简预览) */}
                {relations.length > 0 && (
                  <div>
                    <div className="text-[11px] font-bold text-[#a63a2e] tracking-wider font-brush mb-1">
                      ❖ 江湖因缘
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {relations.map((r, idx) => {
                        const otherId = r.source === character.id ? r.target : r.source;
                        const other = characterMap.get(otherId);
                        if (!other) return null;
                        const style = RELATION_STYLES[r.type];
                        return (
                          <div
                            key={idx}
                            className={`flex items-center justify-between px-2 py-1 rounded-xs text-[11px] border ${
                              isDark
                                ? "bg-[#25221f] border-[#38332d]"
                                : "bg-[#f2ebe0] border-[#dfd6c4]"
                            }`}
                          >
                            <span className="font-medium truncate max-w-[70px]">{other.name}</span>
                            <span
                              className="font-bold text-[10px] shrink-0"
                              style={{ color: style.color === "#3d3a33" && isDark ? "#b0a99c" : style.color }}
                            >
                              {r.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 右侧：竖排书法楹联与小章 */}
              <div className="shrink-0 flex flex-col items-center justify-between border-l border-primary/20 pl-4 py-1">
                <div className="vertical-text font-brush text-sm tracking-[0.35em] text-[#a63a2e] opacity-90 h-48 select-none">
                  飞雪连天射白鹿 笑书神侠倚碧鸳
                </div>

                {/* 底部方形落款印 */}
                <div className="mt-4 flex flex-col items-center gap-1">
                  <div className="w-9 h-9 border-2 border-[#a63a2e] p-0.5 flex items-center justify-center text-[#a63a2e] font-brush text-[10px] leading-none text-center font-bold rotate-[-1deg]">
                    水墨<br />江湖
                  </div>
                  <span className="text-[8px] tracking-widest opacity-50 uppercase">Jianghu</span>
                </div>
              </div>
            </div>

            {/* 名片底部页脚说明 */}
            <div className="relative z-10 mt-5 pt-3 border-t border-primary/15 flex items-center justify-between text-[10px] opacity-60">
              <span>金庸武侠人物交互关系图卷</span>
              <span>扫码 / 查看详情 · 水墨江湖</span>
            </div>
          </div>
        </div>

        {/* 底部操作控制区 */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border/70 px-6 py-4 bg-secondary/30">
          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
            <ImageIcon size={14} className="text-primary" />
            <span>生成高清水墨图片名片，包含完整印章与生平</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              onClick={handleCopy}
              disabled={isGenerating}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent disabled:opacity-50"
            >
              {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
              <span>{copied ? "已复制" : "复制图片"}</span>
            </button>

            <button
              onClick={handleDownload}
              disabled={isGenerating}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>渲染中...</span>
                </>
              ) : (
                <>
                  <Download size={14} />
                  <span>保存名片图片</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Toast 提示框 */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-md bg-primary px-4 py-2 text-xs text-primary-foreground shadow-lg animate-bounce">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
