export interface ShediaoTopic {
  slug: string;
  name: string;
  eyebrow: string;
  summary: string;
  characterIds: string[];
  accent: string;
}

export const SHEDIAO_TOPICS: ShediaoTopic[] = [
  {
    slug: "five-greats",
    name: "天下五绝",
    eyebrow: "华山论剑",
    summary: "东邪、西毒、南帝、北丐、中神通。五条武学道路，也是五种截然不同的人生选择。",
    characterIds: ["huangyaoshi", "ouyangfeng", "yideng", "hongqigong", "wangchongyang"],
    accent: "#a63a2e",
  },
  {
    slug: "jiangnan-seven",
    name: "江南七怪",
    eyebrow: "一诺十八年",
    summary: "他们并非绝顶高手，却用十八年兑现一句承诺，也塑造了郭靖最牢固的道德底色。",
    characterIds: ["kezhene", "zhucong", "hanbaoju", "nanxiren", "zhangasheng", "quanjinfa", "hanxiaoying"],
    accent: "#6f6758",
  },
  {
    slug: "quanzhen-seven",
    name: "全真七子",
    eyebrow: "重阳门下",
    summary: "王重阳之后，全真七子共同支撑起中原第一大派，也因性情与选择走出不同道路。",
    characterIds: ["mayu", "tan-chuduan", "liu-chuxuan", "qiuchuji", "wangchuyi", "haodatong", "sun-buer"],
    accent: "#786a43",
  },
];

export const shediaoTopicMap = new Map(
  SHEDIAO_TOPICS.map((topic) => [topic.slug, topic]),
);
