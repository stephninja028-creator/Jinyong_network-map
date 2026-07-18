import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ShediaoHeader } from "@/components/ShediaoHeader";
import { characterMap, getCharacterForBook } from "@/data";
import { shediaoTopicMap } from "@/data/shediaoTopics";
import { useDocumentMetadata } from "@/hooks/useDocumentMetadata";

export function ShediaoTopicPage() {
  const { slug } = useParams();
  const topic = slug ? shediaoTopicMap.get(slug) : undefined;
  useDocumentMetadata(
    topic ? `${topic.name} · 射雕英雄传专题` : "射雕英雄传专题",
    topic?.summary ?? "《射雕英雄传》人物与门派专题。",
  );

  if (!topic) return <Navigate to="/shediao" replace />;

  const characters = topic.characterIds.flatMap((id) => {
    const character = characterMap.get(id);
    return character ? [getCharacterForBook(character, "shediao")] : [];
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <ShediaoHeader />
      <main>
        <section className="border-b border-border/60 px-5 py-14 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-5xl">
            <Link to="/shediao" className="inline-flex items-center gap-2 text-xs tracking-widest text-muted-foreground hover:text-primary"><ArrowLeft size={14} /> 返回卷首</Link>
            <p className="mt-12 text-xs tracking-[0.45em] text-primary">{topic.eyebrow}</p>
            <h1 className="mt-4 font-brush text-7xl sm:text-8xl">{topic.name}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">{topic.summary}</p>
          </div>
        </section>
        <section className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
          <ol className="space-y-4">
            {characters.map((character, index) => (
              <li key={character.id}>
                <Link to={`/shediao/characters/${character.id}`} className="group grid gap-4 border border-border bg-card/55 p-5 transition hover:border-primary/50 hover:shadow-lg sm:grid-cols-[72px_180px_1fr_24px] sm:items-center">
                  <span className="font-brush text-5xl text-primary/25">{String(index + 1).padStart(2, "0")}</span>
                  <span><strong className="block font-brush text-3xl group-hover:text-primary">{character.name}</strong><small className="text-muted-foreground">{character.alias ?? character.role}</small></span>
                  <span className="line-clamp-2 text-sm leading-6 text-muted-foreground">{character.bio}</span>
                  <ArrowRight className="text-border group-hover:text-primary" size={18} />
                </Link>
              </li>
            ))}
          </ol>
          <div className="mt-12 text-center"><Link to="/shediao/map" className="inline-flex items-center gap-2 rounded-sm bg-primary px-6 py-3 text-sm tracking-widest text-primary-foreground">在完整图谱中查看 <ArrowRight size={16} /></Link></div>
        </section>
      </main>
    </div>
  );
}
