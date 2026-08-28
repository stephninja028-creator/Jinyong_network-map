import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const decisionsPath = resolve(projectRoot, "research/shediao/manual-decisions.json");
const decisions = JSON.parse(await readFile(decisionsPath, "utf8"));

const ref = (chapter) => `第${[
  "", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
  "二十一", "二十二", "二十三", "二十四", "二十五", "二十六", "二十七", "二十八", "二十九", "三十",
  "三十一", "三十二", "三十三", "三十四", "三十五", "三十六", "三十七", "三十八", "三十九", "四十",
][chapter]}回`;

const identity = (id, canonicalName, chapter, options = {}) => {
  decisions.identities[id] = {
    canonicalName,
    entityKind: options.entityKind ?? "unnamed-person",
    status: options.status ?? "accepted",
    presence: options.presence ?? "appeared",
    likelyCluster: options.cluster ?? "shediao-scene-role",
    decisionReason: options.reason ?? `在${ref(chapter)}有可区分的对白或连续行动。`,
    appearanceRefs: options.refs ?? [ref(chapter)],
    ...(options.aliases ? { aliases: options.aliases } : {}),
  };
};

const collective = (id, canonicalName, chapter, reason) => identity(id, canonicalName, chapter, {
  entityKind: "collective",
  status: "collective",
  presence: "appeared",
  cluster: "shediao-scene-collective",
  reason,
});

const relationship = (chapter, slug, source, target, category, label, direction, note) => ({
  id: `ch${chapter}-${slug}`,
  source,
  target,
  category,
  label,
  direction,
  evidence: { ref: ref(chapter), note },
});

const chapter = (number, acceptedCharacterIds, mentionedOnlyIds, collectiveIds, options = {}) => {
  decisions.chapters[String(number)] = {
    status: "audited",
    passes: { properName: true, titleRole: true, groupExpansion: true, alias: true, tail: true },
    acceptedCharacterIds,
    mentionedOnlyIds,
    collectiveIds,
    excludedCandidates: options.excludedCandidates ?? [],
    unresolvedMentions: [],
    relationshipChanges: options.relationshipChanges ?? [],
    evidenceNotes: [
      `姓名轮：逐段复核${ref(number)}实名候选，区分当前场景与回忆、传闻、典故。`,
      `称谓轮：复核仆役、庄丁、船夫、帮众、军士等角色称谓，可持续区分者单列。`,
      `组合轮：具名成员逐一展开，无法稳定区分的同行人群保留为组合实体。`,
      `别名轮：复核绰号、化名、伪冒身份与师门称呼，不因表面名重复建人。`,
      `尾部轮：独立复核本回最后场景与转场，确认无新增遗漏。`,
      ...(options.extraEvidenceNotes ?? []),
    ],
    notes: options.notes ?? `${ref(number)}五轮人工审计完成；实际出场、仅被提及与不可区分组合已分层。`,
  };
};

// Chapter 11: Zhao palace pursuit, Yang family reunion, and the Quanzhen/Freaks settlement.
identity("zhao-spear-soldier-ch11", "赵王府花枪亲兵", 11);
collective("zhao-pursuit-soldiers-ch11", "赵王府追兵", 11, "随完颜洪烈追赶杨铁心夫妇，除独立中枪的统领和被夺枪亲兵外无法稳定区分。");
chapter(11,
  ["guojing", "huangrong", "yangkang", "munianci", "qiuchuji", "mayu", "wangchuyi", "kezhene", "zhucong", "hanbaoju", "nanxiren", "quanjinfa", "hanxiaoying", "wanyanhonglie", "ouyangke", "meichaofeng", "yangtiexin", "baoxiruo", "liang-ziwong", "sha-tongtian", "peng-lianhu", "hou-tonghai", "tang-zude", "zhao-spear-soldier-ch11"],
  ["huangyaoshi", "ouyangfeng", "hongqigong", "yideng", "wangchongyang", "zhangasheng", "chenxuanfeng", "guoxiaotian", "chengjisihan", "tuolei", "huazheng", "yue-fei"],
  ["zhao-pursuit-soldiers-ch11"], {
    relationshipChanges: [
      relationship(11, "yang-bao-reunion", "yangtiexin", "baoxiruo", "family", "夫妻重逢", "bidirectional", "杨铁心救出包惜弱，夫妻相认后同逃王府。"),
      relationship(11, "yang-mu-foster", "yangtiexin", "munianci", "family", "义父女", "source-to-target", "杨铁心当面向包惜弱说明穆念慈是义女。"),
      relationship(11, "qiu-concedes", "qiuchuji", "kezhene", "friendship", "服输释嫌", "bidirectional", "丘处机认可江南七怪教导郭靖之功，中止十八年之约的争胜。"),
    ],
  });

// Chapter 12: Hong Qigong teaches the first fifteen Dragon-Subduing Palms.
collective("liang-disciples-ch12", "梁子翁三名弟子", 12, "三人随梁子翁围追郭靖，正文未给出可区分姓名。");
identity("jiangmiao-inn-attendant-ch12", "姜庙镇店伴", 12);
chapter(12,
  ["guojing", "huangrong", "munianci", "hongqigong", "liang-ziwong", "jiangmiao-inn-attendant-ch12"],
  ["yangkang", "huangyaoshi", "ouyangfeng", "yideng", "wangchongyang", "zhoubotong", "qiuchuji", "mayu", "nanxiren", "ouyangke", "meichaofeng", "chenxuanfeng", "yangtiexin", "baoxiruo", "sha-tongtian", "peng-lianhu", "lingzhi-shangren"],
  ["liang-disciples-ch12"], {
    relationshipChanges: [
      relationship(12, "hong-guo-master", "hongqigong", "guojing", "master", "授掌结缘", "source-to-target", "洪七公以美食为缘，分次教郭靖降龙十八掌前十五掌。"),
      relationship(12, "hong-huang-master", "hongqigong", "huangrong", "master", "指点武功", "source-to-target", "洪七公指点黄蓉逸荡游龙等武功。"),
    ],
  });

// Chapter 13: Guiyun Manor and the impostor Qiu Qianzhang.
identity("zhang-zhaizhu", "张寨主", 13, { entityKind: "named-person", aliases: ["张头领"] });
identity("guiyun-lead-boatman-ch13", "归云庄领船人", 13);
collective("guiyun-boatmen-ch13", "归云庄船伙", 13, "在太湖布阵、引路和押运，除领船人与后文张寨主外不可稳定区分。");
collective("guiyun-servants-ch13", "归云庄庄丁童仆", 13, "在庄内服侍、守押和传讯，正文未给出可稳定区分的个人身份。");
chapter(13,
  ["guojing", "huangrong", "yangkang", "wanyanhonglie", "duan-tiande", "lumaofeng", "lu-guanying", "qiu-qianzhang", "zhang-zhaizhu", "guiyun-lead-boatman-ch13"],
  ["munianci", "huangyaoshi", "ouyangfeng", "hongqigong", "yideng", "wangchongyang", "zhoubotong", "qiuchuji", "ouyangke", "meichaofeng", "chenxuanfeng", "qiuqianren", "huazheng", "sha-tongtian", "kumu", "diancang-yuyin", "yue-fei", "ma-qingxiong"],
  ["yellow-river-four-ghosts-group-ch6", "guiyun-boatmen-ch13", "guiyun-servants-ch13"], {
    extraEvidenceNotes: ["伪冒消歧：本回以‘裘千仞’身份进庄者依后文身份归并为裘千丈；真裘千仞只在言谈中被提及。"],
    relationshipChanges: [
      relationship(13, "lu-father-son", "lumaofeng", "lu-guanying", "family", "父子", "source-to-target", "陆乘风是归云庄庄主，陆冠英为其子并掌管太湖群雄。"),
      relationship(13, "lu-captures-yang", "lu-guanying", "yangkang", "conflict", "擒拿押运", "source-to-target", "陆冠英所属太湖群雄擒住完颜康并押入归云庄。"),
      relationship(13, "qiu-imposture", "qiu-qianzhang", "lumaofeng", "secret", "伪冒裘千仞欺骗", "source-to-target", "裘千丈以双胞弟弟裘千仞的名号进庄炫技并诱说降金。"),
    ],
  });

