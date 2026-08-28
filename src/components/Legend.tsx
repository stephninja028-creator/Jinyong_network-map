/**
 * 水墨江湖 · 图例（左下角）
 * 评审修订：宣纸纸片 + 题签样式，非通用数据面板
 */
import { useState } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import { RELATION_STYLES, type RelationType } from "@/data";

const ORDER: RelationType[] = [
  "lover",
  "family",
  "master",
  "sworn",
  "enemy",
  "friend",
  "ally",
];

export default function Legend() {
  const [open, setOpen] = useState(() =>
    typeof window === "undefined"
      ? true
      : window.matchMedia("(min-width: 768px)").matches,
  );

  return (
    <div
      className="pointer-events-auto absolute bottom-5 left-5 z-10 w-44 border border-border/70 bg-[#f7f3e9]/95 backdrop-blur-sm"
      style={{
        boxShadow:
          "2px 3px 12px -4px oklch(0.28 0.012 75 / 0.25), inset 0 0 24px oklch(0.9 0.02 85 / 0.5)",
      }}
    >
      {/* 题签头：左侧朱砂竖条 */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3.5 py-2.5 transition-colors hover:bg-accent/40"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2.5">
          <span className="inline-block h-4 w-1 bg-primary/80" />
          <span className="font-brush text-base text-foreground/85">凡例</span>
        </span>
        {open ? (
          <ChevronDown size={14} className="text-muted-foreground" />
        ) : (
          <ChevronUp size={14} className="text-muted-foreground" />
        )}
      </button>
      {open && (
        <div className="border-t border-dashed border-border/70 px-3.5 py-3">
          <ul className="space-y-2">
            {ORDER.map((t) => {
              const s = RELATION_STYLES[t];
              return (
                <li key={t} className="flex items-center gap-2.5">
                  <svg width="28" height="6" className="shrink-0">
                    <line
                      x1="0"
                      y1="3"
                      x2="28"
                      y2="3"
                      stroke={s.color}
                      strokeWidth="1.8"
                      strokeDasharray={s.dash}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="text-xs tracking-wider text-foreground/80">
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 border-t border-dashed border-border/70 pt-2.5">
            <ul className="space-y-1.5">
              <li className="flex items-center gap-2.5">
                <span className="inline-block h-3.5 w-3.5 rotate-3 rounded-[2px] bg-[#a63a2e]" />
                <span className="text-xs tracking-wider text-foreground/80">
                  主角 · 朱印
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="inline-block h-3 w-3 rounded-full bg-[#33302a]" />
                <span className="text-xs tracking-wider text-foreground/80">
                  要角 · 浓墨
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#6e695c]" />
                <span className="text-xs tracking-wider text-foreground/80">
                  配角 · 淡墨
                </span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
