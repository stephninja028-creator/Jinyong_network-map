import { ArrowLeft, ArrowRight, Landmark, Network, Swords } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ShediaoHeader } from "@/components/ShediaoHeader";
import { CharacterRecordSections } from "@/components/CharacterRecordSections";
import {
  characterMap,
  getCharacterForBook,
  getVerifiedRelationsOfCharacter,
  RELATION_STYLES,
} from "@/data";
import { useDocumentMetadata } from "@/hooks/useDocumentMetadata";

export function ShediaoCharacterPage() {
  const { id } = useParams();
  const baseCharacter = id ? characterMap.get(id) : undefined;
  const character = baseCharacter?.books.includes("shediao") &&
    baseCharacter.entityKind !== "collective"
    ? getCharacterForBook(baseCharacter, "shediao")
    : undefined;
  const relations = character
    ? getVerifiedRelationsOfCharacter(character.id, "shediao")
    : [];
  useDocumentMetadata(
    character ? `${character.name} · 射雕英雄传人物档案` : "射雕英雄传人物档案",
    character ? `${character.name}${character.alias ? `（${character.alias}）` : ""}的人物生平、武功与江湖关系。` : "《射雕英雄传》人物档案。",
  );

  if (!character) {
    return <Navigate to="/shediao" replace />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <ShediaoHeader />
      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-16">
        <Link to="/shediao" className="inline-flex items-center gap-2 text-xs tracking-widest text-muted-foreground hover:text-primary"><ArrowLeft size={14} /> 返回射雕人物卷</Link>
        <section className="mt-8 grid gap-10 border-b border-border pb-12 md:grid-cols-[220px_1fr]">
          <div className="flex aspect-square items-center justify-center bg-primary text-primary-foreground shadow-xl shadow-primary/15">
            <span className="font-brush text-8xl">{character.name.slice(0, 1)}</span>
          </div>
          <div>
            <p className="text-xs tracking-[0.4em] text-primary">《射雕英雄传》人物档案</p>
            <h1 className="mt-4 font-brush text-6xl sm:text-7xl">{character.name}</h1>
            {character.alias && <p className="mt-2 text-lg tracking-widest text-muted-foreground">{character.alias}</p>}
            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <div><div className="flex items-center gap-2 text-xs tracking-widest text-muted-foreground"><Landmark size={14} /> 身份阵营</div><p className="mt-2 leading-7">{character.faction}<br />{character.role}</p></div>
              {character.skills && <div><div className="flex items-center gap-2 text-xs tracking-widest text-muted-foreground"><Swords size={14} /> 武功绝学</div><div className="mt-2 flex flex-wrap gap-2">{character.skills.map((skill) => <span key={skill} className="border border-border bg-card px-2 py-1 text-xs">{skill}</span>)}</div></div>}
            </div>
          </div>
        </section>

        <section className="grid gap-12 py-12 md:grid-cols-[1fr_300px]">
          <article>
            <p className="text-xs tracking-[0.4em] text-primary">生平纪略 · 无跨书剧透</p>
            <p className="mt-5 text-justify text-lg leading-9">{character.bio}</p>
            <div className="mt-10 border-t border-border pt-8">
              <CharacterRecordSections character={character} />
            </div>
            <Link to={`/shediao/map?character=${character.id}`} className="mt-8 inline-flex items-center gap-2 border-b border-primary pb-2 text-sm tracking-widest text-primary"><Network size={16} /> 在图谱中定位</Link>
          </article>
          <aside>
            <h2 className="font-brush text-3xl">江湖因缘 · {relations.length}</h2>
            <ul className="mt-5 space-y-2">
              {relations.map((relation) => {
                const otherId = relation.source === character.id ? relation.target : relation.source;
                const otherBase = characterMap.get(otherId);
                if (!otherBase) return null;
                const other = getCharacterForBook(otherBase, "shediao");
                return (
                  <li key={`${relation.source}-${relation.target}-${relation.type}-${relation.label}`}>
                    <Link to={`/shediao/characters/${other.id}`} className="group block border-b border-border py-3">
                      <span className="flex items-center justify-between">
                        <span><strong className="font-medium group-hover:text-primary">{other.name}</strong><small className="ml-2 text-muted-foreground">{relation.direction === "bidirectional" ? "↔" : relation.source === character.id ? "→" : "←"} {relation.label}</small></span>
                        <ArrowRight size={14} style={{ color: RELATION_STYLES[relation.type].color }} />
                      </span>
                      {relation.detail && <span className="mt-1 block text-xs leading-5 text-muted-foreground">{relation.detail}</span>}
                      {relation.evidenceRefs && relation.evidenceRefs.length > 0 && <span className="mt-1 block text-[11px] text-primary/80">据 {relation.evidenceRefs.join("、")}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </aside>
        </section>
      </main>
    </div>
  );
}
