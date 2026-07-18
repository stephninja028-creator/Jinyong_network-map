import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const corpusPath = process.argv[2];
if (!corpusPath) {
  throw new Error("Usage: node scripts/extract-shediao-candidates.mjs <corpus.txt>");
}

const projectRoot = resolve(import.meta.dirname, "..");
const researchDir = resolve(projectRoot, "research/shediao");
const sourceBuffer = await readFile(corpusPath);
const sourceText = new TextDecoder("gb18030").decode(sourceBuffer).replaceAll("\r\n", "\n");
const sourceHash = createHash("sha256").update(sourceBuffer).digest("hex");
const manifest = JSON.parse(await readFile(resolve(researchDir, "corpus-manifest.json"), "utf8"));

if (sourceHash !== manifest.sourceSha256) {
  throw new Error("Corpus fingerprint differs from corpus-manifest.json");
}

const chapterPattern = /^第([一二三四五六七八九十百〇零]+)回[ \t　]+([^\n]+)$/gm;
const headings = [...sourceText.matchAll(chapterPattern)];
const chapters = headings.map((heading, index) => {
  const start = heading.index ?? 0;
  const appendixStart = sourceText.indexOf("附录一：", start);
  const end = headings[index + 1]?.index ?? (appendixStart > start ? appendixStart : sourceText.length);
  return { ref: `第${heading[1]}回`, text: sourceText.slice(start, end) };
});

const dataSource = await readFile(resolve(projectRoot, "src/data/shediao.ts"), "utf8");
const characterSection = dataSource.split("export const shediaoRelations")[0];
const identityLedger = JSON.parse(await readFile(resolve(researchDir, "identity-ledger.json"), "utf8"));
const candidates = identityLedger.candidates.map((entry) => {
  const marker = `id: "${entry.proposedId}"`;
  const start = characterSection.indexOf(marker);
  const next = characterSection.indexOf("\n  {\n    id:", start + marker.length);
  const objectText = characterSection.slice(start, next === -1 ? undefined : next);
  const aliasMatch = objectText.match(/\n\s*alias:\s*"([^"]+)"/);
  const aliases = aliasMatch
    ? aliasMatch[1].split(/[·、/（）()]/).map((alias) => alias.trim()).filter((alias) => alias.length >= 2)
    : [];
  return { id: entry.proposedId, name: entry.canonicalName, aliases };
});

const ledgerById = new Map(identityLedger.candidates.map((candidate) => [candidate.proposedId, candidate]));

const chapterRows = chapters.map((chapter, index) => {
  const hits = candidates.flatMap((candidate) => {
    const surfaces = [candidate.name, ...candidate.aliases];
    const matchedSurfaces = surfaces.filter((surface) => chapter.text.includes(surface));
    return matchedSurfaces.length ? [{ ...candidate, matchedSurfaces }] : [];
  });

  for (const hit of hits) {
    const entry = ledgerById.get(hit.id);
    if (!entry) continue;
    entry.aliases = [...new Set([...(entry.aliases ?? []), ...hit.aliases])];
    entry.appearanceRefs = [...new Set([...(entry.appearanceRefs ?? []), chapter.ref])];
    entry.status = "machine-candidate";
    entry.decisionReason = "正文中命中姓名或既有别名；仍需人工判断为实际出场或仅被提及。";
  }

  return {
    unit: index + 1,
    ref: chapter.ref,
    title: headings[index][2].trim(),
    status: "candidate-extracted",
    characterCount: hits.length,
    characterIds: hits.map((hit) => hit.id),
    surfaceHits: Object.fromEntries(hits.map((hit) => [hit.id, hit.matchedSurfaces])),
    unresolvedMentions: [],
    relationshipChanges: [],
    textFingerprint: createHash("sha256").update(chapter.text).digest("hex"),
    textLength: chapter.text.length,
    notes: "机器候选提取完成；未计入人工审计完成数。",
  };
});

identityLedger.status = "machine-candidates-extracted";
await writeFile(
  resolve(researchDir, "chapter-ledger.jsonl"),
  `${chapterRows.map((row) => JSON.stringify(row)).join("\n")}\n`,
);
await writeFile(resolve(researchDir, "identity-ledger.json"), `${JSON.stringify(identityLedger, null, 2)}\n`);

const uniqueHits = new Set(chapterRows.flatMap((row) => row.characterIds));
console.log(`Extracted ${uniqueHits.size}/${candidates.length} seeded characters across ${chapters.length} chapters.`);
