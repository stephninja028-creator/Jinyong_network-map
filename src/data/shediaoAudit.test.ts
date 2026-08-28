import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const researchDir = resolve(process.cwd(), "research/shediao");
const manifest = JSON.parse(
  readFileSync(resolve(researchDir, "corpus-manifest.json"), "utf8"),
);
const coverage = JSON.parse(
  readFileSync(resolve(researchDir, "coverage-report.json"), "utf8"),
);
const identityLedger = JSON.parse(
  readFileSync(resolve(researchDir, "identity-ledger.json"), "utf8"),
);
const sourceLedger = JSON.parse(
  readFileSync(resolve(researchDir, "source-ledger.json"), "utf8"),
);
const chapterLedger = readFileSync(
  resolve(researchDir, "chapter-ledger.jsonl"),
  "utf8",
)
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));

describe("Shediao full-census audit contract", () => {
  it("pins a 40-chapter user-supplied corpus without storing raw text", () => {
    expect(manifest.corpusAccess).toBe("user-supplied-full-text");
    expect(manifest.unitsTotal).toBe(40);
    expect(manifest.rawTextStoredInRepository).toBe(false);
    expect(manifest.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("keeps one structured audit row per chapter", () => {
    expect(chapterLedger).toHaveLength(40);
    expect(new Set(chapterLedger.map((row) => row.unit)).size).toBe(40);
    expect(new Set(chapterLedger.map((row) => row.ref)).size).toBe(40);
    for (const row of chapterLedger) {
      expect(row.passes).toEqual({
        properName: expect.any(Boolean),
        titleRole: expect.any(Boolean),
        groupExpansion: expect.any(Boolean),
        alias: expect.any(Boolean),
        tail: expect.any(Boolean),
      });
      expect(row.candidateCharacterIds).toBeInstanceOf(Array);
      expect(row.acceptedCharacterIds).toBeInstanceOf(Array);
      expect(row.mentionedOnlyIds).toBeInstanceOf(Array);
      expect(row.evidenceNotes).toBeInstanceOf(Array);
    }
  });

  it("does not confuse machine candidates with audited people", () => {
    const auditedRows = chapterLedger.filter((row) => row.status === "audited");
    const manualReviewRows = chapterLedger.filter(
      (row) => row.status === "manual-review",
    );
    for (const row of chapterLedger) {
      const completedPasses = Object.values(row.passes).filter(Boolean).length;
      if (completedPasses === 5) expect(row.status).toBe("audited");
      else if (completedPasses > 0) expect(row.status).toBe("manual-review");
      else expect(["pending", "candidate-extracted"]).toContain(row.status);
    }
    expect(coverage.unitsAudited).toBe(auditedRows.length);
    expect(manifest.unitsAudited).toBe(auditedRows.length);
    expect(coverage.unitsInManualReview).toBe(manualReviewRows.length);
    if (auditedRows.length === 40 && coverage.sweepDetails?.slice(-2).every(
      (sweep) => sweep.saturated && sweep.additionRate < 0.01,
    )) {
      expect(coverage.status).toBe("verified");
      expect(coverage.verifiedCoverage).toBeGreaterThanOrEqual(0.9);
    } else {
      expect(coverage.status).not.toBe("verified");
      expect(coverage.verifiedCoverage).toBeNull();
    }
  });

  it("uses two independent public character indexes only as seed checks", () => {
    const publicSources = sourceLedger.filter(
      (source) => source.type === "public-character-index",
    );
    expect(publicSources).toHaveLength(2);
    expect(new Set(publicSources.map((source) => new URL(source.url).hostname)).size).toBe(2);
    for (const source of publicSources) {
      expect(source.usage).toContain("原文");
    }
  });

  it("keeps identity candidates uniquely addressable", () => {
    const ids = identityLedger.candidates.map((candidate) => candidate.proposedId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(coverage.candidatesTotal);
  });

  it("derives accepted and unresolved counts from the identity ledger", () => {
    const accepted = identityLedger.candidates.filter(
      (candidate) =>
        candidate.status === "accepted" && candidate.presence === "appeared",
    ).length;
    const terminalStatuses = new Set([
      "accepted",
      "merged",
      "mentioned-only",
      "collective",
      "excluded",
    ]);
    const unresolved = identityLedger.candidates.filter(
      (candidate) => !terminalStatuses.has(candidate.status),
    ).length + identityLedger.unresolved.length;

    expect(coverage.includedAppeared).toBe(accepted);
    expect(coverage.unresolved).toBe(unresolved);
  });

  it("closes the identity ledger and keeps evidence kinds aligned with presence", () => {
    expect(identityLedger.status).toBe("verified");
    for (const candidate of identityLedger.candidates) {
      for (const evidence of candidate.evidence ?? []) {
        if (candidate.presence === "mentioned-only") {
          expect(evidence.kind, candidate.canonicalName).toBe("mentioned");
        }
        if (candidate.presence === "appeared") {
          expect(evidence.kind, candidate.canonicalName).toBe("appears");
        }
      }
    }
  });

  it("requires two consecutive sub-one-percent saturation passes", () => {
    expect(coverage.sweepDetails.length).toBeGreaterThanOrEqual(2);
    expect(coverage.passAdditions).toEqual(
      coverage.sweepDetails.map((sweep) => sweep.addedAppeared),
    );
    for (const sweep of coverage.sweepDetails.slice(-2)) {
      expect(sweep.saturated).toBe(true);
      expect(sweep.additionRate).toBeLessThan(0.01);
    }
  });
});