// Chapter 14: the six Freaks arrive; Huang Yaoshi reveals Lu Chengfeng's lineage.
collective("guiyun-guests-servants-ch14", "归云庄宾客与庄仆", 14, "庄内宴客、报讯与护庄人员无法跨段稳定区分。");
chapter(14,
  ["guojing", "huangrong", "yangkang", "huangyaoshi", "kezhene", "zhucong", "hanbaoju", "nanxiren", "quanjinfa", "hanxiaoying", "wanyanhonglie", "meichaofeng", "qiu-qianzhang", "lumaofeng", "lu-guanying", "duan-tiande", "zhang-zhaizhu"],
  ["hongqigong", "wangchongyang", "zhoubotong", "qiuchuji", "mayu", "wangchuyi", "chenxuanfeng", "qiuqianren", "liang-ziwong", "peng-lianhu", "kumu"],
  ["guiyun-guests-servants-ch14"], {
    extraEvidenceNotes: ["伪冒消歧：仍将在庄中表演铁掌、借屎遁走者归为裘千丈，不误计为真裘千仞。"],
    relationshipChanges: [
      relationship(14, "huang-lu-master", "huangyaoshi", "lumaofeng", "master", "师徒", "source-to-target", "陆乘风当面称黄药师为师，并获准重归桃花岛门下。"),
      relationship(14, "huang-mei-master", "huangyaoshi", "meichaofeng", "master", "师徒问责", "source-to-target", "黄药师对梅超风盗经、连累同门之事当面问责。"),
      relationship(14, "huang-guo-conflict", "huangyaoshi", "guojing", "conflict", "因杀徒问罪", "source-to-target", "黄药师得知陈玄风死于郭靖之手，出手试招并要其抵命。"),
    ],
  });

// Chapter 15: Duan Tiande's confession, the beggars, and Ouyang Ke's defeat.
collective("ouyang-women-ch15", "欧阳克白衣姬妾", 15, "随欧阳克绑架程瑶迦并与丐帮弟子交手，未给出姓名。");
collective("beggar-disciples-ch15", "黎生所属丐帮弟子", 15, "随黎生对抗欧阳克，除黎生、余兆兴外不可稳定区分。");
collective("guiyun-household-ch15", "归云庄家丁", 15, "掌灯、取纸笔并处理庄中善后，无可跨段区分身份。");
chapter(15,
  ["guojing", "huangrong", "yangkang", "hongqigong", "kezhene", "zhucong", "hanbaoju", "nanxiren", "quanjinfa", "hanxiaoying", "ouyangke", "lumaofeng", "lu-guanying", "cheng-yaojia", "duan-tiande", "li-sheng", "yu-zhaoxing"],
  ["huangyaoshi", "ouyangfeng", "yideng", "wangchongyang", "wanyanhonglie", "meichaofeng", "guoxiaotian", "yangtiexin", "sun-buer", "liang-ziwong", "sha-tongtian", "peng-lianhu", "kumu", "hou-tonghai"],
  ["ouyang-women-ch15", "beggar-disciples-ch15", "guiyun-household-ch15"], {
    relationshipChanges: [
      relationship(15, "duan-confesses", "duan-tiande", "guojing", "conflict", "仇人招供", "source-to-target", "段天德在郭啸天灵位前交代当年围捕与完颜洪烈的布局。"),
      relationship(15, "yang-kills-duan", "yangkang", "duan-tiande", "conflict", "杀人灭口", "source-to-target", "杨康为隐瞒身世真相忽施铁枪杀死段天德。"),
      relationship(15, "hong-accepts-guo", "hongqigong", "guojing", "master", "正式收徒", "source-to-target", "洪七公在破庙中公开承认郭靖为大弟子。"),
      relationship(15, "hong-accepts-huang", "hongqigong", "huangrong", "master", "正式收徒", "source-to-target", "洪七公在破庙中收黄蓉为关门弟子。"),
    ],
  });

// Chapter 16: the Mongol envoys, Yang Kang's betrayal, and arrival on Peach Blossom Island.
collective("mongol-envoy-pursuers-ch16", "追赶蒙古使者的金兵", 16, "十六名追兵随军行动，正文未给出个人姓名。");
collective("ouyang-retinue-ch16", "欧阳克侍女随从", 16, "随欧阳克行动，未给出可稳定区分的身份。");
identity("peach-island-boatman-ch16", "桃花岛哑船夫", 16);
chapter(16,
  ["guojing", "huangrong", "yangkang", "munianci", "huangyaoshi", "hongqigong", "zhoubotong", "ouyangke", "chengjisihan", "tuolei", "huazheng", "borokhula", "li-sheng", "yu-zhaoxing", "peach-island-boatman-ch16"],
  ["ouyangfeng", "yideng", "wangchongyang", "qiuchuji", "mayu", "wangchuyi", "kezhene", "zhucong", "wanyanhonglie", "meichaofeng", "chenxuanfeng", "qiuqianren", "yangtiexin", "zhebie", "lumaofeng", "lu-guanying", "yue-fei", "shen-qinggang", "wu-qinglie", "ma-qingxiong", "qian-qingjian"],
  ["yellow-river-four-ghosts-group-ch6", "mongol-envoy-pursuers-ch16", "ouyang-retinue-ch16"], {
    relationshipChanges: [
      relationship(16, "tolui-guo-reunion", "tuolei", "guojing", "sworn", "安答重逢", "bidirectional", "拖雷以蒙古使者身份南下，与郭靖重逢并交付家书。"),
      relationship(16, "yang-mu-abandons", "yangkang", "munianci", "betrayal", "欺骗抛弃", "source-to-target", "杨康为保金国小王爷身份否认父仇和婚约，离弃穆念慈。"),
      relationship(16, "zhou-guo-sworn", "zhoubotong", "guojing", "sworn", "结义兄弟", "bidirectional", "周伯通与郭靖在山洞中磕头结为兄弟。"),
    ],
  });

// Chapter 17: Zhou Botong teaches mutual combat and secretly transmits the Nine Yin Manual.
chapter(17,
  ["guojing", "huangyaoshi", "zhoubotong"],
  ["huangrong", "ouyangfeng", "hongqigong", "yideng", "wangchongyang", "qiuchuji", "mayu", "nanxiren", "hanxiaoying", "wanyanhonglie", "meichaofeng", "chenxuanfeng", "qiuqianren", "chengjisihan", "tuolei", "liang-ziwong", "fengheng"],
  [], {
    excludedCandidates: [{ surface: "双雕", reason: "为动物伙伴，不进入人物身份账本。" }],
    relationshipChanges: [
      relationship(17, "zhou-teaches-guo", "zhoubotong", "guojing", "master", "教授双手互搏与空明拳", "source-to-target", "周伯通以游戏为名教郭靖双手互搏和七十二路空明拳。"),
      relationship(17, "zhou-secret-manual", "zhoubotong", "guojing", "secret", "瞒授九阴真经", "source-to-target", "周伯通瞒着郭靖身份说明，诱他背熟九阴真经。"),
    ],
  });

