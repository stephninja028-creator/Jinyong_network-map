import { describe, expect, it } from "vitest";
import { getCharactersByBook, getRelationsByBook, type QuizQuestion } from "@/data";
import {
  calculateQuestionScore,
  generateQuestionBank,
  getQuestionPairKey,
  getScoreTitle,
  getDurationForPathLength,
  isQuizAnswerCorrect,
} from "./quizEngine";

describe("relationship-chain question engine", () => {
  it("uses doubled timers and the confirmed score formula", () => {
    expect(getDurationForPathLength(1)).toBe(20);
    expect(getDurationForPathLength(2)).toBe(30);
    expect(calculateQuestionScore(20_000, 20)).toBe(100);
    expect(calculateQuestionScore(10_000, 20)).toBe(80);
    expect(calculateQuestionScore(0, 20)).toBe(60);
    expect(getScoreTitle(900)).toBe("一代宗师");
  });

  it("builds formal banks for the audited trilogy only from evidenced relations", () => {
    for (const bookId of ["shediao", "shendiao", "yitian"] as const) {
      for (let run = 0; run < 100; run += 1) {
        const bank = generateQuestionBank(
          bookId,
          getCharactersByBook(bookId),
          getRelationsByBook(bookId),
          "verified",
          { seed: `${bookId}-qa-${run}` },
        );
        expect(bank, `${bookId} run ${run}`).toHaveLength(10);
        expect(bank.every((question) => question.preview === false)).toBe(true);
        expect(bank.slice(0, 5).every((question) => question.pathLength === 1)).toBe(true);
        expect(bank.slice(5).every((question) => question.pathLength === 2)).toBe(true);
        for (const question of bank) {
          for (const path of question.acceptedPaths) {
            for (const step of path.steps) expect(step.evidenceRefs.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("builds reproducible seeded runs with the confirmed five-plus-five split", () => {
    const characters = getCharactersByBook("shediao");
    const relations = getRelationsByBook("shediao");
    const first = generateQuestionBank("shediao", characters, relations, "preview", { seed: "run-a" });
    const second = generateQuestionBank("shediao", characters, relations, "preview", { seed: "run-a" });

    expect(first).toHaveLength(10);
    expect(first.map((question) => question.id)).toEqual(second.map((question) => question.id));
    expect(first.slice(0, 5).every((question) => question.pathLength === 1)).toBe(true);
    expect(first.slice(5, 10).every((question) => question.pathLength === 2)).toBe(true);
    expect(first.slice(0, 5).every((question) => question.durationSeconds === 20)).toBe(true);
    expect(first.slice(5, 10).every((question) => question.durationSeconds === 30)).toBe(true);

    const ids = new Set(characters.map((character) => character.id));
    for (const question of first) {
      expect(ids.has(question.startCharacterId)).toBe(true);
      expect(ids.has(question.endCharacterId)).toBe(true);
      expect(question.acceptedPaths.length).toBeGreaterThan(0);
      expect(question.acceptedPaths[0].steps).toHaveLength(question.pathLength);
      expect(question.candidateCharacterIds).not.toContain(question.startCharacterId);
      expect(question.candidateCharacterIds).not.toContain(question.endCharacterId);
    }
  });

  it("changes questions between runs and avoids the previous pairs when the pool allows", () => {
    const characters = getCharactersByBook("shediao");
    const relations = getRelationsByBook("shediao");
    const first = generateQuestionBank("shediao", characters, relations, "preview", { seed: "run-a" });
    const firstPairKeys = first.map(getQuestionPairKey);
    const second = generateQuestionBank("shediao", characters, relations, "preview", {
      seed: "run-b",
      excludePairKeys: firstPairKeys,
    });
    const secondPairKeys = second.map(getQuestionPairKey);

    expect(new Set(firstPairKeys)).toHaveLength(10);
    expect(new Set(secondPairKeys)).toHaveLength(10);
    expect(secondPairKeys).not.toEqual(firstPairKeys);
    expect(secondPairKeys.filter((key) => firstPairKeys.includes(key))).toEqual([]);
    expect(second.slice(0, 5).every((question) => question.pathLength === 1)).toBe(true);
    expect(second.slice(5).every((question) => question.pathLength === 2)).toBe(true);
  });

  it("accepts every declared shortest path and rejects a broken chain", () => {
    const question: QuizQuestion = {
      id: "test-question",
      bookId: "shediao",
      level: 6,
      pathLength: 2,
      durationSeconds: 30,
      startCharacterId: "a",
      endCharacterId: "d",
      acceptedPaths: [
        {
          characterIds: ["a", "b", "d"],
          steps: [
            { relationId: "ab", from: "a", to: "b", label: "师徒", detail: "", evidenceRefs: [] },
            { relationId: "bd", from: "b", to: "d", label: "朋友", detail: "", evidenceRefs: [] },
          ],
        },
        {
          characterIds: ["a", "c", "d"],
          steps: [
            { relationId: "ac", from: "a", to: "c", label: "亲属", detail: "", evidenceRefs: [] },
            { relationId: "cd", from: "c", to: "d", label: "同盟", detail: "", evidenceRefs: [] },
          ],
        },
      ],
      candidateCharacterIds: ["b", "c"],
      relationOptions: ["师徒", "朋友", "亲属", "同盟"],
      preview: false,
    };

    expect(isQuizAnswerCorrect(question, ["b"], ["师徒", "朋友"])).toBe(true);
    expect(isQuizAnswerCorrect(question, ["c"], ["亲属", "同盟"])).toBe(true);
    expect(isQuizAnswerCorrect(question, ["b"], ["亲属", "朋友"])).toBe(false);
  });
});
