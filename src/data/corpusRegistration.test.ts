import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BOOK_AUDITS } from "./audits";

const projectRoot = resolve(import.meta.dirname, "../..");
const registeredBookIds = [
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

function readJson(path: string) {
  return JSON.parse(readFileSync(resolve(projectRoot, path), "utf8")) as Record<string, unknown>;
}

describe("batch corpus registration", () => {
  it("keeps a complete intake decision for every received file", () => {
    const intake = readJson("research/corpus-intake.json") as {
      summary: Record<string, number>;
      files: Array<{ status: string }>;
      missingOrReplacementNeeded: string[];
    };

    expect(intake.files).toHaveLength(16);
    expect(intake.summary.filesCurrentlyPresent).toBe(15);
    expect(intake.summary.registeredFiles).toBe(13);
    expect(intake.summary.duplicates).toBe(1);
    expect(intake.summary.rejectedIncomplete).toBe(1);
    expect(intake.summary.superseded).toBe(1);
    expect(intake.summary.outOfScope).toBe(1);
    expect(intake.summary.usableWorksIncludingExistingShediao).toBe(14);
    expect(intake.missingOrReplacementNeeded).toHaveLength(0);
  });

  it("creates protected audit ledgers without copying source text", () => {
    for (const bookId of registeredBookIds) {
      const audit = BOOK_AUDITS[bookId];
      const manifest = readJson(`research/${bookId}/corpus-manifest.json`);
      const rows = readFileSync(
        resolve(projectRoot, `research/${bookId}/chapter-ledger.jsonl`),
        "utf8",
      )
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line) as { status: string });

      expect(manifest.corpusAccess).toBe("user-supplied-full-text");
      expect(manifest.rawTextStoredInRepository).toBe(false);
      expect(manifest.sourceFileName).toEqual(expect.any(String));
      expect(manifest.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.sourceBytes).toBeGreaterThan(0);
      expect(manifest.sourceEncoding).toEqual(expect.any(String));
      expect(rows).toHaveLength(audit.unitsTotal ?? 0);
      expect(rows.filter((row) => row.status === "audited")).toHaveLength(audit.unitsAudited);
      expect(rows.every((row) => [
        "pending",
        "candidate-extracted",
        "manual-review",
        "audited",
      ].includes(row.status))).toBe(true);
    }
  });
});