// Chapter 18: Ouyang Feng proposes marriage and Huang Yaoshi sets three trials.
identity("peach-mute-guide-ch18", "桃花岛哑仆领路者", 18);
collective("western-snake-handlers-ch18", "西域驱蛇人", 18, "十余名白衣男子持杆驱蛇，未给出个人姓名。");
chapter(18,
  ["guojing", "huangrong", "huangyaoshi", "ouyangfeng", "hongqigong", "zhoubotong", "ouyangke", "peach-mute-guide-ch18"],
  ["yangkang", "munianci", "yideng", "wangchongyang", "wanyanhonglie", "meichaofeng", "chenxuanfeng", "tuolei", "zhebie", "qu-lingfeng", "liang-ziwong", "sha-tongtian", "peng-lianhu", "fengheng", "borokhula"],
  ["western-snake-handlers-ch18"], {
    relationshipChanges: [
      relationship(18, "ouyang-proposes", "ouyangfeng", "huangyaoshi", "alliance", "为侄求亲", "source-to-target", "欧阳锋携侄子登岛，向黄药师正式为欧阳克求娶黄蓉。"),
      relationship(18, "huang-three-tests", "huangyaoshi", "guojing", "encounter", "择婿三试", "source-to-target", "黄药师以武功、音律和背经三道试题比较郭靖与欧阳克。"),
      relationship(18, "huang-betroths", "huangyaoshi", "guojing", "family", "许婚", "source-to-target", "郭靖通过三试后，黄药师当众将黄蓉许配给他。"),
    ],
  });

// Chapter 19: departure from the island and the shark ordeal at sea.
identity("huang-ship-lead-sailor-ch19", "黄药师座船领航哑仆", 19);
collective("huang-ship-sailors-ch19", "黄药师座船哑仆", 19, "操船并侍候宾客，除领航者外无法稳定区分。");
collective("ouyang-ship-retinue-ch19", "欧阳锋船上随从", 19, "服侍欧阳叔侄、处理蛇群与船务，未给出个人姓名。");
chapter(19,
  ["guojing", "huangrong", "huangyaoshi", "ouyangfeng", "hongqigong", "ouyangke", "huang-ship-lead-sailor-ch19"],
  ["yideng", "wangchongyang", "zhoubotong", "wanyanhonglie", "meichaofeng", "chenxuanfeng", "fengheng"],
  ["huang-ship-sailors-ch19", "ouyang-ship-retinue-ch19"], {
    relationshipChanges: [
      relationship(19, "ouyang-coerces-guo", "ouyangfeng", "guojing", "conflict", "逼问真经", "source-to-target", "欧阳锋在船上搜身并追问九阴真经下落。"),
      relationship(19, "huang-guo-shark-test", "huangyaoshi", "guojing", "encounter", "群鲨中试胆", "source-to-target", "黄药师以群鲨逼郭靖显示胆识与武功，后与洪七公同时救援。"),
    ],
  });

// Chapter 20: the false manual, shipboard fire, and Huang Rong's rescue.
identity("ouyang-message-maid-ch20", "欧阳船传话少女", 20);
collective("ouyang-white-maids-ch20", "欧阳船白衣少女", 20, "四名少女在船舱服侍，除传话者外无法稳定区分。");
collective("ouyang-sailors-ch20", "欧阳船水手", 20, "操船、救火与处理沉船，未给出个人姓名。");
collective("huang-rescue-boatmen-ch20", "黄蓉轻舟舟子", 20, "驾驶轻舟搜寻并救起郭靖等人，未给出姓名。");
chapter(20,
  ["guojing", "huangrong", "ouyangfeng", "hongqigong", "zhoubotong", "ouyangke", "ouyang-message-maid-ch20"],
  ["huangyaoshi", "wangchongyang", "mayu", "wangchuyi", "sha-tongtian"],
  ["ouyang-white-maids-ch20", "ouyang-sailors-ch20", "huang-rescue-boatmen-ch20"], {
    relationshipChanges: [
      relationship(20, "guo-false-manual", "guojing", "ouyangfeng", "secret", "默写假经", "source-to-target", "郭靖按周伯通之计故意颠倒改写经文，交给欧阳锋。"),
      relationship(20, "ouyang-attacks-hong", "ouyangfeng", "hongqigong", "conflict", "船上突袭", "source-to-target", "欧阳锋为夺真经在火船上与洪七公激战。"),
      relationship(20, "huang-rescues", "huangrong", "guojing", "friendship", "驾舟搜救", "source-to-target", "黄蓉循双雕踪迹驾轻舟赶来，救起海上的郭靖等人。"),
    ],
  });

// Chapter 21: shipwreck, the deserted island, and the rock trap.
chapter(21,
  ["guojing", "huangrong", "ouyangfeng", "hongqigong", "zhoubotong", "ouyangke"],
  ["yangkang", "munianci", "huangyaoshi", "wangchongyang", "qiuchuji", "wanyanhonglie", "li-sheng"],
  [], {
    relationshipChanges: [
      relationship(21, "ouyang-injures-hong", "ouyangfeng", "hongqigong", "conflict", "蛤蟆功重伤", "source-to-target", "欧阳锋在沉船前以蛤蟆功和蛇毒重伤洪七公。"),
      relationship(21, "huang-traps-ouyangke", "huangrong", "ouyangke", "conflict", "巨岩压困", "source-to-target", "黄蓉在荒岛设下绳索机关，使巨岩压住欧阳克双腿。"),
      relationship(21, "guo-helps-rescue-ouyangke", "guojing", "ouyangke", "encounter", "协力救出", "source-to-target", "郭靖虽与欧阳叔侄为敌，仍与欧阳锋协力借浮力救出欧阳克。"),
    ],
  });

// Chapter 22: riding sharks, returning to the mainland, and the Jin party's banquet.
collective("jin-retinue-ch22", "完颜洪烈随行亲兵", 22, "随赵王一行迎接欧阳锋并服侍酒宴，未给出个人姓名。");
chapter(22,
  ["guojing", "huangrong", "yangkang", "huangyaoshi", "ouyangfeng", "hongqigong", "zhoubotong", "wanyanhonglie", "ouyangke", "liang-ziwong", "sha-tongtian", "peng-lianhu", "lingzhi-shangren", "hou-tonghai"],
  ["munianci", "yideng", "wangchongyang", "qiuchuji", "wangchuyi", "chengjisihan", "lumaofeng", "yue-fei"],
  ["jin-retinue-ch22"], {
    relationshipChanges: [
      relationship(22, "zhou-shark-rescue", "zhoubotong", "guojing", "friendship", "骑鲨救援", "source-to-target", "周伯通在海中驯鲨返回，帮郭靖等人脱离荒岛。"),
      relationship(22, "wanyan-hires-ouyang", "wanyanhonglie", "ouyangfeng", "alliance", "延聘为援", "source-to-target", "完颜洪烈以上宾之礼款待欧阳锋，请其助取武穆遗书。"),
    ],
  });

