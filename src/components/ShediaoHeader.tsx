import { Link, NavLink } from "react-router-dom";

const navigation = [
  { to: "/shediao", label: "卷首" },
  { to: "/shediao/map", label: "人物图谱" },
  { to: "/shediao/topics/five-greats", label: "天下五绝" },
  { to: "/game/shediao", label: "十问江湖" },
];

export function ShediaoHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-[#f5f0e5]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8">
        <Link to="/shediao" className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-primary font-brush text-xl text-primary-foreground shadow-sm">射</span>
          <span>
            <strong className="block font-brush text-xl font-normal leading-none">射雕英雄传</strong>
            <span className="text-[9px] tracking-[0.28em] text-muted-foreground">人物 · 门派 · 江湖因缘</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-5 text-xs tracking-widest sm:flex" aria-label="射雕英雄传导航">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/shediao"}
              className={({ isActive }) => isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"}
            >
              {item.label}
            </NavLink>
          ))}
          <Link to="/" className="border-l border-border pl-5 text-muted-foreground hover:text-foreground">金庸宇宙</Link>
        </nav>
        <div className="flex items-center gap-2 sm:hidden">
          <Link to="/shediao/map" className="border border-primary/35 px-2.5 py-2 text-[11px] tracking-widest text-primary">图谱</Link>
          <Link to="/game/shediao" className="rounded-sm bg-primary px-2.5 py-2 text-[11px] tracking-widest text-primary-foreground">闯关</Link>
        </div>
      </div>
    </header>
  );
}
