import { describe, expect, it } from "vitest";
import { BOOKS } from "./types";
import { BOOK_AUDITS, BOOK_ROLLOUT_ORDER, isBookGameReady } from "./audits";

describe("fourteen-book audit gates", () => {
  it("tracks every work exactly once", () => {
    expect(Object.keys(BOOK_AUDITS)).toHaveLength(14);
    expect(new Set(BOOK_ROLLOUT_ORDER)).toEqual(new Set(BOOKS.map((book) => book.id)));
  });

  it("opens only Shediao after its complete audit and saturation checks", () => {
    expect(BOOK_AUDITS.shediao).toMatchObject({
      coverageStatus: "verified",
      unitsAudited: 40,
      includedAppeared: 158,
      unresolved: 0,
      gameAvailability: "ready",
    });
    expect(isBookGameReady("shediao")).toBe(true);
    const registered = [
      "shendiao",
      "yitian",
      "tianlong",
      "xiaoao",
      "ludingji",
      "bixuejian",
      "shujianenchoulu",
      "feihuwaizhuan",
      "xueshanfeihu",
      "xiakexing",
      "baimaxiaoxifeng",
      "lianchengjue",
      "yuanyangdao",
    ] as const;

    for (const bookId of registered) {
      expect(BOOK_AUDITS[bookId].corpusAccess).toBe("user-supplied-full-text");
      expect(BOOK_AUDITS[bookId].coverageStatus).toBe("in-progress");
      expect(BOOK_AUDITS[bookId].gameAvailability).toBe("locked");
      expect(isBookGameReady(bookId)).toBe(false);
    }
    expect(Object.values(BOOK_AUDITS).some((audit) => audit.corpusAccess === "awaiting-corpus")).toBe(
      false,
    );
  });
});
