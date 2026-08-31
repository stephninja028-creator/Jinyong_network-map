import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const getArg = (flag) => args[args.indexOf(flag) + 1];
const bookId = getArg("--book");
const corpusPath = getArg("--corpus");
if (!bookId || !corpusPath) throw new Error("--book and --corpus are required");

const root = resolve(import.meta.dirname, "..");
const researchDir = resolve(root, "research", bookId);
const manifest = JSON.parse(await readFile(resolve(researchDir, "corpus-manifest.json"), "utf8"));
const identities = JSON.parse(await readFile(resolve(researchDir, "identity-ledger.json"), "utf8")).candidates;
const rows = (await readFile(resolve(researchDir, "chapter-ledger.jsonl"), "utf8"))
  .trim().split("\n").map(JSON.parse);
const identityMap = new Map(identities.map((item) => [item.proposedId, item]));
const corpus = new TextDecoder(manifest.sourceEncoding.toLowerCase(), { fatal: true })
  .decode(await readFile(resolve(root, corpusPath))).replaceAll("\r\n", "\n");
const numeralPattern = "([一二三四五六七八九十百〇零]+)";
const headingPattern = new RegExp(
  bookId === "yitian"
    ? `^${numeralPattern}[ \\t　]+([^\\n]+)$`
    : `^第${numeralPattern}${manifest.unitName}[ \\t　]+([^\\n]+)$`,
  "gm",
);
const headings = [...corpus.matchAll(headingPattern)];
const lastHeading = headings.at(-1)?.index ?? 0;
const tailIndexes = ["\n附录", "\n后记", "\n跋"].map((mark) => corpus.indexOf(mark, lastHeading)).filter((index) => index > lastHeading);
const corpusEnd = tailIndexes.length ? Math.min(...tailIndexes) : corpus.length;
const chapters = headings.map((heading, index) => ({
  ref: `第${heading[1]}${manifest.unitName}`,
  text: corpus.slice(heading.index, headings[index + 1]?.index ?? corpusEnd),
}));

const surfacesFor = (id) => {
  const identity = identityMap.get(id);
  return [...new Set([identity?.canonicalName, ...(identity?.aliases ?? [])])]
    .filter((value) => value && value.length >= 2);
};
const containsAny = (text, surfaces) => surfaces.some((surface) => text.includes(surface));
const clean = (text) => text.replaceAll(/\s+/g, " ").trim();
const relationCandidates = rows.flatMap((row) => row.relationshipChanges);
const output = relationCandidates.map((relation) => {
  const sourceSurfaces = surfacesFor(relation.source);
  const targetSurfaces = surfacesFor(relation.target);
  const contexts = [];
  const cooccurrenceRefs = [];
  for (const chapter of chapters) {
    const hasSource = containsAny(chapter.text, sourceSurfaces);
    const hasTarget = containsAny(chapter.text, targetSurfaces);
    if (!hasSource || !hasTarget) continue;
    cooccurrenceRefs.push(chapter.ref);
    const sentences = chapter.text.split(/(?<=[。！？])/);
    for (let index = 0; index < sentences.length; index += 1) {
      const window = sentences.slice(Math.max(0, index - 1), index + 2).join("");
      if (!containsAny(window, sourceSurfaces) || !containsAny(window, targetSurfaces)) continue;
      const snippet = clean(window).slice(0, 420);
      if (snippet && !contexts.some((entry) => entry.text === snippet)) contexts.push({ ref: chapter.ref, text: snippet });
      if (contexts.length >= 8) break;
    }
    if (contexts.length >= 8) break;
  }
  return {
    id: relation.id,
    source: relation.source,
    sourceName: identityMap.get(relation.source)?.canonicalName ?? relation.source,
    target: relation.target,
    targetName: identityMap.get(relation.target)?.canonicalName ?? relation.target,
    proposedCategory: relation.category,
    proposedLabel: relation.label,
    oldEvidenceRef: relation.evidence?.ref,
    cooccurrenceRefs,
    contexts,
    review: { status: "pending", category: "", label: "", direction: "", confidence: 0, evidenceRefs: [], note: "" },
  };
});

await writeFile(resolve(researchDir, "relationship-review.json"), `${JSON.stringify({ bookId, generatedAt: new Date().toISOString(), candidates: output }, null, 2)}\n`);
console.log(`Prepared ${output.length} relationship candidates for ${bookId}; ${output.filter((item) => item.contexts.length).length} have same-window evidence.`);
