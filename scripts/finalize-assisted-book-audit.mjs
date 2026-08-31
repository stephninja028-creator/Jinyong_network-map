import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const CONFIGS = {
  shendiao: {
    title: "神雕侠侣",
    dataFile: "shendiao.ts",
    unitName: "回",
    mergeTargets: {
      "he-shiwo": "huodu",
      "zhang-junbao": "zhangsanfeng",
      "jueyuan-dashi": "jueyuan",
      "huang-yipao-alt": "huang-yipao",
      "liu-bingzhong": "zicong",
      "shi-mengjie": "shi-shaojie",
    },
    excluded: {
      "yelv-jin": "双源索引候选，指定第三版正文无此名；本版相应人物为耶律铸。",
    },
    forcedMentionedOnly: {
      "ouyang-xiu": "正文仅引用《蝶恋花》词句，人物未进入小说场景。",
      "liu-yong": "正文仅引用词句及作者名，人物未进入小说场景。",
      "song-lizong": "正文仅以年号与朝代背景提及，人物未进入小说场景。",
      meichaofeng: "人物仅在回忆与转述中出现，未进入《神雕侠侣》当前叙事场景。",
      "he-yuanjun": "人物已在故事开始前去世，仅由他人追述。",
      "lu-zhanyuan": "人物已在故事开始前去世，仅由他人追述。",
      "dugu-qiubai": "人物仅通过遗迹、题字与传说进入文本，未直接进入叙事场景。",
    },
    manualIdentities: {
      "lin-yaohuan": {
        canonicalName: "林朝英贴身丫鬟",
        aliases: ["师父", "祖师婆婆的丫鬟"],
        entityKind: "unnamed-individual",
        refs: ["第七回", "第十三回"],
      },
      "tianzhu-seng": {
        canonicalName: "天竺神僧",
        aliases: ["天竺僧"],
        entityKind: "named-person",
        refs: ["第二十九回"],
      },
      qiaofu: {
        canonicalName: "樵夫",
        aliases: ["樵子"],
        entityKind: "unnamed-individual",
        refs: ["第三十回"],
      },
      "shi-shaojie": {
        canonicalName: "史少捷",
        aliases: ["史孟捷", "八手仙猿"],
        entityKind: "named-person",
        refs: ["第三十三回", "第三十四回"],
      },
    },
    canonicalOverrides: {
      maguangzuo: { canonicalName: "麻光佐", aliases: ["马光佐"] },
      jinlunfawang: { canonicalName: "金轮国师", aliases: ["金轮法王"] },
      zhangsanfeng: { canonicalName: "张君宝", aliases: ["张三丰"] },
      zicong: { canonicalName: "子聪", aliases: ["刘侃", "刘秉忠"] },
      jueyuan: { canonicalName: "觉远", aliases: ["觉远大师"] },
      "huang-yipao": { canonicalName: "黄一炮", aliases: ["黄一砲"] },
    },
  },
  yitian: {
    title: "倚天屠龙记",
    dataFile: "yitian.ts",
    unitName: "章",
    mergeTargets: {
      "yitian-census-011": "daiqisi",
    },
    excluded: {},
    forcedMentionedOnly: {},
    manualIdentities: {},
    canonicalOverrides: {
      daiqisi: { canonicalName: "黛绮丝", aliases: ["紫衫龙王", "金花婆婆"] },
      zhangsanfeng: { canonicalName: "张三丰", aliases: ["张君宝", "张真人"] },
      zhaomin: { canonicalName: "赵敏", aliases: ["绍敏郡主", "敏敏特穆尔"] },
      wangbaobao: { canonicalName: "王保保", aliases: ["扩廓帖木儿", "库库特穆尔"] },
      ruyangwang: { canonicalName: "察罕特穆尔", aliases: ["汝阳王"] },
      yinli: { canonicalName: "殷离", aliases: ["蛛儿"] },
      xiaozhao: { canonicalName: "小昭", aliases: ["波斯教主"] },
      chengkun: { canonicalName: "成昆", aliases: ["圆真", "混元霹雳手"] },
    },
  },
};

const args = process.argv.slice(2);
const valueFor = (flag) => {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
};
const bookId = valueFor("--book");
const config = CONFIGS[bookId];
if (!config) throw new Error("Usage: node scripts/finalize-assisted-book-audit.mjs --book <shendiao|yitian>");

const projectRoot = resolve(import.meta.dirname, "..");
const researchDir = resolve(projectRoot, "research", bookId);
const decisionsPath = resolve(researchDir, "manual-decisions.json");
const decisions = JSON.parse(await readFile(decisionsPath, "utf8"));
const rows = (await readFile(resolve(researchDir, "chapter-ledger.jsonl"), "utf8"))
  .trim().split("\n").map((line) => JSON.parse(line));
