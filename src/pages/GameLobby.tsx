import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Flag,
  LockKeyhole,
  Mountain,
  Play,
  ScrollText,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { BOOKS, BOOK_AUDITS, BOOK_ROLLOUT_ORDER } from "@/data";
import { hasClearedCampaign, loadGameProgress } from "@/game/progress";
import { CAMPAIGN_PASS_SCORE } from "@/game/quizEngine";
import { useDocumentMetadata } from "@/hooks/useDocumentMetadata";

const orderedBooks = BOOK_ROLLOUT_ORDER.map((bookId) =>
  BOOKS.find((book) => book.id === bookId)!,
);

export default function GameLobby() {
  useDocumentMetadata("十四重江湖 · 金庸人物关系闯关", "从《射雕英雄传》开始，逐部挑战金庸人物关系题。");
  const [progress] = useState(loadGameProgress);

  const stages = useMemo(
    () => orderedBooks.map((book, index) => {
      const audit = BOOK_AUDITS[book.id];
      const bookProgress = progress.books[book.id];
      const previousBook = index > 0 ? orderedBooks[index - 1] : null;
      const progressionUnlocked = previousBook === null
        || hasClearedCampaign(progress.books[previousBook.id]);
      const contentAvailable = audit.gameAvailability !== "locked";
      const cleared = hasClearedCampaign(bookProgress);

      return {
        audit,
        bestScore: bookProgress?.bestCampaignScore ?? 0,
        book,
        cleared,
        contentAvailable,
        index,
        attempts: bookProgress?.campaignCompletions ?? 0,
        playable: progressionUnlocked && contentAvailable,
        previousBook,
        progressionUnlocked,
      };
    }),
    [progress],
  );

  const clearedCount = stages.filter((stage) => stage.cleared).length;
  const nextStage = stages.find((stage) => !stage.cleared) ?? stages.at(-1)!;
  const primaryStage = stages.find((stage) => stage.playable && !stage.cleared)
    ?? [...stages].reverse().find((stage) => stage.playable)
    ?? stages[0];
  const clearedReadyBooks = stages.filter((stage) =>
    stage.audit.gameAvailability === "ready" && stage.cleared,
  );
  const huashanUnlocked = clearedReadyBooks.length >= 2;

  return (
    <main className="min-h-screen overflow-hidden bg-[#f2ede2] text-foreground">
      <header className="border-b border-border/70 bg-[#f7f1e6]/95 px-5 py-4 backdrop-blur sm:px-10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary">
            <ArrowLeft size={17} /> 返回江湖谱
          </Link>
          <div className="text-right">
            <p className="font-brush text-2xl">十四重江湖</p>
            <p className="text-[10px] tracking-[0.32em] text-muted-foreground">从射雕启程 · 逐卷通关</p>
          </div>
        </div>
      </header>

      <section className="relative border-b border-border/70 px-5 py-12 sm:px-10 lg:py-16">
        <div className="absolute inset-0 opacity-60 [background:radial-gradient(circle_at_12%_22%,#e5d4b2_0,transparent_25%),radial-gradient(circle_at_86%_18%,#d7e2d7_0,transparent_24%),linear-gradient(115deg,transparent_0%,#eee6d5_48%,transparent_75%)]" />
        <div className="game-lobby-hero-grid relative mx-auto grid max-w-7xl gap-10">
          <div>
            <div className="flex items-center gap-3 text-xs tracking-[0.35em] text-primary">
              <span className="h-px w-10 bg-primary/50" /> 一书一关 · 十问江湖
            </div>
            <h1 className="mt-5 max-w-3xl font-brush text-5xl leading-[1.12] sm:text-7xl lg:text-[5.4rem]">
              从射雕启程，<br />走遍十四重江湖
            </h1>
            <p className="mt-6 max-w-2xl text-sm leading-7 text-foreground/65 sm:text-base">
              每部小说是一道大关。十题结束后统一结算，达到 {CAMPAIGN_PASS_SCORE} 分才能继续向下一部作品进发。
            </p>
            <div className="mt-7 flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span className="rounded-full border border-foreground/15 bg-white/45 px-4 py-2">直接关系 20 秒</span>
              <span className="rounded-full border border-foreground/15 bg-white/45 px-4 py-2">间隔关系 30 秒</span>
              <span className="rounded-full border border-primary/25 bg-primary/5 px-4 py-2 text-primary">{CAMPAIGN_PASS_SCORE} 分通关</span>
            </div>
          </div>

          <aside className="relative overflow-hidden rounded-sm border border-[#96702e]/35 bg-[#fbf5e9]/90 p-7 shadow-[0_24px_70px_-36px_rgba(53,45,35,0.55)]">
            <div className="absolute -right-4 -top-7 font-brush text-[8rem] leading-none text-primary/[0.055]">关</div>
            <div className="relative">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <p className="text-[10px] tracking-[0.32em] text-primary">你的江湖进度</p>
                  <p className="mt-2 font-brush text-4xl">已过 {clearedCount} / 14 关</p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#96702e]/35 bg-[#f4ead7] font-brush text-xl text-[#76591f]">
                  {clearedCount}
                </div>
              </div>

              <div className="mt-6 h-2 overflow-hidden rounded-full bg-foreground/10">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
                  style={{ width: `${(clearedCount / stages.length) * 100}%` }}
                />
              </div>

              <div className="mt-6 border-y border-border/80 py-5">
                <p className="text-[10px] tracking-[0.28em] text-muted-foreground">
                  {primaryStage.cleared ? "重返当前可玩关" : "当前挑战"}
                </p>
                <div className="mt-2 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-sm text-primary">第 {String(primaryStage.index + 1).padStart(2, "0")} 关</p>
                    <h2 className="font-brush text-4xl">{primaryStage.book.title}</h2>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xl font-bold text-[#76591f]">{primaryStage.bestScore}</p>
                    <p className="text-[10px] text-muted-foreground">历史最高 / 1000</p>
                  </div>
                </div>
              </div>

              <Link
                to={`/game/${primaryStage.book.id}`}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-sm bg-primary px-6 py-3.5 text-sm tracking-[0.18em] text-primary-foreground shadow-lg shadow-primary/15 transition-transform hover:-translate-y-0.5"
              >
                <Play size={16} /> {primaryStage.cleared ? "再闯此关" : "开始挑战"}
              </Link>

              {!nextStage.cleared && nextStage.book.id !== primaryStage.book.id && (
                <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">
                  下一关《{nextStage.book.title}》{nextStage.contentAvailable ? "等待你来挑战" : "正在完成原著核验"}
                </p>
              )}
            </div>
          </aside>
        </div>
      </section>

      <section className="relative px-5 py-14 sm:px-10 lg:py-20">
        <div className="absolute inset-0 opacity-30 [background:radial-gradient(ellipse_at_50%_15%,#d9e3d7_0,transparent_30%),radial-gradient(ellipse_at_50%_80%,#e5d7bd_0,transparent_28%)]" />
        <div className="relative mx-auto max-w-6xl">
          <div className="mb-12 text-center">
            <p className="text-xs tracking-[0.38em] text-primary">十四道大关 · 一路向前</p>
            <h2 className="mt-3 font-brush text-5xl sm:text-6xl">江湖行路图</h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
              红印为当前可玩的关卡，绿印代表已经通关。灰色关卡需要先满足前置分数或等待内容核验完成。
            </p>
          </div>

          <div className="relative">
            {stages.map((stage) => {
              const status = stage.cleared
                ? { label: "已通关", badge: "bg-[#e4f0df] text-[#486044]", marker: "border-[#64755f] bg-[#64755f] text-white" }
                : !stage.progressionUnlocked
                  ? { label: "未解锁", badge: "bg-foreground/5 text-muted-foreground", marker: "border-foreground/15 bg-[#e7e1d7] text-muted-foreground" }
                  : !stage.contentAvailable
                    ? { label: "建设中", badge: "bg-[#eee7da] text-[#756b5e]", marker: "border-[#a89c8b]/45 bg-[#f2eadf] text-[#756b5e]" }
                    : { label: "可挑战", badge: "bg-primary/10 text-primary", marker: "border-primary bg-primary text-primary-foreground" };
              const description = stage.cleared
                ? `历史最高 ${stage.bestScore}/1000，共完成 ${stage.attempts} 轮。`
                : !stage.progressionUnlocked
                  ? `需先在《${stage.previousBook?.title}》达到 ${CAMPAIGN_PASS_SCORE} 分。`
                  : !stage.contentAvailable
                    ? `原著核验 ${stage.audit.unitsAudited}/${stage.audit.unitsTotal ?? "?"}，完成后开放挑战。`
                    : "十道人物关系题，最终统一计算积分。";

              const card = (
                <article className={`group relative rounded-sm border p-5 transition-all lg:p-6 ${
                  stage.playable
                    ? "border-foreground/15 bg-[#fbf5e9] shadow-[0_16px_40px_-32px_rgba(38,31,24,0.7)] hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-[0_22px_52px_-30px_rgba(38,31,24,0.65)]"
                    : "border-foreground/10 bg-[#eee9df]/75"
                }`}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[10px] tracking-[0.3em] text-primary/80">第 {String(stage.index + 1).padStart(2, "0")} 关</p>
                      <h3 className={`mt-1 font-brush text-3xl lg:text-4xl ${stage.playable ? "text-foreground" : "text-foreground/55"}`}>
                        {stage.book.title}
                      </h3>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-semibold tracking-wider ${status.badge}`}>
                      {status.label}
                    </span>
                  </div>
                  <p className="mt-3 min-h-10 text-xs leading-5 text-foreground/55">{description}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4 text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      {stage.playable ? <ScrollText size={15} /> : <LockKeyhole size={15} />}
                      {stage.playable ? `${stage.attempts} 轮挑战` : `${stage.audit.unitsAudited}/${stage.audit.unitsTotal ?? "?"} 审计`}
                    </span>
                    <span className={`flex items-center gap-1 ${stage.cleared ? "text-[#567051]" : "text-[#96702e]"}`}>
                      {stage.cleared ? <Check size={14} /> : <Sparkles size={14} />}
                      {stage.bestScore}/1000
                    </span>
                  </div>
                  {stage.playable && (
                    <div className="mt-4 flex items-center justify-end gap-1 text-xs font-semibold text-primary opacity-80 transition-opacity group-hover:opacity-100">
                      {stage.cleared ? "再次挑战" : "进入关卡"} <ArrowRight size={14} />
                    </div>
                  )}
                </article>
              );

              return (
                <div key={stage.book.id} className="relative mb-5 grid items-center lg:mb-0 lg:min-h-[190px] lg:grid-cols-[minmax(0,1fr)_112px_minmax(0,1fr)]">
                  <div className={`lg:row-start-1 ${stage.index % 2 === 0 ? "lg:col-start-1" : "lg:col-start-3"}`}>
                    {stage.playable ? (
                      <Link to={`/game/${stage.book.id}`} aria-label={`进入第${stage.index + 1}关${stage.book.title}`}>
                        {card}
                      </Link>
                    ) : (
                      <div aria-label={`第${stage.index + 1}关${stage.book.title}${status.label}`}>{card}</div>
                    )}
                  </div>

                  <div className="relative hidden h-full items-center justify-center lg:col-start-2 lg:row-start-1 lg:flex" aria-hidden="true">
                    {stage.index > 0 && <div className="absolute left-1/2 top-0 h-1/2 -translate-x-1/2 border-l border-dashed border-[#a89d8b]" />}
                    {stage.index < stages.length - 1 && <div className="absolute bottom-0 left-1/2 h-1/2 -translate-x-1/2 border-l border-dashed border-[#a89d8b]" />}
                    <div className={`absolute top-1/2 w-1/2 border-t border-dashed border-[#a89d8b] ${stage.index % 2 === 0 ? "left-0" : "right-0"}`} />
                    <div className={`relative z-10 flex h-14 w-14 items-center justify-center rounded-full border-2 font-brush text-xl shadow-sm ${status.marker}`}>
                      {stage.cleared ? <Check size={20} /> : stage.index + 1}
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="relative mt-12 flex justify-center lg:mt-4">
              <div className="hidden h-14 border-l border-dashed border-[#a89d8b] lg:block" />
              <Flag className="absolute bottom-0 text-primary" size={24} />
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border/70 bg-[#e9e3d8] px-5 py-14 sm:px-10">
        <div className={`relative mx-auto max-w-6xl overflow-hidden rounded-sm border p-7 sm:p-10 ${huashanUnlocked ? "border-primary/50 bg-[#f9ecd9]" : "border-foreground/15 bg-[#eee9df]"}`}>
          <div className="absolute right-4 top-0 font-brush text-[9rem] leading-none text-foreground/[0.04]">华山</div>
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-foreground/20 bg-white/35">
                <Mountain size={28} />
              </div>
              <div>
                <p className="text-xs tracking-[0.34em] text-primary">终局 · 跨书试炼</p>
                <h2 className="mt-1 font-brush text-5xl">华山论剑</h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-foreground/65">
                  至少通关两部正式题库后开放，只从已经通关的作品中抽取跨书人物链。
                </p>
              </div>
            </div>
            {huashanUnlocked ? (
              <Link to="/game/huashan" className="rounded-sm bg-primary px-7 py-3.5 text-center text-sm tracking-widest text-primary-foreground">
                登临华山
              </Link>
            ) : (
              <span className="flex items-center justify-center gap-2 rounded-sm border border-foreground/15 px-7 py-3.5 text-sm text-muted-foreground">
                <LockKeyhole size={16} /> 尚未解锁
              </span>
            )}
          </div>
        </div>
      </section>

      <footer className="border-t border-border/70 px-5 py-7 text-center text-xs text-muted-foreground">
        <p className="inline-flex items-center gap-2"><CheckCircle2 size={14} /> 原著全文只在本地审计，不进入网站与 Git 仓库。</p>
      </footer>
    </main>
  );
}
