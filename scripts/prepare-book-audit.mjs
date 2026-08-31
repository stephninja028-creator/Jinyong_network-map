import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

const BOOK_CONFIGS = {
  shendiao: {
    title: "神雕侠侣",
    unitName: "回",
    edition: "第三次修订文本（世纪新修版体系；以用户提供文件为准）",
    publicSources: [
      {
        id: "wikipedia-shendiao-characters",
        title: "维基百科《神鵰俠侶角色列表》",
        url: "https://zh.wikipedia.org/wiki/%E7%A5%9E%E9%B5%B0%E4%BF%A0%E4%BE%B6%E8%A7%92%E8%89%B2%E5%88%97%E8%A1%A8",
      },
      {
        id: "jinyongwang-character-index",
        title: "金庸网《金庸小说人物大全》",
        url: "https://www.jinyongwang.net/data/renwu/",
      },
    ],
  },
  yitian: {
    title: "倚天屠龙记",
    unitName: "章",
    edition: "第三次修订文本（世纪新修版体系；以用户提供文件为准）",
    publicSources: [
      {
        id: "wikipedia-yitian-characters",
        title: "维基百科《倚天屠龙记角色列表》",
        url: "https://zh.wikipedia.org/wiki/%E5%80%9A%E5%A4%A9%E5%B1%A0%E9%BE%8D%E8%A8%98%E8%A7%92%E8%89%B2%E5%88%97%E8%A1%A8",
      },
      {
        id: "jinyongwang-character-index",
        title: "金庸网《金庸小说人物大全》",
        url: "https://www.jinyongwang.net/data/renwu/",
      },
    ],
  },
};

const args = process.argv.slice(2);
const valueFor = (flag) => {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
};
const bookId = valueFor("--book");
const corpusPath = valueFor("--corpus");
const config = BOOK_CONFIGS[bookId];

if (!config || !corpusPath) {
  throw new Error(
    "Usage: node scripts/prepare-book-audit.mjs --book <shendiao|yitian> --corpus <corpus.txt>",
  );
}

const projectRoot = resolve(import.meta.dirname, "..");
const researchDir = resolve(projectRoot, "research", bookId);
const sourceBuffer = await readFile(resolve(projectRoot, corpusPath));
const sourceText = new TextDecoder("gb18030", { fatal: true })
  .decode(sourceBuffer)
  .replaceAll("\r\n", "\n");
const sourceHash = createHash("sha256").update(sourceBuffer).digest("hex");
const numeralPattern = "([一二三四五六七八九十百〇零]+)";
const headingPattern = new RegExp(
  bookId === "yitian"
    ? `^${numeralPattern}[ \\t　]+([^\\n]+)$`
    : `^第${numeralPattern}${config.unitName}[ \\t　]+([^\\n]+)$`,
  "gm",
);
const headings = [...sourceText.matchAll(headingPattern)];
if (headings.length !== 40) {
  throw new Error(`Expected 40 ${config.unitName}, found ${headings.length}`);
}

const lastHeadingStart = headings.at(-1)?.index ?? 0;
const corpusEndCandidates = [
  sourceText.indexOf("\n附录", lastHeadingStart),
  sourceText.indexOf("\n后记", lastHeadingStart),
  sourceText.indexOf("\n跋", lastHeadingStart),
].filter((index) => index > lastHeadingStart);
const corpusEnd = corpusEndCandidates.length ? Math.min(...corpusEndCandidates) : sourceText.length;

const chapters = headings.map((heading, index) => {
  const start = heading.index ?? 0;
  const end = headings[index + 1]?.index ?? corpusEnd;
  const text = sourceText.slice(start, end);
  return {
    unit: index + 1,
    ref: `第${heading[1]}${config.unitName}`,
    title: heading[2].trim(),
    text,
    textFingerprint: createHash("sha256").update(text).digest("hex"),
  };
});

