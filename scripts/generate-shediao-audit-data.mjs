import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const bookId = args.includes("--book") ? args[args.indexOf("--book") + 1] : "shediao";
const configs = {
  shediao: { title: "射雕英雄传", exportName: "Shediao" },
  shendiao: { title: "神雕侠侣", exportName: "Shendiao" },
  yitian: { title: "倚天屠龙记", exportName: "Yitian" },
};
const config = configs[bookId];
if (!config) throw new Error("--book must be shediao, shendiao, or yitian");
const researchDir = resolve(projectRoot, "research", bookId);
const identityLedger = JSON.parse(await readFile(resolve(researchDir, "identity-ledger.json"), "utf8"));
const chapterRows = (await readFile(resolve(researchDir, "chapter-ledger.jsonl"), "utf8"))
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const manualDecisions = JSON.parse(await readFile(resolve(researchDir, "manual-decisions.json"), "utf8"));

const chapterOrder = new Map(chapterRows.map((row, index) => [row.ref, index]));
const terminalStatuses = new Set(["accepted", "mentioned-only", "collective"]);
const evidenceKind = (presence) => presence === "mentioned-only" ? "mentioned" : "appears";
const clusterLabels = {
  "bao-family": "包氏家族",
  commoners: "市井百姓",
  "fahua-temple": "法华寺",
  "imperial-palace": "临安禁宫",
  "jiaxing-authorities": "嘉兴官府",
  "jiaxing-commoners": "嘉兴百姓",
  "jin-army": "金国军旅",
  "jin-court": "金国朝廷",
  "jin-envoy": "金国使团",
  "jin-forces": "金国兵马",
  kerait: "克烈部",
  "linan-authorities": "临安官府",
  "memory-only": "回忆旧事",
  "mentioned-ancestry": "家世追述",
  "mentioned-history": "历史人物",
  "mentioned-legend": "传说人物",
  "mentioned-literature": "典籍人物",
  "mongol-army": "蒙古军旅",
  "mongol-commanders": "蒙古将领",
  "mongol-commoners": "蒙古部众",
  "mongol-four-heroes": "蒙古四杰",
  naiman: "乃蛮部",
  "nested-story": "书中旧事",
  niujiacun: "牛家村",
  quanzhen: "全真教",
  "shediao-mentioned-only": "原著提及",
  "shediao-scene-collective": "场景人群",
  "shediao-scene-role": "可区分场景人物",
  "song-court": "南宋朝廷",
  "song-jin-pursuit": "宋金追兵",
  "white-camel-mountain": "白驼山",
  "yellow-river-four-ghosts": "黄河四鬼",
  "yellow-river-gang": "黄河帮",
  zhangjiakou: "张家口",
  "zhao-palace": "赵王府",
  zhongdu: "中都",
};
const clusterLabel = (clusterId) => clusterLabels[clusterId] ?? `《${config.title}》`;

const characters = identityLedger.candidates
  .filter((candidate) => terminalStatuses.has(candidate.status))
  .map((candidate) => {
    const appearanceRefs = [...new Set(candidate.appearanceRefs ?? [])]
      .sort((left, right) => (chapterOrder.get(left) ?? 999) - (chapterOrder.get(right) ?? 999));
    const entityKind = candidate.entityKind === "unnamed-person"
      ? "unnamed-individual"
      : candidate.entityKind;
    const presence = candidate.presence === "mentioned-only" ? "mentioned-only" : "appeared";
    const evidence = (candidate.evidence?.length
      ? candidate.evidence
      : appearanceRefs.map((ref) => ({
          ref,
          kind: evidenceKind(presence),
          note: candidate.decisionReason,
        })))
      .map((entry) => ({
        ref: entry.ref,
        kind: entry.kind === "mentioned" ? "mentioned" : "appears",
        note: entry.note ?? candidate.decisionReason,
      }));
    const aliases = [...new Set(candidate.aliases ?? [])];
    return {
      id: candidate.proposedId,
      name: candidate.canonicalName,
      ...(aliases.length ? { alias: aliases.join(" · "), aliases } : {}),
      faction: candidate.likelyCluster
        ? clusterLabel(candidate.likelyCluster)
        : `《${config.title}》`,
      role: entityKind === "collective"
        ? "场景组合实体"
        : presence === "mentioned-only"
          ? "原著仅提及人物"
          : entityKind === "unnamed-individual"
            ? "可区分无名人物"
            : "原著出场人物",
      bio: candidate.decisionReason || "已由指定版本逐回审计确认。",
      books: [bookId],
      importance: "secondary",
      entityKind,
      presence,
      clusterIds: candidate.likelyCluster ? [candidate.likelyCluster] : [],
      firstAppearance: appearanceRefs[0],
      lastAppearance: appearanceRefs.at(-1),
      appearanceRefs,
      evidence,
      auditStatus: "verified",
    };
  });

const characterById = new Map(characters.map((character) => [character.id, character]));
const relationType = {
  family: "family",
  master: "master",
  sworn: "sworn",
  friendship: "friend",
  romance: "lover",
  conflict: "enemy",
  alliance: "ally",
  allegiance: "service",
  succession: "authority",
  betrayal: "betrayal",
  secret: "secret",
  encounter: "encounter",
};
const quizLabel = {
  family: "亲属",
  master: "师徒",
  sworn: "结义",
  friendship: "朋友",
  romance: "情侣",
  conflict: "敌对",
  alliance: "同盟",
  allegiance: "君臣",
  succession: "传承",
  betrayal: "背叛",
  secret: "隐瞒",
  encounter: "相识",
};

const relations = Object.values(manualDecisions.chapters).flatMap((row) => row.relationshipChanges ?? []).map((relation) => {
  const source = characterById.get(relation.source);
  const target = characterById.get(relation.target);
  const bothNamedAppeared = source?.entityKind === "named-person"
    && target?.entityKind === "named-person"
    && source.presence === "appeared"
    && target.presence === "appeared";
  return {
    id: relation.id,
    source: relation.source,
    target: relation.target,
    type: relationType[relation.category] ?? "encounter",
    label: relation.label,
    books: [bookId],
    detail: relation.evidence.note,
    confidence: 5,
    evidenceRefs: [relation.evidence.ref],
    direction: relation.direction === "bidirectional" ? "bidirectional" : "directed",
    quizLabel: quizLabel[relation.category] ?? "相识",
    auditStatus: "verified",
    quizEligible: Boolean(bothNamedAppeared),
  };
});

const output = `/**\n * Generated from the local ${config.title} audit ledgers.\n * Do not edit by hand; run the corresponding audit generate command.\n */\nimport type { Character, Relation } from "./types";\n\nexport const audited${config.exportName}Characters: Character[] = ${JSON.stringify(characters, null, 2)} as Character[];\n\nexport const audited${config.exportName}Relations: Relation[] = ${JSON.stringify(relations, null, 2)} as Relation[];\n`;
await writeFile(resolve(projectRoot, `src/data/${bookId}Audit.generated.ts`), output);
console.log(`Generated ${characters.length} audited entities and ${relations.length} evidenced relations.`);