// Chapter 23: palace raid, Shagu, and the return to Niu Village.
identity("palace-flattering-scholar-ch23", "禁宫献诗酸儒", 23);
identity("niujiacun-melon-seller-ch23", "牛家村卖瓜村民", 23);
identity("huang-boatman-ch23", "黄药师舟子", 23);
collective("palace-guards-servants-ch23", "临安禁宫卫士与宫人", 23, "在御厨、翠寒堂与内库多处出现，无法稳定区分个人身份。");
chapter(23,
  ["guojing", "huangrong", "yangkang", "huangyaoshi", "hongqigong", "zhoubotong", "wanyanhonglie", "shagu", "liang-ziwong", "sha-tongtian", "peng-lianhu", "lingzhi-shangren", "hou-tonghai", "palace-flattering-scholar-ch23", "niujiacun-melon-seller-ch23", "huang-boatman-ch23"],
  ["ouyangfeng", "meichaofeng", "lumaofeng", "qu-lingfeng", "han-shizhong", "yue-fei", "qin-hui"],
  ["palace-guards-servants-ch23"], {
    relationshipChanges: [
      relationship(23, "guo-blocks-wanyan", "guojing", "wanyanhonglie", "conflict", "阻止盗书", "source-to-target", "郭靖、黄蓉为阻止完颜洪烈盗取武穆遗书追入禁宫。"),
      relationship(23, "shagu-huang-lineage", "qu-lingfeng", "shagu", "family", "父女身世确认", "source-to-target", "黄蓉从铁八卦与骸骨确认傻姑是曲灵风之女。"),
    ],
  });

// Chapter 24: seven days of healing while several parties cross the ruined inn.
collective("niujiacun-villagers-ch24", "牛家村酒食村民", 24, "为王府一行送酒食，未给出可区分姓名。");
chapter(24,
  ["guojing", "huangrong", "yangkang", "ouyangfeng", "wanyanhonglie", "ouyangke", "shagu", "lu-guanying", "cheng-yaojia", "yin-zhiping", "liang-ziwong", "sha-tongtian", "peng-lianhu", "lingzhi-shangren", "hou-tonghai"],
  ["huangyaoshi", "hongqigong", "zhoubotong", "qiuchuji", "wangchuyi", "zhucong", "meichaofeng", "baoxiruo", "chengjisihan", "lumaofeng", "sun-buer", "li-sheng", "song-huizong", "yue-fei"],
  ["niujiacun-villagers-ch24"], {
    relationshipChanges: [
      relationship(24, "guo-huang-healing", "huangrong", "guojing", "friendship", "密室疗伤", "source-to-target", "黄蓉与郭靖掌心相抵，连续七日依九阴真经疗伤章调息。"),
      relationship(24, "lu-cheng-meet", "lu-guanying", "cheng-yaojia", "romance", "初遇倾心", "bidirectional", "陆冠英与程瑶迦在牛家村荒店初遇，彼此留意。"),
    ],
  });

// Chapter 25: Huang Yaoshi arranges a marriage; Quanzhen fights him; Mei Chaofeng dies.
identity("fat-beggar-messenger-ch25", "丐帮胖传信弟子", 25);
identity("thin-beggar-messenger-ch25", "丐帮瘦传信弟子", 25);
chapter(25,
  ["guojing", "huangrong", "yangkang", "munianci", "huangyaoshi", "ouyangfeng", "zhoubotong", "qiuchuji", "mayu", "wangchuyi", "tan-chuduan", "liu-chuxuan", "haodatong", "sun-buer", "kezhene", "zhucong", "hanbaoju", "nanxiren", "quanjinfa", "hanxiaoying", "meichaofeng", "shagu", "lu-guanying", "cheng-yaojia", "yin-zhiping", "fat-beggar-messenger-ch25", "thin-beggar-messenger-ch25"],
  ["hongqigong", "wangchongyang", "wanyanhonglie", "ouyangke", "chenxuanfeng", "qiuqianren", "yangtiexin", "chengjisihan", "tuolei", "huazheng", "zhebie", "duan-tiande", "peng-lianhu", "borokhula", "hou-tonghai"],
  [], {
    relationshipChanges: [
      relationship(25, "huang-marries-lu-cheng", "huangyaoshi", "lu-guanying", "family", "主持婚事", "source-to-target", "黄药师当场为陆冠英与程瑶迦主持婚事。"),
      relationship(25, "ouyang-kills-tan", "ouyangfeng", "tan-chuduan", "conflict", "杀害", "source-to-target", "欧阳锋趁天罡北斗阵与黄药师相斗之际偷袭谭处端致死。"),
      relationship(25, "mei-saves-huang", "meichaofeng", "huangyaoshi", "master", "护师而死", "source-to-target", "梅超风为黄药师挡下欧阳锋偷袭，重伤死亡。"),
    ],
  });

// Chapter 26: old enmities settle; the Beggar Gang succession plot emerges.
identity("jian-elder", "简长老", 26, { entityKind: "named-person", refs: [ref(26), ref(27), ref(28)], aliases: ["东路简长老"] });
identity("peng-elder", "彭长老", 26, { entityKind: "named-person", refs: [ref(26), ref(27), ref(28)] });
identity("liang-elder", "梁长老", 26, { entityKind: "named-person", refs: [ref(26), ref(27), ref(28)] });
collective("beggar-gang-disciples-ch26", "丐帮岳州集会弟子", 26, "随四大长老赴会与布阵，除具名长老及黎生、余兆兴外不可区分。");
chapter(26,
  ["guojing", "huangrong", "yangkang", "munianci", "huangyaoshi", "kezhene", "zhucong", "hanbaoju", "nanxiren", "quanjinfa", "hanxiaoying", "shagu", "lu-youjiao", "jian-elder", "peng-elder", "liang-elder"],
  ["ouyangfeng", "hongqigong", "yideng", "zhoubotong", "qiuchuji", "tan-chuduan", "wanyanhonglie", "ouyangke", "meichaofeng", "qiuqianren", "yangtiexin", "chengjisihan", "tuolei", "huazheng", "zhebie", "lumaofeng", "qu-lingfeng", "lingzhi-shangren", "li-sheng", "han-shizhong", "borokhula"],
  ["beggar-gang-disciples-ch26"], {
    relationshipChanges: [
      relationship(26, "huang-freaks-reconcile", "huangyaoshi", "kezhene", "friendship", "释嫌", "bidirectional", "黄药师知悉郭黄并未葬身大海后，与江南六怪解开误会。"),
      relationship(26, "yang-deceives-elders", "yangkang", "peng-elder", "secret", "冒充帮主传人", "source-to-target", "杨康持打狗棒利用净衣派长老误会，冒认帮主传人。"),
    ],
  });

