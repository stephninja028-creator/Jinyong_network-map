import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock3, Undo2, X } from "lucide-react";
import type { Character, QuizQuestion } from "@/data";
import { calculateQuestionScore, isQuizAnswerCorrect } from "@/game/quizEngine";

type QuestionStatus = "playing" | "correct" | "wrong";

export interface QuestionResult {
  questionId: string;
  outcome: "correct" | "incorrect" | "timeout";
  score: number;
  remainingMs: number;
  durationSeconds: number;
}

interface GameChallengeProps {
  question: QuizQuestion;
  characters: Character[];
  questionNumber: number;
  totalQuestions: number;
  onResult: (result: QuestionResult) => void;
  onExit: () => void;
  onNext: () => void;
}

function CharacterSeal({ character }: { character?: Character }) {
  return (
    <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-sm border border-foreground/20 bg-[#f8f2e7] px-2 text-center shadow-sm sm:h-24 sm:w-24">
      <span className="font-brush text-xl leading-tight text-foreground sm:text-2xl">
        {character?.name ?? "待选"}
      </span>
      {character && <span className="mt-1 line-clamp-1 text-[10px] text-muted-foreground">{character.faction}</span>}
    </div>
  );
}

export function GameChallenge({
  question,
  characters,
  questionNumber,
  totalQuestions,
  onResult,
  onExit,
  onNext,
}: GameChallengeProps) {
  const characterById = useMemo(
    () => new Map(characters.map((character) => [character.id, character])),
    [characters],
  );
  const [selectedCharacters, setSelectedCharacters] = useState<string[]>([]);
  const [selectedRelationCards, setSelectedRelationCards] = useState<number[]>([]);
  const [status, setStatus] = useState<QuestionStatus>("playing");
  const [remainingMs, setRemainingMs] = useState(question.durationSeconds * 1000);
  const deadlineRef = useRef(0);
  const resultReportedRef = useRef(false);
  const onResultRef = useRef(onResult);
  const onNextRef = useRef(onNext);

  useEffect(() => {
    onResultRef.current = onResult;
    onNextRef.current = onNext;
  }, [onNext, onResult]);

  useEffect(() => {
    setSelectedCharacters([]);
    setSelectedRelationCards([]);
    setStatus("playing");
    setRemainingMs(question.durationSeconds * 1000);
    resultReportedRef.current = false;
  }, [question.durationSeconds, question.id]);

  useEffect(() => {
    if (status !== "playing") return;
    deadlineRef.current = Date.now() + question.durationSeconds * 1000;
    const timer = window.setInterval(() => {
      const next = Math.max(0, deadlineRef.current - Date.now());
      setRemainingMs(next);
      if (next > 0 || resultReportedRef.current) return;
      resultReportedRef.current = true;
      window.clearInterval(timer);
      setStatus("wrong");
      onResultRef.current({
        questionId: question.id,
        outcome: "timeout",
        score: 0,
        remainingMs: 0,
        durationSeconds: question.durationSeconds,
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [question.durationSeconds, question.id, status]);

  useEffect(() => {
    if (status === "playing") return;
    const nextTimer = window.setTimeout(() => onNextRef.current(), 700);
    return () => window.clearTimeout(nextTimer);
  }, [status]);

  const neededCharacters = question.pathLength - 1;
  const selectedRelations = selectedRelationCards.map((index) => question.relationOptions[index]);
  const readyToSubmit =
    selectedCharacters.length === neededCharacters &&
    selectedRelations.length === question.pathLength &&
    status === "playing";

  const chooseCharacter = (id: string) => {
    if (status !== "playing") return;
    setSelectedCharacters((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= neededCharacters) return current;
      return [...current, id];
    });
  };

  const chooseRelationCard = (cardIndex: number) => {
    if (status !== "playing") return;
    setSelectedRelationCards((current) => {
      if (current.includes(cardIndex)) return current.filter((index) => index !== cardIndex);
      if (current.length >= question.pathLength) return current;
      return [...current, cardIndex];
    });
  };

  const removeRelationAt = (slotIndex: number) => {
    if (status !== "playing") return;
    setSelectedRelationCards((current) => current.filter((_, index) => index !== slotIndex));
  };

  const submit = () => {
    if (!readyToSubmit || resultReportedRef.current) return;
    resultReportedRef.current = true;
    const correct = isQuizAnswerCorrect(question, selectedCharacters, selectedRelations);
    setStatus(correct ? "correct" : "wrong");
    onResultRef.current({
      questionId: question.id,
      outcome: correct ? "correct" : "incorrect",
      score: correct ? calculateQuestionScore(remainingMs, question.durationSeconds) : 0,
      remainingMs,
      durationSeconds: question.durationSeconds,
    });
  };

  const currentSequence = [
    question.startCharacterId,
    ...Array.from({ length: neededCharacters }, (_, index) => selectedCharacters[index]),
    question.endCharacterId,
  ];
  const seconds = Math.ceil(remainingMs / 1000);
  const timerRatio = remainingMs / (question.durationSeconds * 1000);
  const stageLabel = question.pathLength === 1 ? "第一重 · 直接关系" : "第二重 · 间隔关系";

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-5 sm:px-7" aria-label={`第${questionNumber}题`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div>
          <p className="text-xs tracking-[0.22em] text-primary">{stageLabel}</p>
          <h1 className="mt-1 font-brush text-3xl sm:text-4xl">第 {questionNumber} / {totalQuestions} 题</h1>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className={`flex min-w-20 items-center justify-center gap-2 rounded-sm border px-3 py-2 font-mono text-lg font-bold sm:min-w-24 sm:px-4 ${
              timerRatio <= 0.3 ? "border-primary bg-primary/10 text-primary" : "border-foreground/20 bg-white/45"
            }`}
            aria-live="polite"
            aria-label={`剩余${seconds}秒`}
          >
            <Clock3 size={18} aria-hidden="true" />
            {seconds}s
          </div>
          <button type="button" onClick={onExit} className="rounded-sm border border-border px-3 py-2 text-sm hover:border-primary hover:text-primary">
            退出
          </button>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
          <div
            className="h-full bg-primary transition-[width] duration-100 motion-reduce:transition-none"
            style={{ width: `${Math.max(0, timerRatio * 100)}%` }}
          />
        </div>
      </header>

      {question.preview && (
        <div className="border-l-4 border-[#96702e] bg-[#fff7df] px-4 py-3 text-sm text-[#65502b]">
          种子数据试玩：玩法已经可用，但人物完整度与关系证据仍在逐回审计，不能视为正式题库。
        </div>
      )}

      <div className="overflow-x-auto pb-2">
        <div className="mx-auto flex min-w-max items-center justify-center gap-2 sm:gap-3">
          {currentSequence.map((id, index) => (
            <div key={`${index}-${id ?? "empty"}`} className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                disabled={index === 0 || index === currentSequence.length - 1 || !id || status !== "playing"}
                onClick={() => id && chooseCharacter(id)}
                className="disabled:cursor-default"
                aria-label={id ? `${characterById.get(id)?.name ?? id}${index > 0 && index < currentSequence.length - 1 ? "，点击取消" : ""}` : "待选择人物"}
              >
                <CharacterSeal character={id ? characterById.get(id) : undefined} />
              </button>
              {index < currentSequence.length - 1 && (
                <button
                  type="button"
                  disabled={!selectedRelations[index] || status !== "playing"}
                  onClick={() => removeRelationAt(index)}
                  className="flex h-12 w-24 shrink-0 items-center justify-center border-y border-dashed border-foreground/30 px-2 text-center text-xs text-foreground/75 disabled:cursor-default sm:w-28 sm:text-sm"
                  aria-label={selectedRelations[index] ? `${selectedRelations[index]}，点击取消` : "待选择关系"}
                >
                  {selectedRelations[index] ?? "选择关系"}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {neededCharacters > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-widest">人物牌</h2>
            <span className="text-xs text-muted-foreground">再次点击已选人物可取消</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {question.candidateCharacterIds.map((id) => {
              const character = characterById.get(id);
              const selected = selectedCharacters.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  disabled={status !== "playing"}
                  aria-pressed={selected}
                  onClick={() => chooseCharacter(id)}
                  className={`rounded-sm border px-3 py-3 text-left transition-colors disabled:cursor-default ${
                    selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-white/45 hover:border-primary"
                  }`}
                >
                  <span className="block font-brush text-xl">{character?.name ?? id}</span>
                  <span className={`mt-1 block truncate text-[10px] ${selected ? "text-white/75" : "text-muted-foreground"}`}>
                    {character?.faction ?? "江湖"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-widest">关系牌</h2>
          <span className="text-xs text-muted-foreground">再次点击已选关系可取消</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {question.relationOptions.map((label, cardIndex) => {
            const selected = selectedRelationCards.includes(cardIndex);
            return (
              <button
                key={`${label}-${cardIndex}`}
                type="button"
                disabled={status !== "playing"}
                aria-pressed={selected}
                onClick={() => chooseRelationCard(cardIndex)}
                className={`rounded-full border px-4 py-2 text-sm transition-colors disabled:cursor-default ${
                  selected ? "border-primary bg-primary text-primary-foreground" : "border-foreground/20 bg-[#faf4e8] hover:border-primary"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {status === "playing" && (
        <div className="flex justify-end gap-3 border-t border-border/70 pt-4">
          <button
            type="button"
            onClick={() => {
              setSelectedCharacters([]);
              setSelectedRelationCards([]);
            }}
            className="flex items-center gap-2 rounded-sm border border-border px-4 py-3 text-sm hover:border-primary"
          >
            <Undo2 size={16} /> 清空
          </button>
          <button
            type="button"
            disabled={!readyToSubmit}
            onClick={submit}
            className="rounded-sm bg-primary px-7 py-3 text-sm tracking-widest text-primary-foreground shadow-md disabled:cursor-not-allowed disabled:opacity-40"
          >
            落子定缘
          </button>
        </div>
      )}

      {status !== "playing" && (
        <div className={`rounded-sm border p-7 text-center ${status === "correct" ? "border-[#66705d] bg-[#edf4e9] text-[#4d5d48]" : "border-primary/40 bg-primary/5 text-primary"}`} aria-live="assertive">
          <div className={`mx-auto flex h-10 w-10 items-center justify-center rounded-full text-white ${status === "correct" ? "bg-[#66705d]" : "bg-primary"}`}>
            {status === "correct" ? <Check size={22} /> : <X size={22} />}
          </div>
          <h2 className="mt-3 font-brush text-4xl">{status === "correct" ? "答对" : "答错"}</h2>
          <p className="mt-2 text-xs opacity-70">正在进入下一题…</p>
        </div>
      )}
    </section>
  );
}
