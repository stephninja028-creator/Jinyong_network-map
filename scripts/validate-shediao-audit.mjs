import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const researchDir = resolve(projectRoot, "research/shediao");
const corpusPath = process.argv[2];
const passKeys = ["properName", "titleRole", "groupExpansion", "alias", "tail"];
const terminalIdentityStatuses = new Set([
  "accepted",
  "merged",
  "mentioned-only",
  "collective",
  "excluded",
]);

const readJson = async (fileName) =>
  JSON.parse(await readFile(resolve(researchDir, fileName), "utf8"));
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const manifest = await readJson("corpus-manifest.json");
const coverage = await readJson("coverage-report.json");
const identityLedger = await readJson("identity-ledger.json");
const sourceLedger = await readJson("source-ledger.json");
const chapterRows = (await readFile(resolve(researchDir, "chapter-ledger.jsonl"), "utf8"))
  .trim()
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line));

assert(manifest.unitsTotal === 40, "语料清单必须固定为40回。");
assert(chapterRows.length === manifest.unitsTotal, "章节账本行数与语料清单不一致。");
assert(new Set(chapterRows.map((row) => row.unit)).size === 40, "章节序号必须唯一。");
assert(new Set(chapterRows.map((row) => row.ref)).size === 40, "章节引用必须唯一。");

const candidateIds = new Set(identityLedger.candidates.map((entry) => entry.proposedId));
assert(candidateIds.size === identityLedger.candidates.length, "身份候选 ID 存在重复。");
assert(
  coverage.candidatesTotal === identityLedger.candidates.length,
  "覆盖率报告的身份候选总数与身份账本不一致。",
);

for (const row of chapterRows) {
  assert(row.passes && typeof row.passes === "object", `${row.ref} 缺少五轮审计状态。`);
  for (const passKey of passKeys) {
    assert(typeof row.passes[passKey] === "boolean", `${row.ref} 的 ${passKey} 必须为布尔值。`);
  }
  const completedPasses = passKeys.filter((passKey) => row.passes[passKey]).length;
  if (completedPasses === 0) {
    assert(
      row.status === "pending" || row.status === "candidate-extracted",
      `${row.ref} 尚未完成人工轮次，状态不能是 ${row.status}。`,
    );
  } else if (completedPasses < passKeys.length) {
    assert(row.status === "manual-review", `${row.ref} 部分轮次完成时必须标记 manual-review。`);
  } else {
    assert(row.status === "audited", `${row.ref} 五轮完成后必须标记 audited。`);
  }

  for (const field of [
    "candidateCharacterIds",
    "acceptedCharacterIds",
    "mentionedOnlyIds",
    "collectiveIds",
    "excludedCandidates",
    "unresolvedMentions",
    "relationshipChanges",
    "evidenceNotes",
  ]) {
    assert(Array.isArray(row[field]), `${row.ref}.${field} 必须是数组。`);
  }
  for (const id of [
    ...row.candidateCharacterIds,
    ...row.acceptedCharacterIds,
    ...row.mentionedOnlyIds,
    ...row.collectiveIds,
  ]) {
    assert(candidateIds.has(id), `${row.ref} 引用了不存在的身份候选 ${id}。`);
  }
}

const auditedRows = chapterRows.filter((row) => row.status === "audited");
const manualReviewRows = chapterRows.filter((row) => row.status === "manual-review");
assert(manifest.unitsAudited === auditedRows.length, "语料清单的已审计回数与章节账本不一致。");
assert(coverage.unitsAudited === auditedRows.length, "覆盖率报告的已审计回数与章节账本不一致。");
assert(
  coverage.chapterAuditCoverage === auditedRows.length / manifest.unitsTotal,
  "章节审计覆盖率计算不一致。",
);
assert(
  coverage.unitsInManualReview === manualReviewRows.length,
  "人工复核中的回数与章节账本不一致。",
);

