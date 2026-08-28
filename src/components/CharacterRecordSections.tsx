import { BadgeCheck, BookOpenText, Route } from "lucide-react";
import type { Character } from "@/data";
import { getCharacterAliases } from "@/data";

interface CharacterRecordSectionsProps {
  character: Character;
  compact?: boolean;
}

const AUDIT_LABEL = {
  unverified: "待核验",
  candidate: "候选记录",
  verified: "原著已核验",
} as const;

export function CharacterRecordSections({
  character,
  compact = false,
}: CharacterRecordSectionsProps) {
  const aliases = getCharacterAliases(character);
  const appearanceRefs = character.appearanceRefs ?? [];
  const hasArchiveDetails =
    aliases.length > 0 ||
    character.firstAppearance ||
    character.lastAppearance ||
    character.auditStatus ||
    character.experiences?.length ||
    appearanceRefs.length > 0;

  if (!hasArchiveDetails) return null;

  return (
    <div className={compact ? "space-y-5" : "space-y-8"}>
      <section>
        <div className="mb-2 flex items-center gap-2 text-xs tracking-[0.25em] text-muted-foreground">
          <BadgeCheck size={13} />
          人物档案
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {character.auditStatus && (
            <span className="border border-primary/40 bg-primary/5 px-2 py-1 text-primary">
              {AUDIT_LABEL[character.auditStatus]}
            </span>
          )}
          {character.presence && (
            <span className="border border-border bg-card px-2 py-1">
              {character.presence === "appeared" ? "实际出场" : "仅被提及"}
            </span>
          )}
          {aliases.map((alias) => (
            <span key={alias} className="border border-border bg-card px-2 py-1">
              {alias}
            </span>
          ))}
        </div>
      </section>

      {(character.firstAppearance || character.lastAppearance) && (
        <section>
          <div className="mb-2 flex items-center gap-2 text-xs tracking-[0.25em] text-muted-foreground">
            <BookOpenText size={13} />
            出场范围
          </div>
          <p className="text-sm leading-7">
            {character.firstAppearance && `初见于${character.firstAppearance}`}
            {character.firstAppearance && character.lastAppearance && (
              <span className="mx-2 text-border">→</span>
            )}
            {character.lastAppearance && `末见于${character.lastAppearance}`}
          </p>
          {appearanceRefs.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {appearanceRefs.slice(0, compact ? 8 : 16).map((ref) => (
                <span key={ref} className="bg-secondary px-2 py-1 text-[11px] text-muted-foreground">
                  {ref}
                </span>
              ))}
              {appearanceRefs.length > (compact ? 8 : 16) && (
                <span className="px-2 py-1 text-[11px] text-muted-foreground">
                  另 {appearanceRefs.length - (compact ? 8 : 16)} 回
                </span>
              )}
            </div>
          )}
        </section>
      )}

      {character.experiences && character.experiences.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2 text-xs tracking-[0.25em] text-muted-foreground">
            <Route size={13} />
            关键经历
          </div>
          <ol className="space-y-3 border-l border-border pl-4">
            {character.experiences.map((experience) => (
              <li key={`${experience.ref}-${experience.title}`}>
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <strong className="text-sm font-medium">{experience.title}</strong>
                  <span className="text-[11px] text-primary">{experience.ref}</span>
                </div>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {experience.detail}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
