import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const decisionsPath = resolve(projectRoot, "research/shendiao/manual-decisions.json");
const decisions = JSON.parse(await readFile(decisionsPath, "utf8"));
const ref = (unit) => `第${[
  "", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十",
][unit]}回`;

const identity = (id, canonicalName, unit, options = {}) => {
  const previous = decisions.identities[id] ?? {};
  decisions.identities[id] = {
    ...previous,
    canonicalName,
    entityKind: options.entityKind ?? previous.entityKind ?? "named-person",
    status: options.status ?? "accepted",
    presence: options.presence ?? "appeared",
    likelyCluster: options.cluster ?? previous.likelyCluster ?? "shendiao-scene-role",
    decisionReason: options.reason ?? `在${ref(unit)}有可区分的行动、对白或连续场景。`,
    appearanceRefs: [...new Set([...(previous.appearanceRefs ?? []), ...(options.refs ?? [ref(unit)])])],
    ...(options.aliases ? { aliases: options.aliases } : {}),
  };
};
const mentioned = (id, canonicalName, unit, reason) => identity(id, canonicalName, unit, {
  status: "mentioned-only",
  presence: "mentioned-only",
  reason,
});
const collective = (id, canonicalName, unit, reason) => identity(id, canonicalName, unit, {
  entityKind: "collective",
  status: "collective",
  presence: "appeared",
  reason,
});
const relationship = (unit, slug, source, target, category, label, direction, note) => ({
  id: `ch${unit}-${slug}`,
  source,
  target,
  category,
  label,
  direction,
  evidence: { ref: ref(unit), note },
});

for (const [id, name] of [
  ["chengying", "程英"], ["luwushuang", "陆无双"], ["wusantong", "武三通"],
  ["wu-sanniang", "武三娘"], ["wudunru", "武敦儒"], ["wuxiuwen", "武修文"],
  ["lu-liding", "陆立鼎"], ["lu-erniang", "陆二娘"], ["agen", "阿根"],
  ["limochou", "李莫愁"], ["kezhene", "柯镇恶"], ["guojing", "郭靖"],
  ["huangrong", "黄蓉"], ["guofu", "郭芙"],
]) identity(id, name, 1);

mentioned("he-yuanjun", "何沅君", 1, "故事开始前已去世，本回只由武三通、墓碑与他人追述。");
mentioned("lu-zhanyuan", "陆展元", 1, "故事开始前已去世，本回只出现于墓碑、回忆和他人叙述。");
mentioned("ouyang-xiu", "欧阳修", 1, "作为采莲词作者被叙述，未进入故事场景。");
mentioned("liu-yong", "柳永", 1, "作为宋词文化背景被提及，未进入故事场景。");
mentioned("song-lizong", "宋理宗", 1, "只用于交代时代，未进入故事场景。");
mentioned("meichaofeng", "梅超风", 1, "柯镇恶以其武功作比，未进入本回场景。");
collective("nanhu-older-girls-ch1", "南湖三名年长采莲少女", 1, "三人共同唱词、荡舟并劝程英陆无双回家，正文无法稳定区分个体。");
collective("lu-maids-ch1", "陆家两名婢女", 1, "两人被李莫愁同时杀害，正文未给出姓名或可区分行动。");

decisions.chapters["1"] = {
  status: "audited",
  passes: { properName: true, titleRole: true, groupExpansion: true, alias: true, tail: true },
  acceptedCharacterIds: [
    "chengying", "luwushuang", "wusantong", "wu-sanniang", "wudunru", "wuxiuwen",
    "lu-liding", "lu-erniang", "agen", "limochou", "kezhene", "guojing", "huangrong", "guofu",
  ],
  mentionedOnlyIds: [
    "he-yuanjun", "lu-zhanyuan", "huangyaoshi", "hongqigong", "yideng", "honglingbo",
    "ouyang-xiu", "liu-yong", "song-lizong", "meichaofeng",
  ],
  collectiveIds: ["nanhu-older-girls-ch1", "lu-maids-ch1"],
  excludedCandidates: [
    { surface: "江南七怪", reason: "本回仅作为柯镇恶所属组合称谓，其他成员未入场。" },
    { surface: "田间农夫农妇、陆家其余下人", reason: "只是背景人群或预示性数量，无可追踪的独立行动链。" },
  ],
  unresolvedMentions: [],
  relationshipChanges: [
    relationship(1, "cheng-lu-cousins", "chengying", "luwushuang", "family", "表姊妹", "bidirectional", "正文明说两名幼女为中表之亲，程英为表姊、陆无双为表妹。"),
    relationship(1, "lu-parents", "lu-liding", "lu-erniang", "family", "夫妻", "bidirectional", "两人共同应对李莫愁，临敌前相互依偎。"),
    relationship(1, "lu-father", "lu-liding", "luwushuang", "family", "父女", "source-to-target", "陆无双当面称陆立鼎为父亲。"),
    relationship(1, "lu-mother", "lu-erniang", "luwushuang", "family", "母女", "source-to-target", "陆二娘是陆无双之母。"),
    relationship(1, "wu-marriage", "wusantong", "wu-sanniang", "family", "夫妻", "bidirectional", "武三娘自称武三通之妻，末场武三通呼喊娘子。"),
    relationship(1, "wu-sons", "wusantong", "wudunru", "family", "父子", "source-to-target", "武敦儒为武三通长子。"),
    relationship(1, "wu-younger-son", "wusantong", "wuxiuwen", "family", "父子", "source-to-target", "武修文为武三通次子。"),
    relationship(1, "li-lu-feud", "limochou", "lu-liding", "conflict", "迁怒灭门", "source-to-target", "李莫愁因陆展元旧怨迁怒陆立鼎一家，攻入庄内杀人放火。"),
    relationship(1, "ke-resists-li", "kezhene", "limochou", "conflict", "援手抗敌", "source-to-target", "柯镇恶得知一灯门人遇险，赶到陆家庄与李莫愁交手。"),
  ],
  evidenceNotes: [
    "姓名轮：逐段核对程英、陆无双、武家、陆家、李莫愁与柯镇恶的实名。",
    "称谓轮：复核青袍怪客、武娘子、跪足老者、阿根与两名婢女。",
    "组合轮：三名年长采莲少女和两名婢女均无法跨段稳定区分，保留为组合实体。",
    "别名轮：赤练仙子归并李莫愁，飞天蝙蝠归并柯镇恶，南帝与段智兴归并一灯。",
    "尾部轮：独立复核陆家庄火起后的最终交手与武三通入场声音。",
  ],
  notes: "第一回五轮人工审计完成；当前场景、叙述性过往行动、仅被提及与不可区分组合已分层。",
};

await writeFile(decisionsPath, `${JSON.stringify(decisions, null, 2)}\n`);
console.log(`Applied 《神雕侠侣》 manual audit through ${ref(1)}.`);
