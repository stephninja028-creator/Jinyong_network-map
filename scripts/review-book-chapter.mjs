import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const valueFor = (flag) => {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
};
const bookId = valueFor("--book");
const corpusPath = valueFor("--corpus");
const unit = Number(valueFor("--unit"));
const fullText = args.includes("--full");
if (!bookId || !corpusPath || !Number.isInteger(unit) || unit < 1 || unit > 40) {
  throw new Error("Usage: node scripts/review-book-chapter.mjs --book <id> --corpus <txt> --unit <1-40>");
}

const projectRoot = resolve(import.meta.dirname, "..");
const manifest = JSON.parse(
  await readFile(resolve(projectRoot, "research", bookId, "corpus-manifest.json"), "utf8"),
);
const rows = (await readFile(resolve(projectRoot, "research", bookId, "chapter-ledger.jsonl"), "utf8"))
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const identities = JSON.parse(
  await readFile(resolve(projectRoot, "research", bookId, "identity-ledger.json"), "utf8"),
).candidates;
const identityMap = new Map(identities.map((candidate) => [candidate.proposedId, candidate]));
const sourceText = new TextDecoder(manifest.sourceEncoding.toLowerCase(), { fatal: true })
  .decode(await readFile(resolve(projectRoot, corpusPath)))
  .replaceAll("\r\n", "\n");
const numeralPattern = "([一二三四五六七八九十百〇零]+)";
const headingPattern = new RegExp(
  bookId === "yitian"
    ? `^${numeralPattern}[ \\t　]+([^\\n]+)$`
    : `^第${numeralPattern}${manifest.unitName}[ \\t　]+([^\\n]+)$`,
  "gm",
);
const headings = [...sourceText.matchAll(headingPattern)];
const start = headings[unit - 1]?.index;
const lastHeadingStart = headings.at(-1)?.index ?? 0;
const corpusEndCandidates = [
  sourceText.indexOf("\n附录", lastHeadingStart),
  sourceText.indexOf("\n后记", lastHeadingStart),
  sourceText.indexOf("\n跋", lastHeadingStart),
].filter((index) => index > lastHeadingStart);
const corpusEnd = corpusEndCandidates.length ? Math.min(...corpusEndCandidates) : sourceText.length;
const end = headings[unit]?.index ?? corpusEnd;
if (start === undefined) throw new Error(`Unit ${unit} not found`);
const chapterText = sourceText.slice(start, end);
const row = rows[unit - 1];

if (fullText) {
  console.log(chapterText);
  process.exit(0);
}

console.log(`${row.ref} ${row.title} | ${chapterText.length} chars | ${row.candidateCount} candidates`);
for (const id of row.candidateCharacterIds) {
  const candidate = identityMap.get(id);
  const surfaces = row.surfaceHits[id] ?? [candidate?.canonicalName].filter(Boolean);
  const surface = surfaces[0];
  const index = chapterText.indexOf(surface);
  const contextStart = Math.max(0, index - 70);
  const contextEnd = Math.min(chapterText.length, index + surface.length + 100);
  console.log(`\n[${id}] ${candidate?.canonicalName ?? id} | ${surfaces.join(" / ")}`);
  console.log(chapterText.slice(contextStart, contextEnd).replaceAll("\n", " "));
}

const discoveryPattern = /[^\n。！？]{0,55}(?:姓.{0,3}名|名叫|叫作|自称|人称|外号|法名|道号|俗家姓)[^\n。！？]{0,90}[。！？]/g;
console.log("\n=== Identity discovery phrases ===");
for (const phrase of chapterText.match(discoveryPattern) ?? []) console.log(phrase.trim());

const speakerPattern = /([^\n。！？“”：；，]{1,14})(?:说道|问道|答道|叫道|喝道|骂道|笑道|叹道|道)：/g;
const speakerCounts = new Map();
for (const match of chapterText.matchAll(speakerPattern)) {
  const label = match[1].trim().replace(/^[　\s]+/, "");
  if (!label || label.length > 14) continue;
  speakerCounts.set(label, (speakerCounts.get(label) ?? 0) + 1);
}
console.log("\n=== Speaker and role labels ===");
for (const [label, count] of [...speakerCounts.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`${count}\t${label}`);
}

console.log("\n=== Final 900 characters ===");
console.log(chapterText.slice(-900));
