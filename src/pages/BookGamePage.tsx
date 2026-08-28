import { useMemo, useRef, useState } from "react";
import { ArrowLeft, Clock3, Play, RotateCcw, ShieldAlert, Sparkles, Target, X } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  BOOKS,
  BOOK_AUDITS,
  BOOK_ROLLOUT_ORDER,
  getCharactersByBook,
  getRelationsByBook,
  type BookId,
  type GameProgress,
  type QuizPath,
} from "@/data";
import { GameChallenge, type QuestionResult } from "@/components/game/GameChallenge";
import {
  acknowledgeBookSpoilers,
  hasClearedCampaign,
  loadGameProgress,
  recordCampaignResult,
  saveGameProgress,
} from "@/game/progress";
import {
  CAMPAIGN_PASS_SCORE,
  generateQuestionBank,
  getQuestionPairKey,
  getScoreTitle,
  type QuestionMode,
} from "@/game/quizEngine";
import { useDocumentMetadata } from "@/hooks/useDocumentMetadata";

interface CampaignRun {
  questionIndex: number;
  results: QuestionResult[];
}

function isBookId(value: string | undefined): value is BookId {
  return BOOKS.some((book) => book.id === value);
}

function totalScore(results: QuestionResult[]): number {
  return results.reduce((sum, result) => sum + result.score, 0);
}

function getResultLabel(result?: QuestionResult): string {
  if (result?.outcome === "correct") return "答对";
  if (result?.outcome === "timeout") return "超时";
  if (result?.outcome === "incorrect") return "答错";
  return "未记录";
}

function formatAnswerPath(path: QuizPath, characterNames: Map<string, string>): string {
  return path.characterIds
    .map((characterId, index) => {
      const characterName = characterNames.get(characterId) ?? characterId;
      if (index === 0) return characterName;
      return ` —〔${path.steps[index - 1]?.label ?? "关系"}〕→ ${characterName}`;
    })
    .join("");
}

export default function BookGamePage() {
  const { bookId: rawBookId } = useParams();
  if (!isBookId(rawBookId)) return <Navigate to="/game" replace />;
  return <BookGameContent bookId={rawBookId} />;
}