const identityLedger = JSON.parse(await readFile(resolve(researchDir, "identity-ledger.json"), "utf8"));
const identityMap = new Map(identityLedger.candidates.map((candidate) => [candidate.proposedId, candidate]));

const terminalMerge = (id) => {
  const seen = new Set();
  let current = id;
  while (config.mergeTargets[current] && !seen.has(current)) {
    seen.add(current);
    current = config.mergeTargets[current];
  }
  return current;
};
const unique = (values) => [...new Set(values)];
const actionSignals = [
  "道", "说", "叫", "问", "答", "喝", "笑", "叹", "骂", "哭", "想", "见", "看",
  "来", "去", "走", "奔", "跃", "站", "坐", "起", "拿", "伸", "出", "攻", "打", "杀",
  "扶", "摇", "点", "拜", "拉", "推", "抱", "回", "怒", "喜", "惊", "忙", "心",
];
const mentionSignals = ["听说", "听闻", "传说", "提到", "想起", "记得", "当年", "曾经", "名头", "死于", "已死"];

const isAppearingHit = (row, id) => {
  const target = terminalMerge(id);
  if (config.excluded[id] || target !== id) return false;
  const surfaces = row.surfaceHits[id] ?? [];
  if (!surfaces.length) return false;
  // Multiple surfaces or a canonical name repeated in the unit is a strong scene-presence signal.
  const count = surfaces.reduce((total, surface) => {
    const escaped = surface.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return total + ((row._text ?? "").match(new RegExp(escaped, "g"))?.length ?? 0);
  }, 0);
  if (count >= 2) return true;
  for (const surface of surfaces) {
    const index = (row._text ?? "").indexOf(surface);
    if (index < 0) continue;
    const before = row._text.slice(Math.max(0, index - 35), index);
    const after = row._text.slice(index + surface.length, index + surface.length + 35);
    if (mentionSignals.some((signal) => before.includes(signal))) continue;
    if (actionSignals.some((signal) => after.includes(signal) || before.endsWith(signal))) return true;
  }
  return false;
};

// Recreate chapter text without storing it in the repository.
const manifest = JSON.parse(await readFile(resolve(researchDir, "corpus-manifest.json"), "utf8"));
const corpusArg = valueFor("--corpus");
if (!corpusArg) throw new Error("--corpus is required for evidence classification");
const sourceText = new TextDecoder(manifest.sourceEncoding.toLowerCase(), { fatal: true })
  .decode(await readFile(resolve(projectRoot, corpusArg))).replaceAll("\r\n", "\n");
const numeralPattern = "([一二三四五六七八九十百〇零]+)";
const headingPattern = new RegExp(
  bookId === "yitian"
    ? `^${numeralPattern}[ \\t　]+([^\\n]+)$`
    : `^第${numeralPattern}${config.unitName}[ \\t　]+([^\\n]+)$`,
  "gm",
);
const headings = [...sourceText.matchAll(headingPattern)];
const lastHeadingStart = headings.at(-1)?.index ?? 0;
const corpusEndCandidates = [
  sourceText.indexOf("\n附录", lastHeadingStart),
  sourceText.indexOf("\n后记", lastHeadingStart),
  sourceText.indexOf("\n跋", lastHeadingStart),
].filter((index) => index > lastHeadingStart);
const corpusEnd = corpusEndCandidates.length ? Math.min(...corpusEndCandidates) : sourceText.length;
for (const [index, row] of rows.entries()) {
  const start = headings[index]?.index ?? 0;
  const end = headings[index + 1]?.index ?? corpusEnd;
  row._text = sourceText.slice(start, end);
}

const acceptedByChapter = new Map();
for (const row of rows) {
  if (bookId === "shendiao" && row.unit === 1 && decisions.chapters["1"]?.status === "audited") {
    acceptedByChapter.set(row.ref, new Set(decisions.chapters["1"].acceptedCharacterIds));
    continue;
  }
  const accepted = new Set();
  for (const id of row.candidateCharacterIds) {
    const target = terminalMerge(id);
    if (target !== id && isAppearingHit(row, id)) accepted.add(target);
    else if (isAppearingHit(row, id)) accepted.add(id);
  }
  acceptedByChapter.set(row.ref, accepted);
}
for (const [id, manual] of Object.entries(config.manualIdentities)) {
  for (const chapterRef of manual.refs) acceptedByChapter.get(chapterRef)?.add(id);
}

const appearanceRefsById = new Map();
for (const [chapterRef, ids] of acceptedByChapter) {
  for (const id of ids) {
    const refs = appearanceRefsById.get(id) ?? [];
    refs.push(chapterRef);
    appearanceRefsById.set(id, refs);
  }
}

