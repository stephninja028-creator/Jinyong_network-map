import type {
  BookGameProgress,
  BookId,
  GameProgress,
  LevelProgress,
} from "@/data";
import { CAMPAIGN_PASS_SCORE, QUESTION_BANK_VERSION } from "./quizEngine";

export const GAME_PROGRESS_KEY = "jianghu-pu:game-progress:v1";

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createEmptyGameProgress(): GameProgress {
  return {
    schemaVersion: 1,
    questionBankVersion: QUESTION_BANK_VERSION,
    books: {},
    spoilerAcknowledgements: [],
    huashanSpoilerAcknowledged: false,
  };
}

function isLevelProgress(value: unknown): value is LevelProgress {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<LevelProgress>;
  return (
    Number.isInteger(candidate.stars) &&
    Number(candidate.stars) >= 0 &&
    Number(candidate.stars) <= 3 &&
    typeof candidate.bestRemainingMs === "number" &&
    candidate.bestRemainingMs >= 0 &&
    Number.isInteger(candidate.failures) &&
    Number(candidate.failures) >= 0
  );
}

function sanitizeBookProgress(value: unknown): BookGameProgress | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<BookGameProgress>;
  const levels: Record<string, LevelProgress> = {};
  if (candidate.levels && typeof candidate.levels === "object") {
    for (const [id, progress] of Object.entries(candidate.levels)) {
      if (isLevelProgress(progress)) levels[id] = progress;
    }
  }
  return {
    levels,
    bestStreak: Math.max(0, Number(candidate.bestStreak) || 0),
    endlessBest: Math.max(0, Number(candidate.endlessBest) || 0),
    bestCampaignScore: Math.min(1000, Math.max(0, Number(candidate.bestCampaignScore) || 0)),
    campaignCompletions: Math.max(0, Math.floor(Number(candidate.campaignCompletions) || 0)),
  };
}

export function loadGameProgress(storage?: StorageLike): GameProgress {
  const target = storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) return createEmptyGameProgress();
  try {
    const raw = target.getItem(GAME_PROGRESS_KEY);
    if (!raw) return createEmptyGameProgress();
    const parsed = JSON.parse(raw) as Partial<GameProgress>;
    if (parsed.schemaVersion !== 1) return createEmptyGameProgress();
    const books: GameProgress["books"] = {};
    for (const [bookId, value] of Object.entries(parsed.books ?? {})) {
      const sanitized = sanitizeBookProgress(value);
      if (sanitized) books[bookId as BookId] = sanitized;
    }
    return {
      schemaVersion: 1,
      questionBankVersion: QUESTION_BANK_VERSION,
      books,
      spoilerAcknowledgements: Array.isArray(parsed.spoilerAcknowledgements)
        ? [...new Set(parsed.spoilerAcknowledgements)]
        : [],
      huashanSpoilerAcknowledged: parsed.huashanSpoilerAcknowledged === true,
    };
  } catch {
    return createEmptyGameProgress();
  }
}

export function saveGameProgress(progress: GameProgress, storage?: StorageLike): void {
  const target = storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(GAME_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Private browsing and quota failures must not block play.
  }
}

function ensureBookProgress(progress: GameProgress, bookId: BookId): BookGameProgress {
  return (
    progress.books[bookId] ?? {
      levels: {},
      bestStreak: 0,
      endlessBest: 0,
      bestCampaignScore: 0,
      campaignCompletions: 0,
    }
  );
}

export function acknowledgeBookSpoilers(progress: GameProgress, bookId: BookId): GameProgress {
  return {
    ...progress,
    spoilerAcknowledgements: [...new Set([...progress.spoilerAcknowledgements, bookId])],
  };
}

export function recordLevelFailure(
  progress: GameProgress,
  bookId: BookId,
  levelId: string,
): GameProgress {
  const book = ensureBookProgress(progress, bookId);
  const current = book.levels[levelId] ?? { stars: 0, bestRemainingMs: 0, failures: 0 };
  return {
    ...progress,
    books: {
      ...progress.books,
      [bookId]: {
        ...book,
        levels: {
          ...book.levels,
          [levelId]: { ...current, failures: current.failures + 1 },
        },
      },
    },
  };
}

export function recordLevelSuccess(
  progress: GameProgress,
  bookId: BookId,
  levelId: string,
  stars: 1 | 2 | 3,
  remainingMs: number,
  streak: number,
): GameProgress {
  const book = ensureBookProgress(progress, bookId);
  const current = book.levels[levelId] ?? { stars: 0, bestRemainingMs: 0, failures: 0 };
  return {
    ...progress,
    books: {
      ...progress.books,
      [bookId]: {
        ...book,
        bestStreak: Math.max(book.bestStreak, streak),
        levels: {
          ...book.levels,
          [levelId]: {
            ...current,
            stars: Math.max(current.stars, stars) as 1 | 2 | 3,
            bestRemainingMs: Math.max(current.bestRemainingMs, remainingMs),
          },
        },
      },
    },
  };
}

export function recordEndlessScore(
  progress: GameProgress,
  bookId: BookId,
  score: number,
): GameProgress {
  const book = ensureBookProgress(progress, bookId);
  return {
    ...progress,
    books: {
      ...progress.books,
      [bookId]: {
        ...book,
        endlessBest: Math.max(book.endlessBest, score),
        bestStreak: Math.max(book.bestStreak, score),
      },
    },
  };
}

export function recordCampaignResult(
  progress: GameProgress,
  bookId: BookId,
  score: number,
): GameProgress {
  const book = ensureBookProgress(progress, bookId);
  const normalizedScore = Math.min(1000, Math.max(0, Math.round(score)));
  return {
    ...progress,
    books: {
      ...progress.books,
      [bookId]: {
        ...book,
        bestCampaignScore: Math.max(book.bestCampaignScore, normalizedScore),
        campaignCompletions: book.campaignCompletions + 1,
      },
    },
  };
}

export function hasClearedCampaign(book?: BookGameProgress): boolean {
  return (book?.bestCampaignScore ?? 0) >= CAMPAIGN_PASS_SCORE;
}

export function isLevelUnlocked(bank: { id: string }[], levelIndex: number, book?: BookGameProgress): boolean {
  if (levelIndex === 0) return true;
  const previous = bank[levelIndex - 1];
  return Boolean(previous && (book?.levels[previous.id]?.stars ?? 0) > 0);
}

export function isBookCampaignComplete(bank: { id: string }[], book?: BookGameProgress): boolean {
  return bank.length === 30 && bank.every((question) => (book?.levels[question.id]?.stars ?? 0) > 0);
}

export function totalStars(book?: BookGameProgress): number {
  return Object.values(book?.levels ?? {}).reduce((sum, level) => sum + level.stars, 0);
}

export function completedLevelCount(book?: BookGameProgress): number {
  return Object.values(book?.levels ?? {}).filter((level) => level.stars > 0).length;
}
