/**
 * 水墨江湖 · 数据类型定义
 * 设计风格：宣纸底 + 墨色五阶 + 朱砂红强调
 */

export type BookId = "tianlong" | "shediao" | "shendiao" | "xiaoao" | "yitian";

export type Importance = "protagonist" | "major" | "secondary";

export type RelationType =
  | "family" // 亲属 - 墨色实线
  | "master" // 师徒 - 墨色虚线
  | "lover" // 爱侣 - 朱砂线
  | "sworn" // 结义 - 金褐线
  | "enemy" // 仇敌 - 灰色虚线
  | "friend" // 挚友/其他 - 淡墨线
  | "ally"; // 同门/从属 - 淡墨细线

export interface Character {
  id: string;
  name: string;
  alias?: string; // 别号
  faction: string; // 门派/阵营
  role: string; // 身份
  skills?: string[]; // 武功绝学
  bio: string; // 生平简介
  books: BookId[]; // 出现书目
  importance: Importance;
}

export interface Relation {
  source: string;
  target: string;
  type: RelationType;
  label: string; // 关系描述，如「父子」「师徒」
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
  ally: { label: "同门", color: "#a8a294", dash: "1 3" },
};