// Chapter 27: the Junshan assembly and the true Qiu Qianren's intervention.
collective("beggar-assembly-ch27", "轩辕台丐帮群丐", 27, "参加君山大会、哭祭与布阵，无法逐一区分。");
collective("iron-palm-disciples-ch27", "铁掌帮弟子", 27, "随裘千仞到轩辕台压阵，未给出个人姓名。");
chapter(27,
  ["guojing", "huangrong", "yangkang", "qiuqianren", "lu-youjiao", "jian-elder", "peng-elder", "liang-elder", "li-sheng", "yu-zhaoxing"],
  ["huangyaoshi", "ouyangfeng", "hongqigong", "zhoubotong", "qiuchuji", "mayu", "wangchuyi", "zhucong", "hanbaoju", "wanyanhonglie", "ouyangke", "meichaofeng", "huazheng", "shagu", "lu-guanying", "cheng-yaojia", "yin-zhiping"],
  ["beggar-assembly-ch27", "iron-palm-disciples-ch27"], {
    relationshipChanges: [
      relationship(27, "yang-frames-guo-huang", "yangkang", "guojing", "betrayal", "诬陷害帮主", "source-to-target", "杨康在轩辕台诬称郭靖、黄蓉加害洪七公，骗取丐帮信任。"),
      relationship(27, "qiu-supports-yang", "qiuqianren", "yangkang", "alliance", "联手控制丐帮", "bidirectional", "裘千仞率铁掌帮为杨康压阵，图使丐帮听命于金国。"),
    ],
  });

// Chapter 28: Huang Rong assumes leadership, obtains the Wumu Testament, and is wounded.
collective("beggar-assembly-ch28", "君山丐帮帮众", 28, "见证打狗棒法、改立帮主并处理后事，无法逐一区分。");
collective("iron-palm-disciples-ch28", "铁掌峰帮众", 28, "守卫铁掌峰、放火和搜索闯入者，未给出个人姓名。");
chapter(28,
  ["guojing", "huangrong", "yangkang", "munianci", "qiuqianren", "qiu-qianzhang", "lu-youjiao", "jian-elder", "peng-elder", "liang-elder"],
  ["huangyaoshi", "ouyangfeng", "hongqigong", "wangchongyang", "zhoubotong", "mayu", "zhucong", "wanyanhonglie", "chengjisihan", "qu-lingfeng", "li-sheng", "yu-zhaoxing", "yue-fei"],
  ["beggar-assembly-ch28", "iron-palm-disciples-ch28"], {
    relationshipChanges: [
      relationship(28, "huang-becomes-chief", "hongqigong", "huangrong", "succession", "传位丐帮帮主", "source-to-target", "黄蓉以洪七公所授打狗棒与棒法证明身份，被帮众奉为第十九任帮主。"),
      relationship(28, "qiu-wounds-huang", "qiuqianren", "huangrong", "conflict", "铁掌重伤", "source-to-target", "真裘千仞在铁掌峰出掌将黄蓉打成重伤。"),
      relationship(28, "qiu-brothers", "qiuqianren", "qiu-qianzhang", "family", "双胞兄弟", "source-to-target", "裘千丈说明自己是裘千仞的双胞胎兄长。"),
    ],
  });

// Chapters 29–30: Yinggu's maze and Yideng's four unnamed-in-this-edition disciples.
identity("diancang-yuyin", "渔人", 29, { aliases: [], refs: [ref(29), ref(30)], reason: "指定版本只称渔人，不引入后作名号或情节。" });
identity("qiaofu", "樵子", 29, { aliases: ["樵夫"], refs: [ref(29), ref(30)], reason: "指定版本以樵子、樵夫称之，本书未给出本名。" });
identity("yideng-farmer", "农夫", 29, { refs: [ref(29), ref(30)], reason: "一灯座下渔樵耕读之农夫，指定版本未称武三通。" });
identity("yideng-scholar", "书生", 30, { reason: "一灯座下渔樵耕读之书生，指定版本正文未称朱子柳。" });
identity("yideng-novice-ch30", "一灯座下小沙弥", 30);
chapter(29,
  ["guojing", "huangrong", "yinggu", "diancang-yuyin", "qiaofu", "yideng-farmer"],
  ["huangyaoshi", "ouyangfeng", "hongqigong", "yideng", "qiuchuji", "mayu", "zhucong", "qiuqianren", "huazheng", "lumaofeng"],
  [], {
    relationshipChanges: [
      relationship(29, "yinggu-guides", "yinggu", "huangrong", "encounter", "指路求医", "source-to-target", "瑛姑因黄蓉破解算学难题，交付锦囊与地图，指引她去求见段皇爷。"),
      relationship(29, "fisher-blocks-guo", "diancang-yuyin", "guojing", "encounter", "守关试探", "source-to-target", "渔人以金娃娃与钓竿为关卡，阻止郭靖、黄蓉上山。"),
    ],
  });
chapter(30,
  ["guojing", "huangrong", "yideng", "diancang-yuyin", "qiaofu", "yideng-farmer", "yideng-scholar", "yideng-novice-ch30"],
  ["huangyaoshi", "ouyangfeng", "hongqigong", "wangchongyang", "zhoubotong", "ouyangke", "meichaofeng", "chenxuanfeng", "qiuqianren", "yinggu", "huazheng", "lumaofeng", "qiu-qianzhang", "wu-mianfeng", "feng-mofeng"],
  [], {
    extraEvidenceNotes: ["版本消歧：本回四弟子仅以渔人、樵子、农夫、书生出现；不把《神雕侠侣》的武三通、朱子柳之名倒灌为本书表面名。"],
    relationshipChanges: [
      relationship(30, "yideng-heals-huang", "yideng", "huangrong", "friendship", "耗功救治", "source-to-target", "一灯大师不惜耗损多年功力，以一阳指和先天功救治黄蓉的铁掌重伤。"),
      relationship(30, "yideng-four-disciples", "yideng", "yideng-scholar", "master", "师徒", "source-to-target", "书生与渔人、樵子、农夫同为一灯座下弟子，分守上山诸关。"),
    ],
  });

// Chapter 31: Yideng recounts Yinggu's tragedy; the party descends and meets Mu Nianci.
identity("iron-palm-false-mute-boatman-ch31", "铁掌帮假哑艄公", 31);
collective("riverside-farmers-ch31", "溪边田中农人", 31, "在穆念慈告警场景的远处劳作，不可区分个人身份。");
chapter(31,
  ["guojing", "huangrong", "munianci", "yideng", "diancang-yuyin", "qiaofu", "yideng-farmer", "yideng-scholar", "yideng-novice-ch30", "iron-palm-false-mute-boatman-ch31"],
  ["yangkang", "huangyaoshi", "ouyangfeng", "hongqigong", "wangchongyang", "zhoubotong", "qiuchuji", "mayu", "wangchuyi", "ouyangke", "qiuqianren", "yinggu", "sha-tongtian"],
  ["riverside-farmers-ch31"], {
    relationshipChanges: [
      relationship(31, "zhou-yinggu-romance", "zhoubotong", "yinggu", "romance", "私情生子", "bidirectional", "一灯讲述周伯通与当年刘贵妃相爱并生下婴儿的往事。"),
      relationship(31, "mu-warns-guo-huang", "munianci", "huangrong", "friendship", "告警铁掌陷阱", "source-to-target", "穆念慈追上郭黄二人，揭穿所雇艄公是铁掌帮众。"),
    ],
  });

