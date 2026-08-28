import { useState } from "react";
import { ArrowLeft, LockKeyhole, Mountain, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { BOOKS, BOOK_AUDITS } from "@/data";
import { hasClearedCampaign, loadGameProgress } from "@/game/progress";
import { useDocumentMetadata } from "@/hooks/useDocumentMetadata";

export default function HuashanGamePage() {
  useDocumentMetadata("华山论剑 · 跨书人物关系挑战", "通关两部正式题库后开启跨书人物关系链挑战。");
  const [progress] = useState(loadGameProgress);
  const readyBooks = BOOKS.filter((book) => BOOK_AUDITS[book.id].gameAvailability === "ready");
  const completedBooks = BOOKS.filter((book) => {
    if (BOOK_AUDITS[book.id].gameAvailability !== "ready") return false;
    return hasClearedCampaign(progress.books[book.id]);
  });
  const unlocked = completedBooks.length >= 2;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#e8e4da] px-5 py-12">
      <section className="relative w-full max-w-2xl overflow-hidden rounded-sm border border-foreground/15 bg-[#f7f0e5] p-8 text-center shadow-2xl sm:p-12">
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#d9ded6]/70 to-transparent" />
        <div className="relative">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-foreground/20 bg-white/45">
            <Mountain size={36} />
          </div>
          <p className="mt-6 text-xs tracking-[0.4em] text-primary">跨书终局 · 华山之巅</p>
          <h1 className="mt-3 font-brush text-6xl">华山论剑</h1>
          {unlocked ? (
            <>
              <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-foreground/65">
                已通关 {completedBooks.map((book) => `《${book.title}》`).join("、")}。跨书题库将在这些作品的核验关系之间寻找最短人物链。
              </p>
              <div className="mt-7 border-l-4 border-primary bg-primary/5 px-4 py-3 text-left text-sm">
                正式跨书题库需要至少两部作品达到完整审计门槛；当前数据迁移完成后将自动生成。
              </div>
            </>
          ) : (
            <>
              <div className="mx-auto mt-6 flex w-fit items-center gap-2 rounded-full bg-foreground/5 px-4 py-2 text-sm text-muted-foreground">
                <LockKeyhole size={16} /> 尚未解锁
              </div>
              <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-foreground/65">
                需要先通关两部已经完成原著审计的正式题库。目前仅
                {readyBooks.map((book) => `《${book.title}》`).join("、") || "没有作品"}
                达到正式开放门槛，还需等待下一部作品完成核验。
              </p>
              <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldAlert size={14} /> 跨书挑战会包含多部作品的完整剧透
              </p>
            </>
          )}
          <div className="mt-8">
            <Link to="/game" className="inline-flex items-center gap-2 rounded-sm bg-primary px-6 py-3 text-sm text-primary-foreground">
              <ArrowLeft size={16} /> 返回江湖试炼
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
