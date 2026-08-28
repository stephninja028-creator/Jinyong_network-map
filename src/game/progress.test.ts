import { describe, expect, it } from "vitest";
import {
  GAME_PROGRESS_KEY,
  acknowledgeBookSpoilers,
  createEmptyGameProgress,
  hasClearedCampaign,
  loadGameProgress,
  recordCampaignResult,
  recordLevelFailure,
  recordLevelSuccess,
  saveGameProgress,
} from "./progress";

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

describe("local game progress", () => {
  it("falls back safely when storage is corrupted", () => {
    const storage = new MemoryStorage();
    storage.setItem(GAME_PROGRESS_KEY, "not-json");
    expect(loadGameProgress(storage)).toEqual(createEmptyGameProgress());
  });

  it("persists spoilers, failures and best successful result", () => {
    const storage = new MemoryStorage();
    let progress = acknowledgeBookSpoilers(createEmptyGameProgress(), "shediao");
    progress = recordLevelFailure(progress, "shediao", "level-1");
    progress = recordLevelSuccess(progress, "shediao", "level-1", 2, 4_000, 1);
    progress = recordLevelSuccess(progress, "shediao", "level-1", 1, 2_000, 1);
    saveGameProgress(progress, storage);

    const loaded = loadGameProgress(storage);
    expect(loaded.spoilerAcknowledgements).toContain("shediao");
    expect(loaded.books.shediao?.levels["level-1"]).toEqual({
      stars: 2,
      bestRemainingMs: 4_000,
      failures: 1,
    });
  });

  it("records the best ten-question campaign score and completion count", () => {
    let progress = createEmptyGameProgress();
    expect(hasClearedCampaign(progress.books.shediao)).toBe(false);
    progress = recordCampaignResult(progress, "shediao", 590);
    expect(hasClearedCampaign(progress.books.shediao)).toBe(false);
    progress = recordCampaignResult(progress, "shediao", 730);
    expect(hasClearedCampaign(progress.books.shediao)).toBe(true);
    expect(progress.books.shediao?.bestCampaignScore).toBe(730);
    expect(progress.books.shediao?.campaignCompletions).toBe(2);
  });
});
