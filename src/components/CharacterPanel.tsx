/**
 * 水墨江湖 · 人物详情卷轴面板
 * 风格：宣纸卡片 + 朱砂印章姓名 + 竖排别号 + 墨色分割线
 */
import { useMemo, useState } from "react";
import { X, Swords, Landmark, ScrollText, Link2, Sparkles } from "lucide-react";
import type { Character } from "@/data";
import CharacterCardModal from "@/components/CharacterCardModal";
import {
  BOOKS,
  RELATION_STYLES,
  characterMap,
  getRelationsOfCharacter,
} from "@/data";

interface Props {
  character: Character | null;
  onClose: () => void;
  onNavigate: (id: string) => void;
}

const IMPORTANCE_LABEL = {
  protagonist: "主角",
  major: "要角",
  secondary: "配角",
};

export default function CharacterPanel({ character, onClose, onNavigate }: Props) {
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);

  const relations = useMemo(
    () => (character ? getRelationsOfCharacter(character.id) : []),
    [character],
  );

  if (!character) return null;

  return (
    <>
      <aside
        className="scroll-panel-shadow animate-ink-drop absolute inset-y-0 right-0 z-20 flex w-full max-w-md flex-col border-l border-border/80 bg-card/95 backdrop-blur-sm"
        aria-label={`${character.name}的人物详情`}
      >
        {/* 顶部：姓名区 */}
        <header className="relative border-b border-border/70 px-7 pb-5 pt-6">
          <div className="absolute right-5 top-5 flex items-center gap-2">
            <button
              onClick={() => setIsCardModalOpen(true)}
              className="seal-chip flex items-center gap-1.5 rounded-sm border border-primary/50 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition-all hover:bg-primary hover:text-primary-foreground shadow-xs"
              title="生成人物水墨名片图片"
            >
              <Sparkles size={13} />
              <span>生成名片</span>
            </button>
            <button
              onClick={onClose}
              className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="关闭详情面板"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex items-start gap-4 pr-24">
            {/* 印章式姓名 */}
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-sm bg-primary shadow-[0_2px_10px_-2px] shadow-primary/40 p-2.5">
              {character.name.length === 2 ? (
                <div className="flex flex-col items-center justify-center font-brush text-2xl leading-none tracking-widest text-primary-foreground">
                  <span>{character.name[0]}</span>
                  <span className="mt-1">{character.name[1]}</span>
                </div>
              ) : character.name.length === 3 ? (
                <div className="flex flex-col items-center justify-center font-brush text-[18px] leading-none gap-0.5 text-primary-foreground">
                  <span>{character.name[0]}</span>
                  <span>{character.name[1]}</span>
                  <span>{character.name[2]}</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-x-1.5 gap-y-1 font-brush text-lg leading-none text-center text-primary-foreground">
                  <span>{character.name[2]}</span>
                  <span>{character.name[0]}</span>
                  <span>{character.name[3]}</span>
                  <span>{character.name[1]}</span>
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-brush text-3xl leading-tight text-foreground">
                {character.name}
              </h2>
              {character.alias && (
                <p className="mt-1 text-sm tracking-wide text-muted-foreground">
                  {character.alias}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {character.books.map((b) => {
                  const book = BOOKS.find((bk) => bk.id === b);
                  return (
                    <span
                      key={b}
                      className="rounded-sm border border-primary/50 px-1.5 py-0.5 text-[11px] tracking-widest text-primary"
                    >
                      {book?.shortTitle}
                    </span>
                  );
                })}
                <span className="rounded-sm bg-secondary px-1.5 py-0.5 text-[11px] tracking-widest text-secondary-foreground">
                  {IMPORTANCE_LABEL[character.importance]}
                </span>
              </div>
            </div>
          </div>
        </header>

      {/* 滚动内容 */}
      <div className="thin-scroll flex-1 overflow-y-auto px-7 py-5">
        {/* 门派与身份 */}
        <section className="mb-5">
          <div className="mb-2 flex items-center gap-2 text-xs tracking-[0.25em] text-muted-foreground">
            <Landmark size={13} />
            门派身份
          </div>
          <p className="text-[15px] leading-relaxed text-foreground">
            <span className="font-semibold">{character.faction}</span>
            <span className="mx-2 text-border">|</span>
            {character.role}
          </p>
        </section>

        {/* 武功绝学 */}
        {character.skills && character.skills.length > 0 && (
          <section className="mb-5">
            <div className="mb-2 flex items-center gap-2 text-xs tracking-[0.25em] text-muted-foreground">
              <Swords size={13} />
              武功绝学
            </div>
            <div className="flex flex-wrap gap-2">
              {character.skills.map((s) => (
                <span
                  key={s}
                  className="rounded-sm border border-border bg-secondary/60 px-2.5 py-1 text-[13px] text-secondary-foreground"
                >
                  {s}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* 生平 */}
        <section className="mb-6">
          <div className="mb-2 flex items-center gap-2 text-xs tracking-[0.25em] text-muted-foreground">
            <ScrollText size={13} />
            生平纪略
          </div>
          <p className="text-justify text-[14.5px] leading-[1.9] text-foreground/90 font-serif-sc">
            {character.bio}
          </p>
        </section>

        {/* 因缘关系 */}
        <section className="pb-6">
          <div className="mb-3 flex items-center gap-2 text-xs tracking-[0.25em] text-muted-foreground">
            <Link2 size={13} />
            江湖因缘 · {relations.length}
          </div>
          <ul className="space-y-1.5">
            {relations.map((r, i) => {
              const otherId = r.source === character.id ? r.target : r.source;
              const other = characterMap.get(otherId);
              if (!other) return null;
              const style = RELATION_STYLES[r.type];
              return (
                <li key={`${r.source}-${r.target}-${i}`}>
                  <button
                    onClick={() => onNavigate(otherId)}
                    className="group flex w-full items-center gap-3 rounded-sm border border-transparent px-2.5 py-2 text-left transition-all duration-150 hover:border-border hover:bg-accent/70"
                  >
                    <span
                      className="inline-block h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: style.color }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="text-[14px] font-medium text-foreground group-hover:text-primary">
                        {other.name}
                      </span>
                      {other.alias && (
                        <span className="ml-2 hidden text-xs text-muted-foreground sm:inline">
                          {other.alias.split("·")[0].trim()}
                        </span>
                      )}
                    </span>
                    <span
                      className="shrink-0 text-xs"
                      style={{ color: style.color }}
                    >
                      {r.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </aside>

    {/* 人物水墨名片弹窗 */}
    <CharacterCardModal
      character={character}
      isOpen={isCardModalOpen}
      onClose={() => setIsCardModalOpen(false)}
    />
  </>
  );
}