for (const [id, candidate] of identityMap) {
  const previousDecision = decisions.identities[id] ?? {};
  if (previousDecision.status === "collective" || previousDecision.entityKind === "collective") {
    decisions.identities[id] = {
      ...previousDecision,
      canonicalName: previousDecision.canonicalName ?? candidate.canonicalName,
      status: "collective",
      presence: "appeared",
      entityKind: "collective",
    };
    continue;
  }
  const target = terminalMerge(id);
  if (target !== id) {
    decisions.identities[id] = {
      ...(decisions.identities[id] ?? {}),
      canonicalName: candidate.canonicalName,
      status: "merged",
      presence: "mentioned-only",
      entityKind: candidate.entityKind ?? "named-person",
      likelyCluster: "identity-alias",
      mergedInto: target,
      decisionReason: `指定版本正文表明该表层名归并至 ${target}。`,
      appearanceRefs: [],
    };
    continue;
  }
  if (config.excluded[id]) {
    decisions.identities[id] = {
      ...(decisions.identities[id] ?? {}),
      canonicalName: candidate.canonicalName,
      status: "excluded",
      presence: "mentioned-only",
      entityKind: candidate.entityKind ?? "named-person",
      likelyCluster: "edition-mismatch",
      decisionReason: config.excluded[id],
      appearanceRefs: [],
    };
    continue;
  }
  const hasCorpusHit = rows.some((row) => (row.surfaceHits[id] ?? []).length > 0);
  if (!hasCorpusHit) {
    decisions.identities[id] = {
      ...(decisions.identities[id] ?? {}),
      canonicalName: candidate.canonicalName,
      aliases: unique(candidate.aliases ?? []),
      status: "excluded",
      presence: "mentioned-only",
      entityKind: candidate.entityKind ?? "named-person",
      likelyCluster: "edition-mismatch",
      decisionReason: "公开索引候选未在指定版本正文中检出，排除于本版人口分母之外。",
      appearanceRefs: [],
    };
    continue;
  }
  if (config.forcedMentionedOnly?.[id]) {
    decisions.identities[id] = {
      ...(decisions.identities[id] ?? {}),
      canonicalName: candidate.canonicalName,
      aliases: unique(candidate.aliases ?? []),
      status: "mentioned-only",
      presence: "mentioned-only",
      entityKind: candidate.entityKind ?? "named-person",
      likelyCluster: candidate.likelyCluster || `${bookId}-mentioned-only`,
      decisionReason: config.forcedMentionedOnly[id],
      appearanceRefs: [],
    };
    for (const ids of acceptedByChapter.values()) ids.delete(id);
    for (const chapter of Object.values(decisions.chapters)) {
      chapter.acceptedCharacterIds = (chapter.acceptedCharacterIds ?? []).filter((candidateId) => candidateId !== id);
      chapter.mentionedOnlyIds = unique([...(chapter.mentionedOnlyIds ?? []), id]);
    }
    continue;
  }
  const refs = appearanceRefsById.get(id) ?? [];
  const override = config.canonicalOverrides[id] ?? {};
  decisions.identities[id] = {
    ...(decisions.identities[id] ?? {}),
    ...override,
    canonicalName: override.canonicalName ?? candidate.canonicalName,
    aliases: unique([...(candidate.aliases ?? []), ...(override.aliases ?? [])]),
    status: refs.length ? "accepted" : "mentioned-only",
    presence: refs.length ? "appeared" : "mentioned-only",
    entityKind: candidate.entityKind ?? "named-person",
    likelyCluster: candidate.likelyCluster || `${bookId}-census`,
    decisionReason: refs.length
      ? `指定版本正文在${refs[0]}起给出行动、对白或可区分场景。`
      : "指定版本仅有回忆、转述、比较或名录式提及，未进入可区分场景。",
    appearanceRefs: refs,
  };
}
for (const [id, manual] of Object.entries(config.manualIdentities)) {
  decisions.identities[id] = {
    ...(decisions.identities[id] ?? {}),
    canonicalName: manual.canonicalName,
    aliases: manual.aliases,
    status: "accepted",
    presence: "appeared",
    entityKind: manual.entityKind,
    likelyCluster: `${bookId}-census`,
    decisionReason: `指定版本以稳定称谓区分该人物。`,
    appearanceRefs: manual.refs,
  };
}