const acceptedAppeared = identityLedger.candidates.filter(
  (candidate) => candidate.status === "accepted" && candidate.presence === "appeared",
).length;
const unresolved =
  identityLedger.candidates.filter((candidate) => !terminalIdentityStatuses.has(candidate.status))
    .length + identityLedger.unresolved.length;
assert(coverage.includedAppeared === acceptedAppeared, "已收录出场人物数与身份账本不一致。");
assert(coverage.discoveredAppeared === acceptedAppeared, "已发现出场人物数与身份账本不一致。");
assert(
  coverage.mentionedOnly === identityLedger.candidates.filter(
    (candidate) => candidate.status === "mentioned-only",
  ).length,
  "仅被提及人物数与身份账本不一致。",
);
assert(
  coverage.collectives === identityLedger.candidates.filter(
    (candidate) => candidate.status === "collective",
  ).length,
  "组合实体数与身份账本不一致。",
);
assert(coverage.unresolved === unresolved, "未决身份数与身份账本不一致。");
const sweepDetails = coverage.sweepDetails ?? [];
const finalSaturationSweeps = sweepDetails.slice(-2);
const qualifiesForVerification = auditedRows.length === manifest.unitsTotal
  && unresolved === 0
  && finalSaturationSweeps.length === 2
  && finalSaturationSweeps.every(
    (sweep) => sweep.saturated === true && sweep.additionRate < 0.01,
  );
if (qualifiesForVerification) {
  assert(coverage.status === "verified", "满足全书审计和两轮饱和条件后应标记 verified。");
  assert(identityLedger.status === "verified", "身份账本满足收口条件后应标记 verified。");
  assert(coverage.verifiedCoverage >= 0.9, "已验证覆盖率必须达到90%。");
  assert(
    coverage.passAdditions.slice(-2).every((count) => count < coverage.includedAppeared * 0.01),
    "最后两轮新增必须均低于已收录出场人物的1%。",
  );
} else {
  assert(coverage.status !== "verified", "未满足40回和两轮扫漏条件前不得标记 verified。");
  assert(identityLedger.status !== "verified", "审计未收口时身份账本不得标记 verified。");
  assert(coverage.verifiedCoverage === null, "审计未完成时不得给出已验证覆盖率。");
}

const publicSources = sourceLedger.filter((source) => source.type === "public-character-index");
assert(publicSources.length >= 2, "种子名单至少需要两个公开人物来源反查。");
assert(
  new Set(publicSources.map((source) => new URL(source.url).hostname)).size >= 2,
  "公开人物来源必须来自至少两个独立站点。",
);

if (corpusPath) {
  const sourceBuffer = await readFile(resolve(corpusPath));
  const sourceHash = createHash("sha256").update(sourceBuffer).digest("hex");
  assert(sourceHash === manifest.sourceSha256, "原著 SHA-256 与语料清单不一致。");
  const sourceText = new TextDecoder("gb18030", { fatal: true })
    .decode(sourceBuffer)
    .replaceAll("\r\n", "\n");
  const chapterPattern = /^第([一二三四五六七八九十百〇零]+)回[ \t　]+([^\n]+)$/gm;
  const headings = [...sourceText.matchAll(chapterPattern)];
  assert(headings.length === 40, `原著应切分为40回，实际为${headings.length}回。`);
  for (const [index, heading] of headings.entries()) {
    const start = heading.index ?? 0;
    const appendixStart = sourceText.indexOf("附录一：", start);
    const end = headings[index + 1]?.index ?? (appendixStart > start ? appendixStart : sourceText.length);
    const chapterText = sourceText.slice(start, end);
    const fingerprint = createHash("sha256").update(chapterText).digest("hex");
    assert(fingerprint === chapterRows[index].textFingerprint, `${chapterRows[index].ref} 文本指纹不一致。`);
  }
}

console.log(
  `《射雕英雄传》审计账本有效：${auditedRows.length}/40 回完成，${manualReviewRows.length} 回人工复核中，${acceptedAppeared} 位出场人物已确认，${unresolved} 位身份待决。`,
);
