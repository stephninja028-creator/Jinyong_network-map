import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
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
    characterCount: 0,
    characterIds: [],
    unresolvedMentions: [],
    relationshipChanges: [],
    textFingerprint: createHash("sha256").update(chapterText).digest("hex"),
    textLength: chapterText.length,
    notes: "",
  };
});

const dataSource = await readFile(resolve(projectRoot, "src/data/shediao.ts"), "utf8");
const characterSection = dataSource.split("export const shediaoRelations")[0];
const seedPattern = /id:\s*"([^"]+)"\s*,\s*\n\s*name:\s*"([^"]+)"/g;
const seedCandidates = [...characterSection.matchAll(seedPattern)].map((match) => ({
  observedName: match[2],
  proposedId: match[1],
  canonicalName: match[2],
  aliases: [],
  source: "existing-app-data",
  status: "unreviewed",
  decisionReason: "待逐回核验出场、别名与作品范围。",
  appearanceRefs: [],
}));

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
  unitsTotal: 40,
  unitsAudited: 0,
  seedCandidates: seedCandidates.length,
  discoveredAppeared: 0,
  includedAppeared: 0,
  mentionedOnly: 0,
  unresolved: 0,
  passAdditions: [],
  denominatorMethod: "逐回普查、别名合并、现有名单反查与两轮尾部扫漏。",
  notes: "完成 40 回审计与两轮饱和检查前，不声明覆盖率。",
};

await mkdir(outputDir, { recursive: true });
await writeFile(resolve(outputDir, "corpus-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(resolve(outputDir, "chapter-ledger.jsonl"), `${chapterLedger.map((row) => JSON.stringify(row)).join("\n")}\n`);
await writeFile(resolve(outputDir, "identity-ledger.json"), `${JSON.stringify(identityLedger, null, 2)}\n`);
await writeFile(resolve(outputDir, "coverage-report.json"), `${JSON.stringify(coverageReport, null, 2)}\n`);

console.log(`Prepared ${chapterLedger.length} chapters and ${seedCandidates.length} seed candidates.`);
