/**
 * 水墨江湖 · 数据类型定义
 * 设计风格：宣纸底 + 墨色五阶 + 朱砂红强调
 */

export type BookId =
  | "tianlong"
  | "shediao"
  | "shendiao"
  | "xiaoao"
  | "yitian"
  | "ludingji"
  | "feihuwaizhuan"
  | "xueshanfeihu"
  | "lianchengjue"
  | "baimaxiaoxifeng"
  | "shujianenchoulu"
  | "xiakexing"
  | "bixuejian"
  | "yuanyangdao";

export type Importance = "protagonist" | "major" | "secondary";

export type Presence = "appeared" | "mentioned-only";
export type EntityKind = "named-person" | "unnamed-individual" | "collective";
export type AuditStatus = "unverified" | "candidate" | "verified";
export type RelationDirection = "directed" | "bidirectional";
export type CorpusAccess =
  | "awaiting-corpus"
  | "reference-only"
  | "user-supplied-full-text"
  | "licensed-full-text";
export type CoverageStatus = "waiting" | "in-progress" | "verified";
export type GameAvailability = "locked" | "preview" | "ready";
export type EvidenceKind =
  | "appears"
  | "mentioned"
  | "identity"
  | "faction"
  | "skill"
  | "experience"
  | "relationship";

export interface Evidence {
  ref: string;
  kind: EvidenceKind;
  note: string;
  sourceIndex?: number;
}

export interface CharacterExperience {
  title: string;
  ref: string;
  detail: string;
}

export interface CharacterBookMetadata {
  aliases?: string[];
  presence?: Presence;
  entityKind?: EntityKind;
  clusterIds?: string[];
  experiences?: CharacterExperience[];
  firstAppearance?: string;
  lastAppearance?: string;
  appearanceRefs?: string[];
  evidence?: Evidence[];
  auditStatus?: AuditStatus;
}

export interface CharacterProfile extends CharacterBookMetadata {
  faction: string;
  role: string;
  skills?: string[];
  bio: string;
}

export type RelationType =
  | "family" // 亲属 - 墨色实线
  | "master" // 师徒 - 墨色虚线
  | "lover" // 爱侣 - 朱砂线
  | "sworn" // 结义 - 金褐线
  | "enemy" // 仇敌 - 灰色虚线
  | "friend" // 挚友/其他 - 淡墨线
  | "ally" // 同盟 - 淡墨细线
  | "rival"
  | "authority"
  | "service"
  | "secret"
  | "betrayal"
  | "investigation"
  | "encounter";

export interface Character extends CharacterBookMetadata {
  id: string;
  name: string;
  alias?: string; // 别号
  faction: string; // 门派/阵营
  role: string; // 身份
  skills?: string[]; // 武功绝学
  bio: string; // 生平简介
  books: BookId[]; // 出现书目
  importance: Importance;
  profiles?: Partial<Record<BookId, CharacterProfile>>; // 分作品档案，避免跨书剧透
}

export interface Relation {
  id?: string;
  source: string;
  target: string;
  type: RelationType;
  label: string; // 关系描述，如「父子」「师徒」
  books?: BookId[]; // 关系发生或被重点呈现的作品
  stage?: string; // 关系所处阶段，如「蒙古少年时期」
  detail?: string; // 对关系变化的补充说明
  confidence?: 1 | 2 | 3 | 4 | 5;
  evidenceRefs?: string[];
  sourceIndexes?: number[];
  spoiler?: boolean;
  direction?: RelationDirection;
  sourceRole?: string;
  targetRole?: string;
  quizLabel?: string;
  auditStatus?: AuditStatus;
  quizEligible?: boolean;
}

export interface ResolvedRelation extends Relation {
  id: string;
  direction: RelationDirection;
  quizLabel: string;
  auditStatus: AuditStatus;
  quizEligible: boolean;
}

