import { ArrowRight, Network, ScrollText, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { ShediaoHeader } from "@/components/ShediaoHeader";
import { getPeopleByBook, getVerifiedRelationsByBook } from "@/data";
import { SHEDIAO_TOPICS } from "@/data/shediaoTopics";
import { useDocumentMetadata } from "@/hooks/useDocumentMetadata";

const figures = [
  { id: "guojing", name: "郭靖", phrase: "从草原少年到侠之大者" },
  { id: "huangrong", name: "黄蓉", phrase: "玲珑心窍照见江湖" },
  { id: "yangkang", name: "杨康", phrase: "身份与欲望的另一条路" },
  { id: "munianci", name: "穆念慈", phrase: "深情背后的选择与代价" },
];

export function ShediaoLanding() {
  useDocumentMetadata(
    "射雕英雄传人物图谱 · 江湖谱",
    "探索《射雕英雄传》人物、门派、师承与江湖因缘，进入郭靖、黄蓉和天下五绝的互动关系图。",
  );
  const characterCount = getPeopleByBook("shediao").filter(
    (character) => character.presence === "appeared",
  ).length;
  const relationCount = getVerifiedRelationsByBook("shediao").length;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <ShediaoHeader />
      <main>
        <section className="relative overflow-hidden border-b border-border/60 px-5 py-20 sm:px-8 sm:py-28">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(166,58,46,0.10),transparent_35%),radial-gradient(circle_at_25%_85%,rgba(120,106,67,0.14),transparent_38%)]" />
          <div className="relative mx-auto max-w-6xl">
            <p className="mb-5 text-xs font-semibold tracking-[0.5em] text-primary">南宋宁宗年间 · 江湖初卷</p>
            <h1 className="max-w-4xl font-brush text-6xl leading-[1.05] sm:text-8xl">射雕英雄传<br /><span className="text-foreground/55">每个人，都在选择成为谁</span></h1>
            <p className="mt-7 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">从蒙古草原到华山绝顶，沿着人物、关系与门派重新进入郭靖和黄蓉的江湖。只呈现《射雕》时期内容，跨书命运默认收起。</p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link to="/shediao/map" className="inline-flex items-center gap-2 rounded-sm bg-primary px-6 py-3 text-sm tracking-widest text-primary-foreground shadow-md shadow-primary/20">展开人物图谱 <ArrowRight size={16} /></Link>
              <Link to="/shediao/topics/five-greats" className="rounded-sm border border-border bg-card/70 px-6 py-3 text-sm tracking-widest hover:border-primary/50">从天下五绝开始</Link>
              <Link to="/game/shediao" className="rounded-sm border border-border bg-card/70 px-6 py-3 text-sm tracking-widest hover:border-primary/50">挑战十问江湖</Link>
            </div>
            <dl className="mt-14 flex gap-10 text-sm text-muted-foreground">
              <div><dt className="text-3xl font-semibold text-foreground">{characterCount}</dt><dd className="mt-1 tracking-widest">位实际出场</dd></div>
              <div><dt className="text-3xl font-semibold text-foreground">{relationCount}</dt><dd className="mt-1 tracking-widest">条核验因缘</dd></div>
              <div><dt className="text-3xl font-semibold text-foreground">3</dt><dd className="mt-1 tracking-widest">个首发专题</dd></div>
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="mb-10 flex items-end justify-between gap-5">
            <div><p className="text-xs tracking-[0.4em] text-primary">江湖群像</p><h2 className="mt-3 font-brush text-4xl sm:text-5xl">先认识四条命运主线</h2></div>
            <Users className="hidden text-border sm:block" size={40} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {figures.map((figure, index) => (
              <Link key={figure.id} to={`/shediao/characters/${figure.id}`} className="group border border-border bg-card/60 p-5 transition hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg">
                <span className="font-brush text-5xl text-primary/25">0{index + 1}</span>
                <h3 className="mt-6 font-brush text-3xl group-hover:text-primary">{figure.name}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{figure.phrase}</p>
                <ArrowRight className="mt-6 text-border transition group-hover:translate-x-1 group-hover:text-primary" size={18} />
              </Link>
            ))}
          </div>
        </section>

        <section className="border-y border-border/60 bg-secondary/35 px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 flex items-center gap-3"><ScrollText className="text-primary" size={20} /><p className="text-xs tracking-[0.4em] text-primary">专题入卷</p></div>
            <div className="grid gap-5 md:grid-cols-3">
              {SHEDIAO_TOPICS.map((topic) => (
                <Link key={topic.slug} to={`/shediao/topics/${topic.slug}`} className="group bg-card p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
                  <p className="text-xs tracking-[0.3em] text-muted-foreground">{topic.eyebrow}</p>
                  <h3 className="mt-4 font-brush text-4xl group-hover:text-primary">{topic.name}</h3>
                  <p className="mt-4 min-h-24 text-sm leading-7 text-muted-foreground">{topic.summary}</p>
                  <span className="mt-5 inline-flex items-center gap-2 text-xs tracking-widest text-primary">查看人物脉络 <ArrowRight size={14} /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-5 py-16 sm:flex-row sm:items-center sm:px-8 sm:py-20">
          <div><Network className="mb-5 text-primary" /><h2 className="font-brush text-4xl">准备好进入整张江湖了吗？</h2><p className="mt-3 text-sm text-muted-foreground">搜索人物、追踪关系、缩放图卷，找到属于你的阅读路径。</p></div>
          <Link to="/shediao/map" className="inline-flex items-center gap-2 border-b border-primary pb-2 text-sm tracking-widest text-primary">打开完整图谱 <ArrowRight size={16} /></Link>
        </section>
      </main>
    </div>
  );
}