await mkdir(researchDir, { recursive: true });
const readJsonIfPresent = async (fileName, fallback) => {
  try {
    return JSON.parse(await readFile(resolve(researchDir, fileName), "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return fallback;
    throw error;
  }
};

const existingManifest = await readJsonIfPresent("corpus-manifest.json", null);
if (
  existingManifest?.sourceSha256
  && existingManifest.sourceSha256 !== sourceHash
) {
  throw new Error("Corpus fingerprint differs from the registered manifest");
}

const rawManualDecisions = await readJsonIfPresent("manual-decisions.json", {});
const manualDecisions = {
  work: config.title,
  identities: rawManualDecisions.identities ?? {},
  chapters: rawManualDecisions.chapters ?? {},
  sweeps: rawManualDecisions.sweeps ?? [],
};

const dataDir = resolve(projectRoot, "src/data");
const dataFiles = (await readdir(dataDir)).filter(
  (file) => file.endsWith(".ts") && !file.endsWith(".test.ts") && !file.includes("Audit.generated"),
);
const seedPattern = /id:\s*"([^"]+)"\s*,\s*\n\s*name:\s*"([^"]+)"/g;
const seedCandidateMap = new Map();
const ambiguousAliases = new Set([
  "大侠", "二侠", "三侠", "四侠", "五侠", "六侠", "七侠",
  "武当大弟子", "武当掌门", "周掌门", "灭绝掌门", "纪女侠",
  "阳教主", "波斯教主", "少林方丈", "三渡老僧", "史帮主",
  "陈长老", "常将军", "九真姑娘", "卫大少爷", "孤鸿子师兄",
]);

for (const file of dataFiles) {
  const source = await readFile(resolve(dataDir, file), "utf8");
  const matches = [...source.matchAll(seedPattern)];
  for (const [index, match] of matches.entries()) {
    const start = match.index ?? 0;
    const end = matches[index + 1]?.index ?? source.indexOf("Relations", start);
    const objectText = source.slice(start, end > start ? end : undefined);
    const belongsToBook =
      file === `${bookId}.ts`
      || new RegExp(`books:\\s*\\[[^\\]]*"${bookId}"`).test(objectText);
    if (!belongsToBook || seedCandidateMap.has(match[1])) continue;

    const alias = objectText.match(/\n\s*alias:\s*"([^"]+)"/)?.[1];
    const aliases = alias
      ? alias.split(/[·、/（）()]/).map((value) => value.trim())
        .filter((value) => value.length >= 2 && !ambiguousAliases.has(value))
      : [];
    seedCandidateMap.set(match[1], {
      observedName: match[2],
      proposedId: match[1],
      canonicalName: match[2],
      aliases,
      source: `existing-app-data:${file}`,
      status: "unreviewed",
      entityKind: "named-person",
      presence: "unresolved",
      likelyCluster: "",
      decisionReason: "待逐章核验出场、别名与作品范围。",
      appearanceRefs: [],
      evidence: [],
    });
  }
}

for (const [id, decision] of Object.entries(manualDecisions.identities)) {
  const existing = seedCandidateMap.get(id) ?? {
    observedName: decision.observedName ?? decision.canonicalName,
    proposedId: id,
    canonicalName: decision.canonicalName,
    aliases: [],
    source: "manual-chapter-review",
    status: "unreviewed",
    entityKind: "named-person",
    presence: "unresolved",
    likelyCluster: "",
    decisionReason: "人工逐章审计新发现。",
    appearanceRefs: [],
    evidence: [],
  };
  if (!existing.canonicalName) {
    throw new Error(`Manual identity ${id} is missing canonicalName`);
  }
  seedCandidateMap.set(id, { ...existing, ...decision, proposedId: id });
}

const candidates = [...seedCandidateMap.values()];
const searchEntries = candidates.map((candidate) => ({
  id: candidate.proposedId,
  surfaces: [...new Set([candidate.canonicalName, ...(candidate.aliases ?? [])])]
    .filter((surface) => surface?.length >= 2),
}));

const chapterRows = chapters.map((chapter) => {
  const hits = searchEntries.flatMap((entry) => {
    const matched = entry.surfaces.filter((surface) => chapter.text.includes(surface));
    return matched.length ? [{ id: entry.id, matched }] : [];
  });
  const machineRow = {
    unit: chapter.unit,
    ref: chapter.ref,
    title: chapter.title,
    status: "candidate-extracted",
    passes: {
      properName: false,
      titleRole: false,
      groupExpansion: false,
      alias: false,
      tail: false,
    },
    candidateCount: hits.length,
    candidateCharacterIds: hits.map((hit) => hit.id),
    surfaceHits: Object.fromEntries(hits.map((hit) => [hit.id, hit.matched])),
    acceptedCharacterIds: [],
    mentionedOnlyIds: [],
    collectiveIds: [],
    excludedCandidates: [],
    unresolvedMentions: [],
    relationshipChanges: [],
    evidenceNotes: [],
    textFingerprint: chapter.textFingerprint,
    textLength: chapter.text.length,
    notes: "机器候选提取完成；未计入人工审计完成数。",
  };
  const manual = manualDecisions.chapters[String(chapter.unit)] ?? {};
  return {
    ...machineRow,
    ...manual,
    passes: { ...machineRow.passes, ...(manual.passes ?? {}) },
  };
});

const chapterOrder = new Map(chapterRows.map((row) => [row.ref, row.unit]));
for (const candidate of candidates) {
  const decision = manualDecisions.identities[candidate.proposedId];
  if (decision) Object.assign(candidate, decision);
  candidate.aliases = [...new Set(candidate.aliases ?? [])];
  candidate.appearanceRefs = [...new Set(candidate.appearanceRefs ?? [])]
    .sort((left, right) => (chapterOrder.get(left) ?? 999) - (chapterOrder.get(right) ?? 999));
}

const terminalStatuses = new Set([
  "accepted",
  "merged",
  "mentioned-only",
  "collective",
  "excluded",
]);
const auditedRows = chapterRows.filter(
  (row) => row.status === "audited" && Object.values(row.passes).every(Boolean),
);
const manualReviewRows = chapterRows.filter((row) => row.status === "manual-review");
const acceptedAppeared = candidates.filter(
  (candidate) => candidate.status === "accepted" && candidate.presence === "appeared",
).length;
const mentionedOnly = candidates.filter((candidate) => candidate.status === "mentioned-only").length;
const collectives = candidates.filter((candidate) => candidate.status === "collective").length;
const unresolved = candidates.filter((candidate) => !terminalStatuses.has(candidate.status)).length;
const finalSweeps = manualDecisions.sweeps.slice(-2);
const verified = auditedRows.length === 40
  && unresolved === 0
  && finalSweeps.length === 2
  && finalSweeps.every((sweep) => sweep.saturated === true && sweep.additionRate < 0.01);

const manifest = {
  work: config.title,
  creator: "金庸",
  edition: config.edition,
  corpusAccess: "user-supplied-full-text",
  sourceFileName: basename(corpusPath),
  sourceFormat: "txt",
  sourceEncoding: "GB18030",
  sourceSha256: sourceHash,
  sourceBytes: sourceBuffer.length,
  rawTextStoredInRepository: false,
  unitName: config.unitName,
  unitsTotal: 40,
  unitsAudited: auditedRows.length,
  inclusionRule: "在所选版本正文中进入场景、具有行动/对白或可被独立区分的人物。",
  exclusionRule: "仅被引用而未进入场景的人物、不可区分人群及作者评论不计入出场分母。",
  generatedAt: existingManifest?.generatedAt ?? new Date().toISOString(),
};
const identityLedger = {
  status: verified
    ? "verified"
    : Object.keys(manualDecisions.identities).length
      ? "manual-review-in-progress"
      : "machine-candidates-extracted",
  candidates,
  unresolved: [],
  merges: [],
  exclusions: [],
};
const coverage = {
  status: verified ? "verified" : "in-progress",
  route: "user-supplied-full-text",
  target: 0.9,
  unitsTotal: 40,
  unitsAudited: auditedRows.length,
  unitsInManualReview: manualReviewRows.length,
  chapterAuditCoverage: auditedRows.length / 40,
  seedCandidates: [...seedCandidateMap.values()].filter((candidate) => candidate.source.startsWith("existing-app-data")).length,
  candidatesTotal: candidates.length,
  discoveredAppeared: acceptedAppeared,
  includedAppeared: acceptedAppeared,
  mentionedOnly,
  collectives,
  unresolved,
  verifiedCoverage: verified && acceptedAppeared > 0 ? 1 : null,
  passAdditions: manualDecisions.sweeps.map((sweep) => sweep.addedAppeared),
  sweepDetails: manualDecisions.sweeps,
  denominatorMethod: "逐章五轮普查、别名合并、双源名单反查与两轮尾部扫漏。",
  notes: verified
    ? `40${config.unitName}五轮审计完成，并连续两轮通过低于1%的饱和检查。`
    : `完成40${config.unitName}审计与两轮连续低于1%的饱和检查前，不声明覆盖率。`,
};
const sourceLedger = [
  {
    id: `user-corpus-${bookId}`,
    title: `《${config.title}》用户提供全文`,
    type: "user-supplied-full-text",
    fingerprint: sourceHash,
    scope: `正文第一${config.unitName}至第四十${config.unitName}`,
    usage: "逐章人物普查、身份归并、关系与经历核验。",
    rawTextStoredInRepository: false,
  },
  {
    id: `existing-app-seed-${bookId}`,
    title: "江湖谱既有人物数据",
    type: "internal-seed-list",
    scope: `${coverage.seedCandidates} 位候选人物`,
    usage: "仅作为反向检索种子，不作为完整度或正确性证明。",
  },
  ...(config.publicSources ?? []).map((source) => ({
    ...source,
    type: "public-character-index",
    scope: "人物名单与别名线索",
    usage: "仅用于反查和扫漏；最终身份、出场与关系以用户提供原著为准。",
  })),
];

const writeJson = (fileName, value) =>
  writeFile(resolve(researchDir, fileName), `${JSON.stringify(value, null, 2)}\n`);
await writeJson("corpus-manifest.json", manifest);
await writeFile(
  resolve(researchDir, "chapter-ledger.jsonl"),
  `${chapterRows.map((row) => JSON.stringify(row)).join("\n")}\n`,
);
await writeJson("identity-ledger.json", identityLedger);
await writeJson("coverage-report.json", coverage);
await writeJson("source-ledger.json", sourceLedger);
await writeJson("manual-decisions.json", manualDecisions);

const uniqueHits = new Set(chapterRows.flatMap((row) => row.candidateCharacterIds));
console.log(
  `Prepared ${config.title}: 40 ${config.unitName}, ${candidates.length} candidates, ${uniqueHits.size} machine hits, ${auditedRows.length}/40 audited.`,
);