function BookGameContent({ bookId }: { bookId: BookId }) {
  const book = BOOKS.find((item) => item.id === bookId)!;
  const audit = BOOK_AUDITS[bookId];
  const questionMode: QuestionMode = audit.gameAvailability === "ready" ? "verified" : "preview";
  const characters = useMemo(() => getCharactersByBook(bookId), [bookId]);
  const relations = useMemo(() => getRelationsByBook(bookId), [bookId]);
  const availableBank = useMemo(
    () => generateQuestionBank(bookId, characters, relations, questionMode),
    [bookId, characters, questionMode, relations],
  );
  const [bank, setBank] = useState(availableBank);
  const lastPairKeysRef = useRef<string[]>([]);
  const [progress, setProgress] = useState(loadGameProgress);
  const [run, setRun] = useState<CampaignRun | null>(null);
  const [completedResults, setCompletedResults] = useState<QuestionResult[] | null>(null);
  const stageIndex = BOOK_ROLLOUT_ORDER.indexOf(bookId);
  const previousBookId = stageIndex > 0 ? BOOK_ROLLOUT_ORDER[stageIndex - 1] : null;
  const nextBookId = stageIndex < BOOK_ROLLOUT_ORDER.length - 1
    ? BOOK_ROLLOUT_ORDER[stageIndex + 1]
    : null;

  useDocumentMetadata(`${book.title}关系挑战 · 江湖试炼`, `连续回答《${book.title}》十道人物关系题。`);

  const commitProgress = (updater: (current: GameProgress) => GameProgress) => {
    setProgress((current) => {
      const next = updater(current);
      saveGameProgress(next);
      return next;
    });
  };

  const startCampaign = () => {
    if (availableBank.length !== 10) return;
    const nextBank = generateQuestionBank(bookId, characters, relations, questionMode, {
      seed: `${Date.now()}:${Math.random()}`,
      excludePairKeys: lastPairKeysRef.current,
    });
    if (nextBank.length !== 10) return;
    lastPairKeysRef.current = nextBank.map(getQuestionPairKey);
    setBank(nextBank);
    setCompletedResults(null);
    setRun({ questionIndex: 0, results: [] });
  };

  const recordQuestionResult = (result: QuestionResult) => {
    setRun((current) => {
      if (!current || current.results.some((item) => item.questionId === result.questionId)) {
        return current;
      }
      return { ...current, results: [...current.results, result] };
    });
  };

  const advanceCampaign = () => {
    if (!run) return;
    if (run.questionIndex < bank.length - 1) {
      setRun({ ...run, questionIndex: run.questionIndex + 1 });
      return;
    }
    const finalResults = run.results;
    const score = totalScore(finalResults);
    commitProgress((current) => recordCampaignResult(current, bookId, score));
    setCompletedResults(finalResults);
    setRun(null);
  };

  const progressionUnlocked = previousBookId === null
    || hasClearedCampaign(progress.books[previousBookId]);

  if (!progressionUnlocked || audit.gameAvailability === "locked") {
    const previousBook = previousBookId
      ? BOOKS.find((item) => item.id === previousBookId)
      : null;
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f2ede2] px-5">
        <div className="max-w-lg rounded-sm border border-border bg-[#fbf5e9] p-8 text-center shadow-xl">
          <ShieldAlert className="mx-auto text-muted-foreground" size={34} />
          <p className="mt-5 text-xs tracking-[0.3em] text-primary">
            {!progressionUnlocked ? "前置关卡尚未通过" : "本关内容建设中"}
          </p>
          <h1 className="mt-2 font-brush text-4xl">{book.title}</h1>
          <p className="mt-4 text-sm leading-7 text-foreground/65">
            {!progressionUnlocked
              ? `先在《${previousBook?.title ?? "上一部作品"}》达到 ${CAMPAIGN_PASS_SCORE} 分，才能解锁本关。`
              : audit.note}
          </p>
          <Link to="/game" className="mt-7 inline-flex items-center gap-2 rounded-sm bg-primary px-6 py-3 text-sm text-primary-foreground">
            <ArrowLeft size={16} /> 返回选书
          </Link>
        </div>
      </main>
    );
  }

  const spoilerAccepted = progress.spoilerAcknowledgements.includes(bookId);
  const bookProgress = progress.books[bookId];

  if (!spoilerAccepted) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f2ede2] px-5">
        <section className="max-w-xl rounded-sm border border-primary/30 bg-[#fbf5e9] p-7 shadow-2xl sm:p-10" role="dialog" aria-modal="true" aria-labelledby="spoiler-title">
          <ShieldAlert className="text-primary" size={34} />
          <p className="mt-5 text-xs tracking-[0.32em] text-primary">全书剧透确认</p>
          <h1 id="spoiler-title" className="mt-2 font-brush text-4xl">展开《{book.title}》试炼？</h1>
          <p className="mt-4 text-sm leading-7 text-foreground/70">
            题目会直接揭示亲缘、师承、爱侣、背叛、死亡冲突等全书关系。确认后，本设备将记住你的选择。
          </p>
          {questionMode === "preview" && (
            <p className="mt-4 border-l-4 border-[#96702e] bg-[#fff4d7] px-4 py-3 text-xs leading-6 text-[#6e5626]">
              当前为种子数据试玩，主要用于验收玩法；正式题库必须等40回人工审计完成后开放。
            </p>
          )}
          <div className="mt-7 flex flex-wrap justify-end gap-3">
            <Link to="/game" className="rounded-sm border border-border px-5 py-2.5 text-sm">暂不进入</Link>
            <button
              type="button"
              onClick={() => commitProgress((current) => acknowledgeBookSpoilers(current, bookId))}
              className="rounded-sm bg-primary px-5 py-2.5 text-sm text-primary-foreground"
            >
              确认剧透，开始挑战
            </button>
          </div>
        </section>
      </main>
    );
  }

  const currentQuestion = run ? bank[run.questionIndex] : null;
  if (run && currentQuestion) {
    return (
      <main className="min-h-screen bg-[#f2ede2]">
        <GameChallenge
          question={currentQuestion}
          characters={characters}
          questionNumber={run.questionIndex + 1}
          totalQuestions={bank.length}
          onResult={recordQuestionResult}
          onExit={() => setRun(null)}
          onNext={advanceCampaign}
        />
      </main>
    );
  }

  if (completedResults) {
    const score = totalScore(completedResults);
    const correctCount = completedResults.filter((result) => result.outcome === "correct").length;
    const wrongCount = completedResults.length - correctCount;
    const correctResults = completedResults.filter((result) => result.outcome === "correct");
    const averageSeconds = correctResults.length > 0
      ? correctResults.reduce(
          (sum, result) => sum + (result.durationSeconds * 1000 - result.remainingMs),
          0,
        ) / correctResults.length / 1000
      : 0;
    const cleared = score >= CAMPAIGN_PASS_SCORE;
    const nextBook = nextBookId ? BOOKS.find((item) => item.id === nextBookId) : null;
    const nextAudit = nextBookId ? BOOK_AUDITS[nextBookId] : null;
    const resultByQuestionId = new Map<string, QuestionResult>(
      completedResults.map((result) => [result.questionId, result]),
    );
    const characterNames = new Map<string, string>(
      characters.map((character) => [character.id, character.name]),
    );

    return (
      <main className="flex min-h-screen items-center justify-center bg-[#e9e4da] px-5 py-12 text-foreground">
        <section className="w-full max-w-3xl rounded-sm border border-[#96702e]/35 bg-[#fbf5e9] p-7 text-center shadow-2xl sm:p-10">
          <p className="text-xs tracking-[0.4em] text-primary">第 {stageIndex + 1} 关 · 十题试炼完成</p>
          <h1 className="mt-3 font-brush text-5xl sm:text-6xl">{getScoreTitle(score)}</h1>
          <p className="mt-5 font-mono text-6xl font-bold text-[#76591f]">{score}</p>
          <p className="mt-1 text-sm tracking-widest text-muted-foreground">最终积分 / 1000</p>
          <div className={`mx-auto mt-4 w-fit rounded-full px-4 py-2 text-sm font-semibold ${cleared ? "bg-[#e4f0df] text-[#486044]" : "bg-primary/10 text-primary"}`}>
            {cleared ? `通关成功 · 已达到 ${CAMPAIGN_PASS_SCORE} 分` : `尚未通关 · 需要 ${CAMPAIGN_PASS_SCORE} 分`}
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3">
            <div className="rounded-sm border border-border bg-white/40 p-4">
              <Target className="mx-auto text-primary" size={20} />
              <p className="mt-2 font-brush text-2xl">{correctCount}/10</p>
              <p className="text-[10px] text-muted-foreground">限时答对</p>
            </div>
            <div className="rounded-sm border border-border bg-white/40 p-4">
              <X className="mx-auto text-primary" size={20} />
              <p className="mt-2 font-brush text-2xl">{wrongCount}/10</p>
              <p className="text-[10px] text-muted-foreground">答错或超时</p>
            </div>
            <div className="rounded-sm border border-border bg-white/40 p-4">
              <Clock3 className="mx-auto text-primary" size={20} />
              <p className="mt-2 font-brush text-2xl">{averageSeconds.toFixed(1)}s</p>
              <p className="text-[10px] text-muted-foreground">平均用时</p>
            </div>
          </div>

          <p className="mx-auto mt-7 max-w-xl text-xs leading-6 text-foreground/60">
            每题只有一次提交机会。答对基础分 60，按剩余时间最多奖励 40；答错或超时为 0 分。
          </p>

          <details className="mx-auto mt-6 max-w-2xl rounded-sm border border-border bg-white/35 text-left">
            <summary className="cursor-pointer select-none px-5 py-4 text-center text-sm font-semibold tracking-widest text-primary hover:bg-primary/5">
              查看本轮全部答案
            </summary>
            <ol className="border-t border-border px-4 py-2 sm:px-6">
              {bank.map((question, questionIndex) => {
                const resultLabel = getResultLabel(resultByQuestionId.get(question.id));
                const startName = characterNames.get(question.startCharacterId) ?? question.startCharacterId;
                const endName = characterNames.get(question.endCharacterId) ?? question.endCharacterId;
                return (
                  <li key={question.id} className="border-b border-border/70 py-5 last:border-b-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold">
                        第 {questionIndex + 1} 题 · {startName} → {endName}
                      </h2>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] ${resultLabel === "答对" ? "bg-[#e4f0df] text-[#486044]" : "bg-primary/10 text-primary"}`}>
                        {resultLabel}
                      </span>
                    </div>
                    <ul className="mt-3 space-y-2">
                      {question.acceptedPaths.map((path, pathIndex) => (
                        <li
                          key={`${path.characterIds.join("-")}-${path.steps.map((step) => step.label).join("-")}`}
                          className="break-words rounded-sm bg-[#f7f0e4] px-3 py-2.5 text-sm leading-6 text-foreground/75"
                        >
                          {question.acceptedPaths.length > 1 && (
                            <span className="mr-2 text-xs text-muted-foreground">解法 {pathIndex + 1}</span>
                          )}
                          {formatAnswerPath(path, characterNames)}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>
          </details>

          {cleared && nextBook && (
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-foreground/70">
              下一关《{nextBook.title}》已满足进度条件{nextAudit?.gameAvailability === "locked" ? "，内容仍在建设中。" : "，现在可以进入。"}
            </p>
          )}
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setCompletedResults(null)} className="rounded-sm border border-border px-5 py-3 text-sm">
              返回挑战页
            </button>
            <button type="button" onClick={startCampaign} className="inline-flex items-center gap-2 rounded-sm bg-primary px-6 py-3 text-sm text-primary-foreground">
              <RotateCcw size={16} /> 再挑战一轮
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f2ede2] text-foreground">
      <header className="border-b border-border/70 bg-[#f8f1e5] px-5 py-4 sm:px-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link to="/game" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft size={17} /> 返回选书
          </Link>
          <div className="text-right">
            <p className="font-brush text-2xl">{book.title}</p>
            <p className="text-[10px] tracking-[0.25em] text-muted-foreground">十道人物因缘挑战</p>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="rounded-sm border border-foreground/15 bg-[#fbf5e9] p-6 sm:p-8">
            <p className="text-xs tracking-[0.3em] text-primary">{questionMode === "preview" ? "种子试玩卷" : "正式核验卷"}</p>
            <h1 className="mt-2 font-brush text-5xl">十问江湖</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-foreground/65">
              第一重 5 道直接关系，每题 20 秒；第二重 5 道间隔关系，每题 30 秒。每题只能提交一次，答对或答错后自动进入下一题，最终达到 {CAMPAIGN_PASS_SCORE} 分即可通关。
            </p>
            {questionMode === "preview" && (
              <div className="mt-6 border-l-4 border-primary bg-primary/5 px-4 py-3 text-xs leading-6 text-foreground/70">
                每轮会从旧种子关系题池随机抽取十题，只用于试玩交互；人物与章节依据会随正式审计更新。
              </div>
            )}
          </div>

          <aside className="rounded-sm border border-border bg-foreground/[0.035] p-5">
            <p className="text-xs tracking-widest text-muted-foreground">个人纪录</p>
            <p className="mt-2 font-brush text-3xl">{bookProgress?.bestCampaignScore ?? 0} / 1000</p>
            <p className="mt-2 text-xs text-foreground/60">已完成 {bookProgress?.campaignCompletions ?? 0} 轮挑战</p>
            <div className="mt-5 border-t border-border/70 pt-4">
              <p className="text-[10px] tracking-widest text-muted-foreground">原著审计</p>
              <p className="mt-1 text-sm">{audit.unitsAudited}/{audit.unitsTotal ?? "?"} 回完成</p>
            </div>
          </aside>
        </div>

        {availableBank.length < 10 ? (
          <div className="mt-8 rounded-sm border border-primary/30 bg-primary/5 p-6 text-center">
            <ShieldAlert className="mx-auto text-primary" />
            <h2 className="mt-3 font-brush text-3xl">题池尚不足十题</h2>
            <p className="mt-2 text-sm text-foreground/65">当前生成 {availableBank.length} 道有效题，需要直接关系和间隔关系各至少 5 道。</p>
          </div>
        ) : (
          <div className="mt-9 grid gap-4 md:grid-cols-2">
            <section className="rounded-sm border border-foreground/15 bg-[#fbf5e9] p-6">
              <p className="text-xs tracking-[0.3em] text-primary">第一重 · 第 1–5 题</p>
              <h2 className="mt-2 font-brush text-3xl">直辨因缘</h2>
              <p className="mt-3 text-sm leading-6 text-foreground/60">判断两个人物之间的直接关系，每题 20 秒。</p>
            </section>
            <section className="rounded-sm border border-foreground/15 bg-[#fbf5e9] p-6">
              <p className="text-xs tracking-[0.3em] text-primary">第二重 · 第 6–10 题</p>
              <h2 className="mt-2 font-brush text-3xl">寻人接缘</h2>
              <p className="mt-3 text-sm leading-6 text-foreground/60">补入一位中间人物和两段关系，每题 30 秒。</p>
            </section>
          </div>
        )}

        <div className="mt-8 flex justify-center">
          <button
            type="button"
            disabled={availableBank.length !== 10}
            onClick={startCampaign}
            className="inline-flex items-center gap-2 rounded-sm bg-primary px-8 py-3.5 text-sm tracking-widest text-primary-foreground shadow-lg disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play size={17} /> 开始十题挑战
          </button>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><Clock3 size={14} /> 20 / 30 秒</span>
          <span className="flex items-center gap-1.5"><Sparkles size={14} /> 速度 × 正确积分</span>
          <span className="flex items-center gap-1.5"><ShieldAlert size={14} /> 全书剧透</span>
        </div>
      </section>
    </main>
  );
}