// Chapter 32: Mu Nianci's account, the river trap, and Guo Jing's choice.
collective("iron-palm-boatmen-ch32", "铁掌帮船夫", 32, "伪装舟子诱郭黄上船并在险滩加害，未给出姓名。");
collective("liang-disciples-runners-ch32", "梁子翁夜行弟子", 32, "两人夜行交谈周伯通中计之事，正文未给出姓名。");
chapter(32,
  ["guojing", "huangrong", "munianci"],
  ["yangkang", "hongqigong", "yideng", "zhoubotong", "qiuchuji", "wanyanhonglie", "ouyangke", "qiuqianren", "yinggu", "chengjisihan", "tuolei", "huazheng", "zhebie", "qu-lingfeng", "qiu-qianzhang", "han-shizhong", "yue-fei", "qin-hui"],
  ["iron-palm-boatmen-ch32", "liang-disciples-runners-ch32"], {
    relationshipChanges: [
      relationship(32, "mu-breaks-yang", "munianci", "yangkang", "betrayal", "识破后决裂", "source-to-target", "穆念慈讲明自己在铁掌山识破杨康的欺骗和卖国图谋，与他决裂。"),
      relationship(32, "guo-chooses-huang", "guojing", "huangrong", "romance", "决意相守", "bidirectional", "经险滩脱险后，郭靖表明不再顾忌婚约，愿与黄蓉相守。"),
    ],
  });

// Chapter 33: Zhou Botong is rescued; Ke Zhen'e accuses Huang Yaoshi; the pair returns to Peach Island.
collective("liang-disciples-ch33", "梁子翁门下弟子", 33, "随梁子翁等围困周伯通与柯镇恶，未给出可区分姓名。");
chapter(33,
  ["guojing", "huangrong", "zhoubotong", "kezhene", "liang-ziwong", "sha-tongtian", "peng-lianhu", "lingzhi-shangren", "hou-tonghai"],
  ["yangkang", "huangyaoshi", "ouyangfeng", "hongqigong", "yideng", "wangchongyang", "wanyanhonglie", "ouyangke", "meichaofeng", "yinggu", "lu-youjiao"],
  ["liang-disciples-ch33"], {
    relationshipChanges: [
      relationship(33, "peng-deceives-zhou", "peng-lianhu", "zhoubotong", "secret", "诱骗点穴", "source-to-target", "彭连虎设计诱周伯通自封穴道，使其被困。"),
      relationship(33, "ke-accuses-huang", "kezhene", "huangyaoshi", "conflict", "指控杀害五怪", "source-to-target", "柯镇恶在洞中告诉郭靖，误以为黄药师杀害其余五怪。"),
    ],
  });

// Chapter 34: five Freaks are found dead; Quanzhen and Huang Yaoshi clash at Misty Rain Tower.
identity("ouyang-slain-scholar-ch34", "欧阳锋所杀忠孝书生", 34);
collective("jin-boats-retinue-ch34", "金国官船随从", 34, "乘多艘官船与完颜洪烈一行抵达南湖，未给出个人姓名。");
chapter(34,
  ["guojing", "huangrong", "huangyaoshi", "ouyangfeng", "hongqigong", "qiuchuji", "mayu", "wangchuyi", "liu-chuxuan", "haodatong", "sun-buer", "kezhene", "zhucong", "hanbaoju", "nanxiren", "quanjinfa", "hanxiaoying", "yin-zhiping", "ouyang-slain-scholar-ch34"],
  ["yangkang", "wangchongyang", "zhoubotong", "tan-chuduan", "meichaofeng", "chengjisihan", "huazheng", "qiu-qianzhang", "sha-tongtian", "peng-lianhu", "jiaomu"],
  ["jin-boats-retinue-ch34"], {
    relationshipChanges: [
      relationship(34, "ouyang-kills-five-freaks", "ouyangfeng", "zhucong", "conflict", "设计杀害五怪", "source-to-target", "后文证实欧阳锋与杨康在桃花岛杀害朱聪等五怪并嫁祸黄药师。"),
      relationship(34, "guo-breaks-with-huang", "guojing", "huangyaoshi", "conflict", "误信杀师之仇", "source-to-target", "郭靖见五位师父死状并听柯镇恶证言，误信黄药师为凶手而决裂。"),
    ],
  });

// Chapter 35: the Misty Rain Tower battle and the inquiry inside Iron Spear Temple.
collective("jin-retinue-ch35", "完颜洪烈南湖随从", 35, "二三十人乘船登岸随王府高手行动，未给出个人姓名。");
chapter(35,
  ["guojing", "huangrong", "yangkang", "huangyaoshi", "ouyangfeng", "hongqigong", "qiuchuji", "mayu", "wangchuyi", "liu-chuxuan", "haodatong", "sun-buer", "kezhene", "wanyanhonglie", "qiuqianren", "shagu", "liang-ziwong", "sha-tongtian", "peng-lianhu", "lingzhi-shangren", "yin-zhiping"],
  ["munianci", "yideng", "wangchongyang", "zhoubotong", "tan-chuduan", "zhucong", "hanbaoju", "nanxiren", "zhangasheng", "quanjinfa", "hanxiaoying", "ouyangke", "meichaofeng", "qiu-qianzhang"],
  ["jin-retinue-ch35"], {
    relationshipChanges: [
      relationship(35, "huang-exposes-ouyang", "huangrong", "ouyangfeng", "conflict", "揭露桃花岛真凶", "source-to-target", "黄蓉在铁枪庙逐步还原欧阳锋、杨康杀害五怪并嫁祸的经过。"),
      relationship(35, "yang-kills-ouyangke-revealed", "yangkang", "ouyangke", "conflict", "杀害真相暴露", "source-to-target", "傻姑的证言与黄蓉推演使杨康杀欧阳克的事实暴露。"),
    ],
  });

// Chapter 36: Yang Kang dies; Guo Jing returns to Mongolia and joins the western campaign.
collective("mongol-commanders-ch36", "蒙古诸将与军士", 36, "随成吉思汗征金、西征与升帐点将，具名将领已单列。");
chapter(36,
  ["guojing", "huangrong", "yangkang", "huangyaoshi", "ouyangfeng", "kezhene", "wanyanhonglie", "liping", "chengjisihan", "tuolei", "huazheng", "zhebie", "shagu", "liang-ziwong", "sha-tongtian", "peng-lianhu", "lingzhi-shangren", "lu-youjiao", "jochi", "chagatai", "ogedei", "boorchu", "muqali", "borokhula", "chilaun", "subutai", "hou-tonghai"],
  ["munianci", "yideng", "zhoubotong", "qiuchuji", "nanxiren", "baoxiruo", "lumaofeng", "lu-guanying", "cheng-yaojia", "jamukha", "senggum", "yue-fei"],
  ["mongol-commanders-ch36"], {
    relationshipChanges: [
      relationship(36, "yang-poisoned-death", "yangkang", "huangrong", "conflict", "中毒而死", "source-to-target", "杨康击打黄蓉软猬甲，掌心被欧阳锋留在甲上的蛇毒刺入，毒发身亡。"),
      relationship(36, "guo-reunites-mother", "guojing", "liping", "family", "母子重逢", "bidirectional", "郭靖回大漠与李萍重逢，随后接受成吉思汗统兵之命。"),
      relationship(36, "genghis-appoints-guo", "chengjisihan", "guojing", "allegiance", "任命西征将领", "source-to-target", "成吉思汗任郭靖统兵参加西征，并按武穆遗书训练军阵。"),
    ],
  });