export interface BookAuditSummary {
  bookId: BookId;
  edition: string;
  corpusAccess: CorpusAccess;
  coverageStatus: CoverageStatus;
  unitsTotal: number | null;
  unitsAudited: number;
  includedAppeared: number;
  verifiedCoverage: number | null;
  unresolved: number;
  passAdditions: number[];
  gameAvailability: GameAvailability;
  note: string;
}

export interface QuizPathStep {
  relationId: string;
  from: string;
  to: string;
  label: string;
  detail: string;
  evidenceRefs: string[];
}

export interface QuizPath {
  characterIds: string[];
  steps: QuizPathStep[];
}

export interface QuizQuestion {
  id: string;
  bookId: BookId;
  level: number;
  pathLength: 1 | 2;
  durationSeconds: 20 | 30;
  startCharacterId: string;
  endCharacterId: string;
  acceptedPaths: QuizPath[];
  candidateCharacterIds: string[];
  relationOptions: string[];
  preview: boolean;
}

export interface LevelProgress {
  stars: 0 | 1 | 2 | 3;
  bestRemainingMs: number;
  failures: number;
}

export interface BookGameProgress {
  levels: Record<string, LevelProgress>;
  bestStreak: number;
  endlessBest: number;
  bestCampaignScore: number;
  campaignCompletions: number;
}

export interface GameProgress {
  schemaVersion: 1;
  questionBankVersion: string;
  books: Partial<Record<BookId, BookGameProgress>>;
  spoilerAcknowledgements: BookId[];
  huashanSpoilerAcknowledged: boolean;
}

export interface BookMeta {
  id: BookId;
  title: string;
  shortTitle: string; // 印章用二字简称
  era: string;
  description: string;
}

