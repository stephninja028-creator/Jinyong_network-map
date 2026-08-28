import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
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
const manualDecisions = JSON.parse(
  await readFile(resolve(researchDir, "manual-decisions.json"), "utf8"),
);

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

const dataDir = resolve(projectRoot, "src/data");
const dataSources = await Promise.all(
  (await readdir(dataDir))
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .map((file) => readFile(resolve(dataDir, file), "utf8")),
);
const characterSection = dataSources.join("\n");
const identityLedger = JSON.parse(await readFile(resolve(researchDir, "identity-ledger.json"), "utf8"));

// Manual chapter audits may discover people that were absent from the app's seed data.
// Add them to the durable ledger before matching and chapter-row validation.
const existingIdentityIds = new Set(
  identityLedger.candidates.map((candidate) => candidate.proposedId),
);
for (const [id, decision] of Object.entries(manualDecisions.identities)) {
  if (existingIdentityIds.has(id)) continue;
  if (!decision.canonicalName) {
    throw new Error(`Manual identity ${id} is missing canonicalName`);
  }
  identityLedger.candidates.push({
    observedName: decision.observedName ?? decision.canonicalName,
    proposedId: id,
    canonicalName: decision.canonicalName,
    aliases: decision.aliases ?? [],
    source: "manual-chapter-review",
    status: "unreviewed",
    entityKind: decision.entityKind ?? "named-person",
    presence: decision.presence ?? "unresolved",
    likelyCluster: decision.likelyCluster ?? "",
    decisionReason: decision.decisionReason ?? "人工章节审计新发现，等待归类。",
    appearanceRefs: decision.appearanceRefs ?? [],
    evidence: decision.evidence ?? [],
  });
  existingIdentityIds.add(id);
}
const candidates = identityLedger.candidates.map((entry) => {
  const marker = `id: "${entry.proposedId}"`;
  const start = characterSection.indexOf(marker);
  const next = start === -1
    ? -1
    : characterSection.indexOf("\n  {\n    id:", start + marker.length);
  const objectText = start === -1
    ? ""
    : characterSection.slice(start, next === -1 ? undefined : next);
  const aliasMatch = objectText.match(/\n\s*alias:\s*"([^"]+)"/);
  const aliases = aliasMatch
    ? aliasMatch[1].split(/[·、/（）()]/).map((alias) => alias.trim()).filter((alias) => alias.length >= 2)
    : [];
  const manualAliases = manualDecisions.identities[entry.proposedId]?.aliases ?? [];
  return {
    id: entry.proposedId,
    name: entry.canonicalName,
    aliases: [...new Set([...aliases, ...manualAliases])],
  };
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

  const machineRow = {
    unit: index + 1,
    ref: chapter.ref,
    title: headings[index][2].trim(),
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
    surfaceHits: Object.fromEntries(hits.map((hit) => [hit.id, hit.matchedSurfaces])),
    acceptedCharacterIds: [],
    mentionedOnlyIds: [],
    collectiveIds: [],
    excludedCandidates: [],
    unresolvedMentions: [],
    relationshipChanges: [],
    evidenceNotes: [],
    textFingerprint: createHash("sha256").update(chapter.text).digest("hex"),
    textLength: chapter.text.length,
    notes: "机器候选提取完成；未计入人工审计完成数。",
  };
  const manualDecision = manualDecisions.chapters[String(index + 1)] ?? {};
  return {
    ...machineRow,
    ...manualDecision,
    passes: {
      ...machineRow.passes,
      ...(manualDecision.passes ?? {}),
    },
  };
});

for (const [id, decision] of Object.entries(manualDecisions.identities)) {
  const entry = ledgerById.get(id);
  if (!entry) continue;
  const normalizedDecision = { ...decision };
  if (
    !normalizedDecision.evidence
    && normalizedDecision.appearanceRefs?.length
    && normalizedDecision.decisionReason
  ) {
    const kind = normalizedDecision.presence === "mentioned-only" ? "mentioned" : "appears";
    normalizedDecision.evidence = normalizedDecision.appearanceRefs.map((ref) => ({
      ref,
      kind,
      note: normalizedDecision.decisionReason,
    }));
  }
  Object.assign(entry, normalizedDecision);
}