// Chapter 37: Ouyang Feng reaches the western front; Huang Rong secretly directs the siege.
collective("mongol-camp-guards-ch37", "郭靖军营亲卫", 37, "守卫帅帐、传令并参与攻城，未给出个人姓名。");
collective("khwarazm-defenders-ch37", "花剌子模守军", 37, "守卫撒麻尔罕与抵抗蒙古军，无法逐一区分。");
chapter(37,
  ["guojing", "huangrong", "ouyangfeng", "zhoubotong", "qiuqianren", "chengjisihan", "jochi", "chagatai", "ogedei"],
  ["yangkang", "huangyaoshi", "hongqigong", "yideng", "qiuchuji", "mayu", "tan-chuduan", "kezhene", "wanyanhonglie", "yinggu", "huazheng", "lu-youjiao"],
  ["mongol-camp-guards-ch37", "khwarazm-defenders-ch37"], {
    relationshipChanges: [
      relationship(37, "huang-secret-strategist", "huangrong", "guojing", "alliance", "暗中献计破城", "source-to-target", "黄蓉潜入西征军中，借鲁有脚字条与后续现身暗助郭靖破城。"),
      relationship(37, "ouyang-hunts-huang", "ouyangfeng", "huangrong", "conflict", "万里追捕", "source-to-target", "欧阳锋为强取真经一路追黄蓉至西域。"),
    ],
  });

// Chapter 38: Qiu Chuji's delegation, Li Ping's death, and Guo Jing's escape.
for (const [id, name] of [
  ["li-zhichang", "李志常"], ["xia-zhicheng", "夏志诚"], ["yu-zhike", "于志可"],
  ["zhang-zhisu", "张志素"], ["wang-zhiming", "王志明"], ["song-defang", "宋德方"],
]) identity(id, name, 38, { entityKind: "named-person" });
collective("qiu-disciples-remaining-ch38", "丘处机其余十一名弟子", 38, "丘处机此行共携十八名弟子，除正文具名七人（含尹志平）外余者不可区分。");
collective("beggar-rescue-riders-ch38", "黄蓉所率丐帮帮众", 38, "千余名帮众骑马候于宫外准备救郭靖，未给出个人姓名。");
collective("mongol-pursuit-army-ch38", "追捕郭靖的蒙古军", 38, "奉成吉思汗命围捕郭靖，具名将领已单列。");
chapter(38,
  ["guojing", "huangrong", "ouyangfeng", "zhoubotong", "qiuqianren", "qiuchuji", "liping", "chengjisihan", "tuolei", "huazheng", "ogedei", "borokhula", "chilaun", "lu-youjiao", "jian-elder", "liang-elder", "yin-zhiping", "li-zhichang", "xia-zhicheng", "yu-zhike", "zhang-zhisu", "wang-zhiming", "song-defang"],
  ["yangkang", "huangyaoshi", "hongqigong", "yideng", "zhebie", "jochi", "chagatai", "yue-fei", "subutai"],
  ["qiu-disciples-remaining-ch38", "beggar-rescue-riders-ch38", "mongol-pursuit-army-ch38"], {
    relationshipChanges: [
      relationship(38, "li-sacrifices", "liping", "guojing", "family", "以死促子守义", "source-to-target", "李萍为不使郭靖受成吉思汗胁迫攻宋，当面自尽促他守住忠义。"),
      relationship(38, "tolui-releases-guo", "tuolei", "guojing", "sworn", "冒罪放走安答", "source-to-target", "拖雷带小红马和黄金赶到，违命放郭靖逃离蒙古。"),
    ],
  });

// Chapter 39: moral reckoning, Qiu Qianren's repentance, and the gathering at Mount Hua.
chapter(39,
  ["guojing", "huangrong", "huangyaoshi", "ouyangfeng", "hongqigong", "yideng", "qiuchuji", "qiuqianren", "yinggu", "liang-ziwong", "sha-tongtian", "peng-lianhu", "lingzhi-shangren", "diancang-yuyin", "qiaofu", "yideng-farmer", "yideng-scholar", "hou-tonghai"],
  ["yangkang", "munianci", "wangchongyang", "zhoubotong", "mayu", "wanyanhonglie", "chengjisihan", "tuolei", "huazheng", "lu-youjiao"],
  [], {
    relationshipChanges: [
      relationship(39, "yideng-converts-qiu", "yideng", "qiuqianren", "master", "点化归依", "source-to-target", "一灯大师以佛理点化裘千仞，使其放下凶念随行修行。"),
      relationship(39, "yinggu-pursues-qiu", "yinggu", "qiuqianren", "conflict", "追索子仇", "source-to-target", "瑛姑追赶裘千仞，认定他是当年打伤幼子的凶手。"),
      relationship(39, "qiu-guides-guo", "qiuchuji", "guojing", "master", "辨析是非善恶", "source-to-target", "丘处机对郭靖逐一评析东邪西毒等人的行事，引他思考大信大义。"),
    ],
  });

// Chapter 40: the second Mount Hua contest, Yang Guo's naming, and Genghis Khan's final question.
identity("yangguo", "杨过", 40, { entityKind: "named-person", aliases: ["杨改之"], reason: "穆念慈之子在本回实际出场，郭靖为他取名杨过、字改之。" });
collective("genghis-final-hunt-retinue-ch40", "成吉思汗末次出猎从军", 40, "随大汗与郭靖谈论英雄功罪，未给出个人姓名。");
chapter(40,
  ["guojing", "huangrong", "munianci", "yangguo", "huangyaoshi", "ouyangfeng", "hongqigong", "chengjisihan", "tuolei", "huazheng", "peng-elder"],
  ["yangkang", "zhoubotong", "qiuchuji", "kezhene", "wanyanhonglie", "ouyangke", "sha-tongtian", "peng-lianhu", "lingzhi-shangren", "lu-youjiao", "jochi", "jamukha", "yue-fei"],
  ["genghis-final-hunt-retinue-ch40"], {
    relationshipChanges: [
      relationship(40, "guo-names-yangguo", "guojing", "yangguo", "family", "世交长辈赐名", "source-to-target", "郭靖抱起穆念慈之子，为其取名杨过、字改之。"),
      relationship(40, "mu-yangguo-parent", "munianci", "yangguo", "family", "母子", "source-to-target", "穆念慈抱着婴儿出场，说明是自己与杨康之子。"),
      relationship(40, "guo-debates-genghis", "guojing", "chengjisihan", "conflict", "辩论英雄功罪", "source-to-target", "郭靖在大漠向成吉思汗直言杀人多未必是英雄，以爱民为英雄标准。"),
      relationship(40, "huang-guo-reunite", "huangrong", "guojing", "romance", "鸳盟重谐", "bidirectional", "华山重逢后误会尽释，二人约定返桃花岛完婚。"),
    ],
  });

// Identities which occur only in recollection or as names in the designated edition.
for (const [id, canonicalName, refs] of [
  ["wangchongyang", "王重阳", [ref(11), ref(12), ref(17), ref(18), ref(19), ref(25), ref(28), ref(30), ref(31), ref(34), ref(35)]],
  ["fengheng", "黄夫人", [ref(17), ref(18), ref(19)]],
  ["wu-mianfeng", "武罡风", [ref(10), ref(30)]],
  ["feng-mofeng", "冯默风", [ref(10), ref(30)]],
  ["ke-bixie", "柯辟邪", [ref(4)]],
]) decisions.identities[id] = {
  canonicalName,
  status: "mentioned-only",
  presence: "mentioned-only",
  likelyCluster: "shediao-mentioned-only",
  decisionReason: "在指定版本中只通过回忆、传闻或身世说明出现，未进入当前场景。",
  appearanceRefs: refs,
};

