import type { BookId } from "./types";

export interface BookExperienceConfig {
  bookId: BookId;
  title: string;
  seal: string;
  era: string;
  subtitle: string;
  description: string;
  figures: { id: string; name: string; phrase: string }[];
  topics: { slug: string; name: string; eyebrow: string; summary: string; characterIds: string[] }[];
}

export const BOOK_EXPERIENCES: Partial<Record<BookId, BookExperienceConfig>> = {
  shendiao: {
    bookId: "shendiao", title: "神雕侠侣", seal: "神", era: "南宋理宗年间 · 十六年之约",
    subtitle: "问世间，情是何物", description: "从终南古墓到襄阳城头，沿着爱情、师承与家国重新进入杨过和小龙女的江湖。",
    figures: [
      { id: "yangguo", name: "杨过", phrase: "一身孤勇，走成西狂" },
      { id: "xiaolongnv", name: "小龙女", phrase: "绝情之外，唯有真心" },
      { id: "guoxiang", name: "郭襄", phrase: "风陵渡口，一见终身" },
      { id: "guojing", name: "郭靖", phrase: "守一座城，也守天下人" },
    ],
    topics: [
      { slug: "condor-lovers", name: "神雕侠侣", eyebrow: "十六年之约", summary: "杨过与小龙女穿过礼法、误会、生死与时间，写下全书最坚定的关系主线。", characterIds: ["yangguo", "xiaolongnv", "limochou", "guoxiang"] },
      { slug: "xiangyang-heroes", name: "襄阳群侠", eyebrow: "侠之大者", summary: "郭靖、黄蓉与群侠汇聚襄阳，在个人恩怨之外共同守住家国大义。", characterIds: ["guojing", "huangrong", "yangguo", "yideng", "zhoubotong"] },
      { slug: "tomb-quanzhen", name: "古墓与全真", eyebrow: "终南山下", summary: "一墙之隔的两个门派，承接王重阳与林朝英的旧情，也塑造杨过的武学道路。", characterIds: ["xiaolongnv", "linchaoying", "wangchongyang", "qiuchuji", "zhaozhijing"] },
    ],
  },
  yitian: {
    bookId: "yitian", title: "倚天屠龙记", seal: "倚", era: "元末群雄并起 · 刀剑重光",
    subtitle: "武林至尊，宝刀屠龙", description: "从冰火岛到光明顶，在门派、血缘与天下大势之间，追踪张无忌与群雄的选择。",
    figures: [
      { id: "zhangwuji", name: "张无忌", phrase: "宽厚仁心，也是一种力量" },
      { id: "zhaomin", name: "赵敏", phrase: "敢爱敢舍，破局而行" },
      { id: "zhouzhiruo", name: "周芷若", phrase: "誓言与欲望改变一生" },
      { id: "zhangsanfeng", name: "张三丰", phrase: "百年宗师，返璞归真" },
    ],
    topics: [
      { slug: "ming-cult", name: "明教群雄", eyebrow: "光明顶上", summary: "光明左右使、四大法王、五散人与五行旗，从分裂走向重新聚合。", characterIds: ["zhangwuji", "yangxiao", "fanya", "xiexun", "weiyixiao", "yintianzheng"] },
      { slug: "wudang-seven", name: "武当七侠", eyebrow: "真武门下", summary: "七位弟子情若手足，也在屠龙刀引发的风暴中经历失散、牺牲与清理门户。", characterIds: ["songyuanqiao", "yulianzhou", "yudaiyan", "zhangsongxi", "zhangcuishan", "yinliting", "moshenggu"] },
      { slug: "saber-sword", name: "倚天屠龙", eyebrow: "刀剑之秘", summary: "两柄神兵把郭氏遗志、门派争夺与抗元大业串成跨越百年的因果。", characterIds: ["zhouzhiruo", "miejueshishai", "xiexun", "chengkun", "huangshannv"] },
    ],
  },
};

export const getBookExperience = (bookId: BookId) => BOOK_EXPERIENCES[bookId];
