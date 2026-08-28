import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

const corpusPath = process.argv[2];
if (!corpusPath) {
  throw new Error("Usage: node scripts/build-shediao-audit.mjs <corpus.txt>");
}

const projectRoot = resolve(import.meta.dirname, "..");
const outputDir = resolve(projectRoot, "research/shediao");
const sourceBuffer = await readFile(corpusPath);
const sourceText = new TextDecoder("gb18030").decode(sourceBuffer).replaceAll("\r\n", "\n");
const sourceHash = createHash("sha256").update(sourceBuffer).digest("hex");

const chapterPattern = /^第([一二三四五六七八九十百〇零]+)回[ \t　]+([^\n]+)$/gm;
const matches = [...sourceText.matchAll(chapterPattern)];
if (matches.length !== 40) {
  throw new Error(`Expected 40 chapters, found ${matches.length}`);
}

const chapterLedger = matches.map((match, index) => {
  const start = match.index ?? 0;
  const end = matches[index + 1]?.index ?? sourceText.indexOf("附录一：", start);
  const chapterText = sourceText.slice(start, end > start ? end : undefined);
  return {
    unit: index + 1,
    ref: `第${match[1]}回`,
    title: match[2].trim(),
    status: "pending",
    passes: {
      properName: false,
      titleRole: false,
      groupExpansion: false,
      alias: false,
      tail: false,
    },
    candidateCount: 0,
    candidateCharacterIds: [],
    surfaceHits: {},
    acceptedCharacterIds: [],
    mentionedOnlyIds: [],
    collectiveIds: [],
    excludedCandidates: [],
    unresolvedMentions: [],
    relationshipChanges: [],
    evidenceNotes: [],
    textFingerprint: createHash("sha256").update(chapterText).digest("hex"),
    textLength: chapterText.length,
    notes: "",
  };
});

const seedPattern = /id:\s*"([^"]+)"\s*,\s*\n\s*name:\s*"([^"]+)"/g;
const dataDir = resolve(projectRoot, "src/data");
const dataFiles = (await readdir(dataDir)).filter(
  (file) => file.endsWith(".ts") && !file.endsWith(".test.ts"),
);
const seedCandidateMap = new Map();
for (const file of dataFiles) {
  const dataSource = await readFile(resolve(dataDir, file), "utf8");
  const matches = [...dataSource.matchAll(seedPattern)];
  for (const [index, match] of matches.entries()) {
    const start = match.index ?? 0;
    const end = matches[index + 1]?.index ?? dataSource.indexOf("Relations", start);
    const objectText = dataSource.slice(start, end > start ? end : undefined);
    const belongsToShediao =
      file === "shediao.ts" || /books:\s*\[[^\]]*"shediao"/.test(objectText);
    if (!belongsToShediao || seedCandidateMap.has(match[1])) continue;
    seedCandidateMap.set(match[1], {
      observedName: match[2],
      proposedId: match[1],
      canonicalName: match[2],
      aliases: [],
      source: `existing-app-data:${file}`,
      status: "unreviewed",
      entityKind: "named-person",
      presence: "unresolved",
      likelyCluster: "",
      decisionReason: "待逐回核验出场、别名与作品范围。",
      appearanceRefs: [],
      evidence: [],
    });
  }
}
const seedCandidates = [...seedCandidateMap.values()];

const manifest = {
  work: "射雕英雄传",
  creator: "金庸",
  edition: "2002年第三次修订文本（世纪新修版体系，以文件内新序为准）",
  corpusAccess: "user-supplied-full-text",
  sourceFileName: basename(corpusPath),
  sourceEncoding: "GB18030",
  sourceSha256: sourceHash,
  sourceBytes: sourceBuffer.length,
  rawTextStoredInRepository: false,
  unitName: "回",
  unitsTotal: 40,
  unitsAudited: 0,
  appendices: ["成吉思汗家族", "关于全真教"],
  inclusionRule: "在所选版本正文中进入场景、具有行动/对白或可被独立区分的人物。",
  exclusionRule: "仅被引用而未进入场景的人物、不可区分人群及作者评论不计入出场分母。",
  generatedAt: new Date().toISOString(),
};

const identityLedger = {
  status: "seeded",
  candidates: seedCandidates,
  unresolved: [],
  merges: [],
  exclusions: [],
};

const coverageReport = {
  status: "in-progress",
  route: "user-supplied-full-text",
  target: 0.9,
  unitsTotal: 40,
  unitsAudited: 0,
  chapterAuditCoverage: 0,
  seedCandidates: seedCandidates.length,
  candidatesTotal: seedCandidates.length,
  discoveredAppeared: 0,
  includedAppeared: 0,
  mentionedOnly: 0,
  collectives: 0,
  unresolved: 0,
  verifiedCoverage: null,
  passAdditions: [],
  denominatorMethod: "逐回普查、别名合并、现有名单反查与两轮尾部扫漏。",
  notes: "完成 40 回审计与两轮饱和检查前，不声明覆盖率。",
};

const sourceLedger = [
  {
    id: "user-corpus-2002-third-revision",
    title: "《射雕英雄传》用户提供全文",
    type: "user-supplied-full-text",
    fingerprint: sourceHash,
    scope: "正文第一回至第四十回",
    usage: "逐回人物普查、身份归并、关系与经历核验。",
    rawTextStoredInRepository: false,
  },
  {
    id: "existing-app-seed",
    title: "江湖谱既有人物数据",
    type: "internal-seed-list",
    scope: `${seedCandidates.length} 位候选人物`,
    usage: "仅作为反向检索种子，不作为完整度或正确性证明。",
  },
  {
    id: "wikipedia-shediao-character-list",
    title: "维基百科：射雕英雄传角色列表",
    type: "public-character-index",
    url: "https://zh.wikipedia.org/wiki/%E5%B0%84%E9%B5%B0%E8%8B%B1%E9%9B%84%E5%82%B3%E8%A7%92%E8%89%B2%E5%88%97%E8%A1%A8",
    scope: "小说人物分组与别名种子",
    usage: "仅用于反查遗漏候选；所有人物仍须回到指定版本原文核验。",
  },
  {
    id: "baike-shediao-novel-entry",
    title: "快懂百科：射雕英雄传（金庸小说）",
    type: "public-character-index",
    url: "https://www.baike.com/wikiid/7153537647264153637",
    scope: "小说条目中的人物、师承与称谓候选",
    usage: "仅用于第二来源反查；人物仍须回到指定版本原文核验，不作为版本、出场或关系证据。",
  },
];

await mkdir(outputDir, { recursive: true });
await writeFile(resolve(outputDir, "corpus-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(resolve(outputDir, "chapter-ledger.jsonl"), `${chapterLedger.map((row) => JSON.stringify(row)).join("\n")}\n`);
await writeFile(resolve(outputDir, "identity-ledger.json"), `${JSON.stringify(identityLedger, null, 2)}\n`);
await writeFile(resolve(outputDir, "coverage-report.json"), `${JSON.stringify(coverageReport, null, 2)}\n`);
await writeFile(resolve(outputDir, "source-ledger.json"), `${JSON.stringify(sourceLedger, null, 2)}\n`);

console.log(`Prepared ${chapterLedger.length} chapters and ${seedCandidates.length} seed candidates.`);
