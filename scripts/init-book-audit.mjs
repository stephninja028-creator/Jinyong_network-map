import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, resolve } from "node:path";

const BOOK_IDS = new Set([
  "tianlong",
  "shediao",
  "shendiao",
  "xiaoao",
  "yitian",
  "ludingji",
  "feihuwaizhuan",
  "xueshanfeihu",
  "lianchengjue",
  "baimaxiaoxifeng",
  "shujianenchoulu",
  "xiakexing",
  "bixuejian",
  "yuanyangdao",
]);

const args = process.argv.slice(2);
const valueFor = (flag) => {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
};
const bookId = valueFor("--book");
const title = valueFor("--title");
const edition = valueFor("--edition") ?? "世纪新修版（待确认）";
const corpusPath = valueFor("--corpus");
const unitsValue = valueFor("--units");
const unitsTotal = unitsValue ? Number.parseInt(unitsValue, 10) : 0;
const unitName = valueFor("--unit-name") ?? "回";
const sourceEncoding = valueFor("--encoding") ?? "unknown";
const force = args.includes("--force");

if (!bookId || !BOOK_IDS.has(bookId) || !title) {
  console.error(
    "用法：npm run audit:init -- --book <book-id> --title <书名> [--edition <版本>] [--corpus <原著路径>] [--units <章节数>] [--unit-name <回|章|全文>] [--encoding <编码>] [--force]",
  );
  process.exit(1);
}
if (!Number.isInteger(unitsTotal) || unitsTotal < 0) {
  console.error("--units 必须是非负整数。");
  process.exit(1);
}
if (!unitName.trim() || unitName.length > 12 || /[\r\n]/.test(unitName)) {
  console.error("--unit-name 必须是 1–12 个字符且不能换行。");
  process.exit(1);
}
if (corpusPath && !existsSync(resolve(corpusPath))) {
  console.error(`找不到原著文件：${resolve(corpusPath)}`);
  process.exit(1);
}

const researchDir = resolve(process.cwd(), "research", bookId);
const protectedFiles = [
  "corpus-manifest.json",
  "chapter-ledger.jsonl",
  "identity-ledger.json",
  "coverage-report.json",
  "source-ledger.json",
  "manual-decisions.json",
];
if (!force && protectedFiles.some((file) => existsSync(resolve(researchDir, file)))) {
  console.error(`${researchDir} 已包含审计文件。为保护人工判断，默认不覆盖；确认后显式传入 --force。`);
  process.exit(1);
}

mkdirSync(researchDir, { recursive: true });
const corpusBuffer = corpusPath ? readFileSync(resolve(corpusPath)) : null;
const manifest = {
  work: title,
  creator: "金庸",
  edition,
  corpusAccess: corpusBuffer ? "user-supplied-full-text" : "awaiting-corpus",
  sourceFileName: corpusPath ? basename(corpusPath) : null,
  sourceFormat: corpusPath ? extname(corpusPath).slice(1).toLowerCase() || "unknown" : null,
  sourceEncoding: corpusBuffer ? sourceEncoding : null,
  sourceSha256: corpusBuffer ? createHash("sha256").update(corpusBuffer).digest("hex") : null,
  sourceBytes: corpusPath ? statSync(resolve(corpusPath)).size : null,
  rawTextStoredInRepository: false,
  unitName,
  unitsTotal,
  unitsAudited: 0,
  inclusionRule: "在所选版本正文中进入场景、具有行动/对白或可被独立区分的人物。",
  exclusionRule: "仅被引用而未进入场景的人物、不可区分人群及作者评论不计入出场分母。",
  generatedAt: new Date().toISOString(),
};
const chapterLedger = Array.from({ length: unitsTotal }, (_, index) => ({
  unit: index + 1,
  ref: unitsTotal === 1 && unitName === "全文" ? "全文" : `第${index + 1}${unitName}`,
  status: "pending",
  passes: {
    properName: false,
    titleRole: false,
    groupExpansion: false,
    alias: false,
    tail: false,
  },
  candidateCharacterIds: [],
  acceptedCharacterIds: [],
  mentionedOnlyIds: [],
  relationshipIds: [],
  evidenceNotes: [],
}));
const coverage = {
  status: corpusBuffer ? "in-progress" : "waiting",
  route: corpusBuffer ? "user-supplied-full-text" : "awaiting-corpus",
  target: 0.9,
  unitsTotal,
  unitsAudited: 0,
  chapterAuditCoverage: 0,
  seedCandidates: 0,
  discoveredAppeared: 0,
  includedAppeared: 0,
  mentionedOnly: 0,
  collectives: 0,
  unresolved: 0,
  verifiedCoverage: null,
  passAdditions: [],
  denominatorMethod: "逐回普查、别名合并、双源名单反查与两轮尾部扫漏。",
  notes: "完成全部章节审计与两轮饱和检查前，不声明覆盖率。",
};

const writeJson = (file, value) =>
  writeFileSync(resolve(researchDir, file), `${JSON.stringify(value, null, 2)}\n`, "utf8");
writeJson("corpus-manifest.json", manifest);
writeFileSync(
  resolve(researchDir, "chapter-ledger.jsonl"),
  chapterLedger.map((row) => JSON.stringify(row)).join("\n") + (chapterLedger.length ? "\n" : ""),
  "utf8",
);
writeJson("identity-ledger.json", { work: title, candidates: [], aliases: [], unresolved: [], exclusions: [] });
writeJson("coverage-report.json", coverage);
writeJson("source-ledger.json", {
  work: title,
  sources: corpusPath
    ? [{ id: "user-corpus", type: "user-supplied-full-text", title: basename(corpusPath), storedInRepository: false }]
    : [],
  requirements: ["补充至少两个独立公开人物来源，用于种子名单反查。"],
});
writeJson("manual-decisions.json", { work: title, decisions: [] });

console.log(`已初始化《${title}》审计目录：${researchDir}`);
console.log(corpusBuffer ? "已记录原著哈希，未复制原文。" : "当前等待原著文件，不能声明覆盖率。" );
