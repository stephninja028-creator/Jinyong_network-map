import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const BOOK_CONFIGS = {
  shendiao: { title: "神雕侠侣", unitName: "回" },
  yitian: { title: "倚天屠龙记", unitName: "章" },
};

const args = process.argv.slice(2);
const valueFor = (flag) => {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
};
const bookId = valueFor("--book");
const corpusPath = valueFor("--corpus");
const config = BOOK_CONFIGS[bookId];

if (!config) {
  throw new Error(
    "Usage: node scripts/validate-book-audit.mjs --book <shendiao|yitian> [--corpus <corpus.txt>]",
  );
}

const projectRoot = resolve(import.meta.dirname, "..");
const researchDir = resolve(projectRoot, "research", bookId);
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

assert(manifest.work === config.title, `语料清单书名必须是《${config.title}》。`);
assert(manifest.unitName === config.unitName, `章节单位必须是“${config.unitName}”。`);
assert(manifest.unitsTotal === 40, `语料清单必须固定为40${config.unitName}。`);
assert(chapterRows.length === 40, `章节账本必须有40${config.unitName}。`);
assert(new Set(chapterRows.map((row) => row.unit)).size === 40, "章节序号必须唯一。");
assert(new Set(chapterRows.map((row) => row.ref)).size === 40, "章节引用必须唯一。");

const candidateIds = new Set(identityLedger.candidates.map((entry) => entry.proposedId));
assert(candidateIds.size === identityLedger.candidates.length, "身份候选 ID 存在重复。");
assert(coverage.candidatesTotal === identityLedger.candidates.length, "覆盖率与身份账本总数不一致。");

for (const row of chapterRows) {
  assert(row.passes && typeof row.passes === "object", `${row.ref} 缺少五轮审计状态。`);
  for (const passKey of passKeys) {
    assert(typeof row.passes[passKey] === "boolean", `${row.ref}.${passKey} 必须为布尔值。`);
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
assert(manifest.unitsAudited === auditedRows.length, "语料清单的已审计数与章节账本不一致。");
assert(coverage.unitsAudited === auditedRows.length, "覆盖率报告的已审计数与章节账本不一致。");
assert(coverage.chapterAuditCoverage === auditedRows.length / 40, "章节审计覆盖率计算不一致。");
assert(coverage.unitsInManualReview === manualReviewRows.length, "人工复核中数量不一致。");

const acceptedAppeared = identityLedger.candidates.filter(
  (candidate) => candidate.status === "accepted" && candidate.presence === "appeared",
).length;
const unresolved = identityLedger.candidates.filter(
  (candidate) => !terminalIdentityStatuses.has(candidate.status),
).length + identityLedger.unresolved.length;
assert(coverage.includedAppeared === acceptedAppeared, "已收录出场人物数与身份账本不一致。");
assert(coverage.discoveredAppeared === acceptedAppeared, "已发现出场人物数与身份账本不一致。");
assert(coverage.mentionedOnly === identityLedger.candidates.filter(
  (candidate) => candidate.status === "mentioned-only",
).length, "仅被提及人物数不一致。");
assert(coverage.collectives === identityLedger.candidates.filter(
  (candidate) => candidate.status === "collective",
).length, "组合实体数不一致。");
assert(coverage.unresolved === unresolved, "未决身份数与身份账本不一致。");

const finalSweeps = (coverage.sweepDetails ?? []).slice(-2);
const qualifiesForVerification = auditedRows.length === 40
  && unresolved === 0
  && finalSweeps.length === 2
  && finalSweeps.every((sweep) => sweep.saturated === true && sweep.additionRate < 0.01);
if (qualifiesForVerification) {
  assert(coverage.status === "verified", "满足全书审计和两轮饱和条件后应标记 verified。");
  assert(identityLedger.status === "verified", "身份账本满足收口条件后应标记 verified。");
  assert(coverage.verifiedCoverage >= 0.9, "已验证覆盖率必须达到90%。");
  const publicSources = sourceLedger.filter((source) => source.type === "public-character-index");
  assert(publicSources.length >= 2, "收口前至少需要两个公开人物索引反查。");
  assert(
    new Set(publicSources.map((source) => new URL(source.url).hostname)).size >= 2,
    "公开人物索引必须来至至少两个独立站点。",
  );
} else {
  assert(coverage.status !== "verified", "未满足收口条件前不得标记 verified。");
  assert(identityLedger.status !== "verified", "审计未收口时身份账本不得标记 verified。");
  assert(coverage.verifiedCoverage === null, "审计未完成时不得给出已验证覆盖率。");
}

if (corpusPath) {
  const sourceBuffer = await readFile(resolve(projectRoot, corpusPath));
  const sourceHash = createHash("sha256").update(sourceBuffer).digest("hex");
  assert(sourceHash === manifest.sourceSha256, "原著 SHA-256 与语料清单不一致。");
  const sourceText = new TextDecoder("gb18030", { fatal: true })
    .decode(sourceBuffer)
    .replaceAll("\r\n", "\n");
  const numeralPattern = "([一二三四五六七八九十百〇零]+)";
  const headingPattern = new RegExp(
    bookId === "yitian"
      ? `^${numeralPattern}[ \\t　]+([^\\n]+)$`
      : `^第${numeralPattern}${config.unitName}[ \\t　]+([^\\n]+)$`,
    "gm",
  );
  const headings = [...sourceText.matchAll(headingPattern)];
  assert(headings.length === 40, `原著应切分为40${config.unitName}，实际为${headings.length}${config.unitName}。`);
  const lastHeadingStart = headings.at(-1)?.index ?? 0;
  const corpusEndCandidates = [
    sourceText.indexOf("\n附录", lastHeadingStart),
    sourceText.indexOf("\n后记", lastHeadingStart),
    sourceText.indexOf("\n跋", lastHeadingStart),
  ].filter((index) => index > lastHeadingStart);
  const corpusEnd = corpusEndCandidates.length ? Math.min(...corpusEndCandidates) : sourceText.length;
  for (const [index, heading] of headings.entries()) {
    const start = heading.index ?? 0;
    const end = headings[index + 1]?.index ?? corpusEnd;
    const chapterText = sourceText.slice(start, end);
    assert(!/^(附录|后记|跋)/m.test(chapterText), `${chapterRows[index].ref} 不得包含正文后的附录或后记。`);
    const fingerprint = createHash("sha256").update(chapterText).digest("hex");
    assert(fingerprint === chapterRows[index].textFingerprint, `${chapterRows[index].ref} 文本指纹不一致。`);
  }
}

console.log(
  `《${config.title}》审计账本有效：${auditedRows.length}/40${config.unitName}完成，${manualReviewRows.length}${config.unitName}复核中，${acceptedAppeared}位出场实体已确认，${unresolved}位身份待决。`,
);