for (const row of chapterRows) {
  for (const id of row.acceptedCharacterIds) {
    const entry = ledgerById.get(id);
    if (!entry) continue;
    entry.status = "accepted";
    entry.presence = "appeared";
    entry.appearanceRefs = [...new Set([...(entry.appearanceRefs ?? []), row.ref])];
    if (!manualDecisions.identities[id]?.decisionReason) {
      entry.decisionReason = "已在人工复核章节确认实际进入场景。";
    }
  }
}

await writeFile(
  resolve(researchDir, "chapter-ledger.jsonl"),
  `${chapterRows.map((row) => JSON.stringify(row)).join("\n")}\n`,
);
const coverage = JSON.parse(
  await readFile(resolve(researchDir, "coverage-report.json"), "utf8"),
);
const isFullyAudited = (row) =>
  row.status === "audited" && Object.values(row.passes).every(Boolean);
coverage.unitsAudited = chapterRows.filter(isFullyAudited).length;
coverage.chapterAuditCoverage = coverage.unitsAudited / coverage.unitsTotal;
coverage.unitsInManualReview = chapterRows.filter(
  (row) => row.status === "manual-review",
).length;
coverage.candidatesTotal = identityLedger.candidates.length;
const acceptedAppeared = identityLedger.candidates.filter(
  (candidate) => candidate.status === "accepted" && candidate.presence === "appeared",
).length;
const terminalStatuses = new Set([
  "accepted",
  "merged",
  "mentioned-only",
  "collective",
  "excluded",
]);
coverage.discoveredAppeared = acceptedAppeared;
coverage.includedAppeared = acceptedAppeared;
coverage.mentionedOnly = identityLedger.candidates.filter(
  (candidate) => candidate.status === "mentioned-only",
).length;
coverage.collectives = identityLedger.candidates.filter(
  (candidate) => candidate.status === "collective",
).length;
coverage.unresolved = identityLedger.candidates.filter(
  (candidate) => !terminalStatuses.has(candidate.status),
).length + identityLedger.unresolved.length;
const sweeps = manualDecisions.sweeps ?? [];
coverage.sweepDetails = sweeps;
coverage.passAdditions = sweeps.map((sweep) => sweep.addedAppeared);
const finalSaturationSweeps = sweeps.slice(-2);
const hasTwoSaturatedSweeps = finalSaturationSweeps.length === 2
  && finalSaturationSweeps.every(
    (sweep) => sweep.saturated === true && sweep.additionRate < 0.01,
  );
const auditIsVerified = coverage.unitsAudited === coverage.unitsTotal
  && coverage.unresolved === 0
  && hasTwoSaturatedSweeps;
coverage.status = auditIsVerified ? "verified" : "in-progress";
coverage.verifiedCoverage = auditIsVerified && coverage.discoveredAppeared > 0
  ? coverage.includedAppeared / coverage.discoveredAppeared
  : null;
coverage.notes = auditIsVerified
  ? "40回五轮审计完成；公开索引反查和称谓角色复扫后，又连续两轮饱和检查无新增实际出场人物。"
  : "完成40回审计与两轮连续低于1%的饱和检查前，不声明覆盖率。";
identityLedger.status = auditIsVerified
  ? "verified"
  : Object.keys(manualDecisions.identities).length
    ? "manual-review-in-progress"
    : "machine-candidates-extracted";
await writeFile(
  resolve(researchDir, "identity-ledger.json"),
  `${JSON.stringify(identityLedger, null, 2)}\n`,
);
await writeFile(
  resolve(researchDir, "coverage-report.json"),
  `${JSON.stringify(coverage, null, 2)}\n`,
);
manifest.unitsAudited = coverage.unitsAudited;
await writeFile(
  resolve(researchDir, "corpus-manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);

const uniqueHits = new Set(chapterRows.flatMap((row) => row.candidateCharacterIds));
console.log(`Extracted ${uniqueHits.size}/${candidates.length} seeded characters across ${chapters.length} chapters.`);