// Full-book reconciliation pass 1: public indexes are candidate lists only; every item below
// was returned to the designated local edition and classified from its chapter context.
identity("qiao-zhaizhu", "乔寨主", 32, { entityKind: "named-person" });
identity("shi-yanming", "石彦明", 23, { entityKind: "named-person", reason: "第二十三回密室中的骸骨与金牌可归并为武功大夫石彦明，尸身实际进入场景。" });
identity("motugen", "莫图根", 37, { entityKind: "named-person" });
identity("muhammad-khwarazm", "摩诃末", 37, { entityKind: "named-person", refs: [ref(36), ref(37), ref(38)], reason: "花剌子模国王；第三十七回破城时亲自弃城逃走，属实际进入行动链。" });
identity("li-quan", "李全", 40, { entityKind: "named-person" });
identity("yang-miaozhen", "杨妙真", 40, { entityKind: "named-person", aliases: ["杨大小姐"] });

for (const [id, canonicalName, refs, reason] of [
  ["shangguan-jiannan", "上官剑南", [ref(32), ref(39)], "作为铁掌帮前任帮主及裘千仞之师在帮史和劝诫中被追述，未进入当前场景。"],
  ["wang-yanzhang", "王彦章", [ref(35), ref(36)], "只作为铁枪庙所祭五代名将被提及。"],
  ["zhao-kuo", "赵扩", [ref(2)], "只以当今宁宗之名被完颜洪烈言及。"],
  ["huang-shang", "黄裳", [ref(16), ref(17), ref(25), ref(31)], "只在九阴真经来历中被追述。"],
  ["shi-miyuan", "史弥远", [ref(13), ref(16), ref(25), ref(40)], "只以南宋宰相身份被传话或叙述。"],
  ["li-fu", "李福", [ref(40)], "作为李全之兄及忠义军内乱死者被追述。"],
  ["liu-qi", "刘锜", [ref(40)], "作为南宋抗金名将被叙述提及。"],
  ["yu-yunwen", "虞允文", [ref(40)], "作为南宋抗金名将被叙述提及。"],
  ["zhang-zhijing", "张志敬", [ref(35)], "仅在全真教第三代弟子举例中被提及。"],
  ["wang-zhitan", "王志坦", [ref(35)], "仅在全真教第三代弟子举例中被提及。"],
  ["qi-zhicheng", "祁志诚", [ref(35)], "仅在全真教第三代弟子举例中被提及。"],
  ["zhang-zhixian", "张志仙", [ref(35)], "仅在全真教第三代弟子举例中被提及。"],
  ["zhao-zhijing", "赵志敬", [ref(35)], "仅在全真教第三代弟子举例中被提及。"],
  ["zhen-zhibing", "甄志丙", [ref(35)], "仅在全真教第三代弟子举例中被提及，与本版实际行动的尹志平分离。"],
]) decisions.identities[id] = {
  canonicalName,
  status: "mentioned-only",
  presence: "mentioned-only",
  likelyCluster: "shediao-mentioned-only",
  decisionReason: reason,
  appearanceRefs: refs,
};

const addIds = (chapterNumber, field, ids) => {
  const row = decisions.chapters[String(chapterNumber)];
  row[field] = [...new Set([...row[field], ...ids])];
};
addIds(23, "acceptedCharacterIds", ["shi-yanming"]);
addIds(32, "acceptedCharacterIds", ["qiao-zhaizhu"]);
addIds(32, "mentionedOnlyIds", ["shangguan-jiannan"]);
addIds(35, "mentionedOnlyIds", ["wang-yanzhang", "zhang-zhijing", "wang-zhitan", "qi-zhicheng", "zhang-zhixian", "zhao-zhijing", "zhen-zhibing"]);
addIds(36, "acceptedCharacterIds", ["muhammad-khwarazm"]);
addIds(37, "acceptedCharacterIds", ["motugen", "muhammad-khwarazm"]);
addIds(38, "mentionedOnlyIds", ["muhammad-khwarazm"]);
addIds(39, "mentionedOnlyIds", ["shangguan-jiannan"]);
addIds(40, "acceptedCharacterIds", ["li-quan", "yang-miaozhen"]);
addIds(40, "mentionedOnlyIds", ["shi-miyuan", "li-fu", "liu-qi", "yu-yunwen"]);
addIds(2, "mentionedOnlyIds", ["zhao-kuo"]);
for (const n of [16, 17, 25, 31]) addIds(n, "mentionedOnlyIds", ["huang-shang"]);

// Full-book reconciliation pass 2: title/role and chapter-tail rescan.
identity("genghis-scribe-ch36", "成吉思汗书记", 36);
identity("qingzhou-gate-officer-ch40", "青州守城官", 40);
identity("mongol-vanguard-chiliarch-ch40", "蒙古先锋千夫长", 40);
identity("mongol-rear-myriarch-ch40", "蒙古后队万夫长", 40);
addIds(36, "acceptedCharacterIds", ["genghis-scribe-ch36"]);
addIds(40, "acceptedCharacterIds", ["qingzhou-gate-officer-ch40", "mongol-vanguard-chiliarch-ch40", "mongol-rear-myriarch-ch40"]);

decisions.sweeps = [
  {
    id: "full-book-reconciliation-1",
    focus: "公开人物索引、具名人物、别名和版本消歧反查",
    completedAt: "2026-08-27",
    baselineAppeared: 148,
    addedAppeared: 6,
    addedMentionedOnly: 15,
    addedCollectives: 0,
    additionRate: 6 / 148,
    saturated: false,
    notes: "新增乔寨主、石彦明、莫图根、摩诃末、李全、杨妙真；新增比例高于1%，因此不计为饱和轮。",
  },
  {
    id: "full-book-reconciliation-2",
    focus: "称谓角色、组合展开、转场与章节尾部独立扫漏",
    completedAt: "2026-08-27",
    baselineAppeared: 154,
    addedAppeared: 4,
    addedMentionedOnly: 0,
    addedCollectives: 0,
    additionRate: 4 / 154,
    saturated: false,
    notes: "新增西征书记及青州战事三个可区分称谓角色；新增比例高于1%，继续执行两轮独立饱和检查。",
  },
  {
    id: "saturation-check-1",
    focus: "40回首尾、场景转换、人名后缀与未归并称谓再扫",
    completedAt: "2026-08-27",
    baselineAppeared: 158,
    addedAppeared: 0,
    addedMentionedOnly: 0,
    addedCollectives: 0,
    additionRate: 0,
    saturated: true,
    notes: "无新增实际出场人物。",
  },
  {
    id: "saturation-check-2",
    focus: "已接受身份的全文反查、组合成员和仅提及分层复核",
    completedAt: "2026-08-27",
    baselineAppeared: 158,
    addedAppeared: 0,
    addedMentionedOnly: 0,
    addedCollectives: 0,
    additionRate: 0,
    saturated: true,
    notes: "连续第二轮无新增实际出场人物，满足低于1%的饱和条件。",
  },
];

await writeFile(decisionsPath, `${JSON.stringify(decisions, null, 2)}\n`);
console.log(`Applied manual Shediao audit overlays through chapter ${Math.max(...Object.keys(decisions.chapters).map(Number))}.`);