export const BOOKS: BookMeta[] = [
  {
    id: "tianlong",
    title: "天龙八部",
    shortTitle: "天龙",
    era: "北宋哲宗年间",
    description:
      "以北宋为背景，乔峰、段誉、虚竹三兄弟的命运纠葛，写尽众生之苦，「无人不冤，有情皆孽」。",
  },
  {
    id: "shediao",
    title: "射雕英雄传",
    shortTitle: "射雕",
    era: "南宋宁宗年间",
    description:
      "郭靖与黄蓉的江湖之旅，侠之大者、为国为民的开篇之作，天下五绝华山论剑。",
  },
  {
    id: "shendiao",
    title: "神雕侠侣",
    shortTitle: "神雕",
    era: "南宋理宗年间",
    description:
      "杨过与小龙女惊世骇俗的师生之恋，情之为物、一往而深，十六年之约终成眷属。",
  },
  {
    id: "xiaoao",
    title: "笑傲江湖",
    shortTitle: "笑傲",
    era: "明代中叶（拟）",
    description:
      "令狐冲之洒脱狂歌，东方不败与岳不群之权谋争夺，写尽权力欲对人性的腐蚀，一曲广陵绝唱，沧海一声笑。",
  },
  {
    id: "yitian",
    title: "倚天屠龙记",
    shortTitle: "倚天",
    era: "元末明初",
    description:
      "以倚天剑与屠龙刀的争夺为引，张无忌在各大门派与明教中崛起。张三丰、赵敏、周芷若恩怨交织，驱除鞑虏，恢复中华。",
  },
  {
    id: "ludingji",
    title: "鹿鼎记",
    shortTitle: "鹿鼎",
    era: "清康熙年间",
    description:
      "扬州妓院出身的少年韦小宝在清廷、天地会、神龙教等多重矛盾势力中游走。康熙之英名、陈近南之气节、鳌拜之凶狠，写尽江湖朝堂之百态与人性之荒诞，金庸小说收官巅峰之作。",
  },
  {
    id: "feihuwaizhuan",
    title: "飞狐外传",
    shortTitle: "飞狐",
    era: "清乾隆年间",
    description:
      "少年胡斐成长与复仇传奇。其间结识毒手药王弟子程灵素与豪迈女侠袁紫衣。写尽红尘恩怨之悲凉，探讨情爱与道义之纠结。",
  },
  {
    id: "xueshanfeihu",
    title: "雪山飞狐",
    shortTitle: "雪山",
    era: "清乾隆年间",
    description:
      "雪山之巅，群雄围绕一桩十八年前的宿怨旧案展开抽丝剥茧。胡斐与苗人凤决战于峭壁绝崖，悬念扣人心弦，艺术结构精妙。",
  },
  {
    id: "lianchengjue",
    title: "连城诀",
    shortTitle: "连城",
    era: "清代（拟）",
    description:
      "憨厚农家少年狄云历经师门陷害、牢狱折磨、夺爱之痛。在《连城诀》藏宝谜团下，写尽人性贪婪之极致与纯真之光辉。",
  },
  {
    id: "baimaxiaoxifeng",
    title: "白马啸西风",
    shortTitle: "白马",
    era: "清代（拟）",
    description:
      "江南少女李文秀在哈萨克草原上的汉胡纠葛与凄美情路。「如果你深深爱着的人，她却深深爱着别人，那该如何？」写尽孤独与落寞。",
  },
  {
    id: "shujianenchoulu",
    title: "书剑恩仇录",
    shortTitle: "书剑",
    era: "清乾隆年间",
    description:
      "红花会总舵主陈家洛统领群雄与清廷抗争，牵出乾隆皇帝身世秘闻。翠羽黄衫霍青桐之智、香香公主之纯，谱写一曲悲壮大歌。",
  },
  {
    id: "xiakexing",
    title: "侠客行",
    shortTitle: "侠客",
    era: "明代（拟）",
    description:
      "懵懂流浪儿石破天因相貌与孪生哥哥极似而陷入纷争，最终在侠客岛上凭借赤子真心悟透《太玄经》，写尽大道至简与赤子无暇之禅意。",
  },
  {
    id: "bixuejian",
    title: "碧血剑",
    shortTitle: "碧血",
    era: "明崇祯年间",
    description:
      "袁崇焕之子袁承志拜师华山，得金蛇郎君绝技，统领江湖志士抗击清兵。长平公主阿九之凄恋、金蛇郎君之悲情，烘托国破家亡之浩劫。",
  },
  {
    id: "yuanyangdao",
    title: "鸳鸯刀",
    shortTitle: "鸳鸯",
    era: "清代（拟）",
    description:
      "武林群豪争夺藏有「天下无敌」秘密之鸳鸯宝刀。袁冠南、萧中慧并肩抗暴，揭开谜底竟为「仁者无敌」，金庸最风趣诙谐之武侠短篇。",
  },
];

export const RELATION_STYLES: Record<
  RelationType,
  { label: string; color: string; dash?: string }
> = {
  family: { label: "亲属", color: "#3d3a33" },
  master: { label: "师徒", color: "#57534a", dash: "6 4" },
  lover: { label: "爱侣", color: "#b03a2e" },
  sworn: { label: "结义", color: "#96702e" },
  enemy: { label: "仇敌", color: "#9b9588", dash: "2 4" },
  friend: { label: "挚友", color: "#7d7869", dash: "10 5" },
  ally: { label: "同盟", color: "#a8a294", dash: "1 3" },
  rival: { label: "竞逐", color: "#8a6f4d", dash: "8 3" },
  authority: { label: "统属", color: "#4f5964", dash: "5 2" },
  service: { label: "效力", color: "#66705d", dash: "3 3" },
  secret: { label: "隐情", color: "#715b73", dash: "2 3" },
  betrayal: { label: "背叛", color: "#8f3b32", dash: "2 2" },
  investigation: { label: "追查", color: "#526d78", dash: "7 3" },
  encounter: { label: "相逢", color: "#8c8474", dash: "1 4" },
};
