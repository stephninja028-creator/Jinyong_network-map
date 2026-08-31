import { Link, NavLink } from "react-router-dom";
import { getBookExperience } from "@/data/bookExperiences";
import type { BookId } from "@/data";

export function BookHeader({ bookId }: { bookId: BookId }) {
  const config = getBookExperience(bookId);
  if (!config) return null;
  const firstTopic = config.topics[0];
  const navigation = [
    { to: `/${bookId}`, label: "卷首" },
    { to: `/${bookId}/map`, label: "人物图谱" },
    { to: `/${bookId}/topics/${firstTopic.slug}`, label: firstTopic.name },
    { to: `/game/${bookId}`, label: "十问江湖" },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-[#f5f0e5]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8">
        <Link to={`/${bookId}`} className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-primary font-brush text-xl text-primary-foreground shadow-sm">{config.seal}</span>
          <span><strong className="block font-brush text-xl font-normal leading-none">{config.title}</strong><span className="text-[9px] tracking-[0.28em] text-muted-foreground">人物 · 门派 · 江湖因缘</span></span>
        </Link>
        <nav className="hidden items-center gap-5 text-xs tracking-widest sm:flex" aria-label={`${config.title}导航`}>
          {navigation.map((item) => <NavLink key={item.to} to={item.to} end={item.to === `/${bookId}`} className={({ isActive }) => isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"}>{item.label}</NavLink>)}
          <Link to="/" className="border-l border-border pl-5 text-muted-foreground hover:text-foreground">金庸宇宙</Link>
        </nav>
        <div className="flex items-center gap-2 sm:hidden"><Link to={`/${bookId}/map`} className="border border-primary/35 px-2.5 py-2 text-[11px] tracking-widest text-primary">图谱</Link><Link to={`/game/${bookId}`} className="rounded-sm bg-primary px-2.5 py-2 text-[11px] tracking-widest text-primary-foreground">闯关</Link></div>
      </div>
    </header>
  );
}
