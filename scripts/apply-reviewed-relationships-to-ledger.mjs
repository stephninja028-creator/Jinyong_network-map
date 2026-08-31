import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const book = args[args.indexOf("--book") + 1];
if (!['shendiao', 'yitian'].includes(book)) throw new Error('Use --book shendiao|yitian');
const root = resolve(import.meta.dirname, '..');
const dir = resolve(root, 'research', book);
const review = JSON.parse(await readFile(resolve(dir, 'relationship-review.json'), 'utf8'));
const accepted = review.candidates.filter((item) => item.review?.status === 'accepted');
if (!review.reviewedAt || accepted.some((item) => !item.review.evidenceRefs?.length)) {
  throw new Error(`${book} relationship review is incomplete`);
}
const decisionsPath = resolve(dir, 'manual-decisions.json');
const decisions = JSON.parse(await readFile(decisionsPath, 'utf8'));
const rows = (await readFile(resolve(dir, 'chapter-ledger.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
for (const chapter of Object.values(decisions.chapters)) chapter.relationshipChanges = [];
const byRef = new Map(rows.map((row) => [row.ref, decisions.chapters[String(row.unit)]]));
for (const [index, item] of accepted.entries()) {
  const r = item.review;
  const ref = r.evidenceRefs[0];
  const chapter = byRef.get(ref);
  if (!chapter) throw new Error(`Unknown evidence ref ${ref} for ${item.id}`);
  const reverse = r.direction === 'target-to-source';
  chapter.relationshipChanges.push({id:`rel-${book}-reviewed-${index + 1}`,source:reverse ? r.target : r.source,target:reverse ? r.source : r.target,category:r.category,label:r.label,direction:reverse ? 'source-to-target' : r.direction,evidence:{ref,note:r.note}});
}
await writeFile(decisionsPath, `${JSON.stringify(decisions, null, 2)}\n`);
console.log(`${book}: wrote ${accepted.length} reviewed relations to chapter ledger decisions`);