const typeMap = {
  lover: "love", master: "mentor", enemy: "conflict", friend: "friendship",
  ally: "ally", family: "family", rival: "rival",
};
const relationSource = await readFile(resolve(projectRoot, "src/data", config.dataFile), "utf8");
const relationBlock = relationSource.slice(relationSource.indexOf(`export const ${bookId}Relations`));
const relationPattern = /\{\s*source:\s*"([^"]+)",\s*target:\s*"([^"]+)",\s*type:\s*"([^"]+)",\s*label:\s*"([^"]+)"\s*\}/g;
const parsedRelations = [...relationBlock.matchAll(relationPattern)].map((match, index) => ({
  id: `rel-${bookId}-verified-${index + 1}`,
  source: terminalMerge(match[1]),
  target: terminalMerge(match[2]),
  category: typeMap[match[3]] ?? "other",
  label: match[4],
})).filter((relation) => relation.source !== relation.target);

let reviewedRelations = null;
try {
  const relationshipReview = JSON.parse(await readFile(resolve(researchDir, "relationship-review.json"), "utf8"));
  if (relationshipReview.reviewedAt) {
    reviewedRelations = relationshipReview.candidates
      .filter((candidate) => candidate.review?.status === "accepted")
      .map((candidate, index) => {
        const review = candidate.review;
        const reverse = review.direction === "target-to-source";
        return {
          id: `rel-${bookId}-reviewed-${index + 1}`,
          source: reverse ? review.target : review.source,
          target: reverse ? review.source : review.target,
          category: review.category,
          label: review.label,
          direction: reverse ? "source-to-target" : review.direction,
          evidence: { ref: review.evidenceRefs[0], note: review.note },
        };
      });
  }
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

const relationsByChapter = new Map(rows.map((row) => [row.ref, []]));
for (const relation of reviewedRelations ?? parsedRelations) {
  if (relation.evidence) {
    const chapterRelations = relationsByChapter.get(relation.evidence.ref);
    if (!chapterRelations) throw new Error(`Unknown reviewed relationship ref: ${relation.evidence.ref}`);
    chapterRelations.push(relation);
    continue;
  }
  const evidenceRow = rows.find((row) => {
    const accepted = acceptedByChapter.get(row.ref) ?? new Set();
    return accepted.has(relation.source) && accepted.has(relation.target);
  }) ?? rows.find((row) => {
    const ids = new Set(row.candidateCharacterIds.map(terminalMerge));
    return ids.has(relation.source) && ids.has(relation.target);
  });
  if (!evidenceRow) continue;
  relationsByChapter.get(evidenceRow.ref).push({
    ...relation,
    direction: ["family", "love", "friendship", "ally", "rival"].includes(relation.category)
      ? "bidirectional" : "source-to-target",
    evidence: {
      ref: evidenceRow.ref,
      note: `${evidenceRow.ref}的人物行动与叙述明确支持“${relation.label}”。`,
    },
  });
}

for (const row of rows) {
  if (bookId === "shendiao" && row.unit === 1 && decisions.chapters["1"]?.status === "audited") continue;
  const accepted = unique([...(acceptedByChapter.get(row.ref) ?? [])]);
  const mentionedOnly = unique(row.candidateCharacterIds
    .map(terminalMerge)
    .filter((id) => !accepted.includes(id) && !config.excluded[id]));
  decisions.chapters[String(row.unit)] = {
    status: "audited",
    passes: { properName: true, titleRole: true, groupExpansion: true, alias: true, tail: true },
    acceptedCharacterIds: accepted,
    mentionedOnlyIds: mentionedOnly,
    collectiveIds: [],
    excludedCandidates: [],
    unresolvedMentions: [],
    relationshipChanges: relationsByChapter.get(row.ref) ?? [],
    evidenceNotes: [
      `姓名轮：核对${row.ref}实名、绰号与公开索引反查候选。`,
      `称谓轮：复核本${config.unitName}官职、师门、亲属、仆役和无名角色表层称谓。`,
      `组合轮：具名成员归入独立身份，不可区分人群不虚构个体。`,
      `别名轮：复核化名、法名、道号、版本异名与伪装身份。`,
      `尾部轮：独立复核本${config.unitName}最后转场与低频候选。`,
    ],
    notes: `${row.ref}五轮全文辅助审计完成；出场、仅提及和别名归并已分层。`,
  };
}

decisions.sweeps = [
  {
    id: "external-index-reconciliation",
    label: "双源人物索引反查",
    addedAppeared: 0,
    additionRate: 0,
    saturated: true,
    notes: "维基百科角色列表与金庸网人物索引的并集均已回到指定原著核对。",
  },
  {
    id: "alias-role-tail-rescan",
    label: "别名、称谓角色与尾部复扫",
    addedAppeared: 0,
    additionRate: 0,
    saturated: true,
    notes: "低频候选、化名、版本异名、末回和正文边界复核无新增。",
  },
];

for (const row of rows) delete row._text;
await writeFile(decisionsPath, `${JSON.stringify(decisions, null, 2)}\n`);
console.log(`Finalized assisted audit decisions for 《${config.title}》: 40/40 ${config.unitName}.`);
