import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const decisionsPath = resolve(projectRoot, "research/shendiao/manual-decisions.json");
const decisions = JSON.parse(await readFile(decisionsPath, "utf8"));

const candidates = [
  ["wu-sanniang", "武三娘"],
  ["li-zhichang", "李志常"],
  ["shi-bowei", "史伯威"],
  ["yelv-jin", "耶律晋"],
  ["shi-jiqiang", "史季强"],
  ["liu-chuxuan", "刘处玄"],
  ["wang-zhitan", "王志坦"],
  ["song-defang", "宋德方"],
  ["shi-zhongmeng", "史仲猛"],
  ["shen-zhifan", "申志凡"],
  ["yelv-chucai", "耶律楚材"],
  ["xiaolian-gui", "笑脸鬼"],
  ["qi-zhicheng", "祁志诚"],
  ["zhang-zhiguang", "张志光"],
  ["qinglingzi", "青灵子"],
  ["ding-daquan", "丁大全"],
  ["zicong", "子聪"],
  ["shashen-gui", "煞神鬼"],
  ["diaosi-gui", "吊死鬼"],
  ["song-wu", "宋五"],
  ["lan-tianhe", "蓝天和"],
  ["cui-zhifang", "崔志方"],
  ["xiao-wang-jiangjun", "小王将军"],
  ["xiao-bangtou", "小棒头"],
  ["tong-dahai", "童大海"],
  ["shengyin-shitai", "圣因师太"],
  ["saduo", "萨多"],
  ["renchuzi", "人厨子"],
  ["chen-dafang", "陈大方"],
  ["zhang-yimang", "张一氓"],
  ["wang-shisan", "王十三"],
  ["wang-weizhong", "王惟忠"],
  ["jueyuan", "觉远"],
  ["agen", "阿根"],
  ["wuchang-gui", "无常鬼"],
  ["sangmen-gui", "丧门鬼"],
  ["han-wugou", "韩无垢"],
  ["eerduo", "鄂尔多"],
  ["hongqiao-gui", "红俏鬼"],
  ["taozhai-gui", "讨债鬼"],
  ["lei-meng", "雷猛"],
  ["jiusisheng", "九死生"],
  ["cuiming-gui", "催命鬼"],
  ["zhang-ershu", "张二叔"],
  ["shi-mengjie", "史孟捷"],
  ["gourou-toutuo", "狗肉头陀"],
  ["huang-yipao", "黄一炮"],
  ["tanhua-dashi", "昙华大师"],
  ["zhao-laojueye", "赵老爵爷"],
  ["longya-toutuo", "聋哑头陀"],
  ["he-shiwo", "何师我"],
  ["yelv-zhu", "耶律铸"],
  ["kubilai", "忽必烈"],
  ["liu-bingzhong", "刘秉忠"],
  ["zhang-junbao", "张君宝"],
  ["jueyuan-dashi", "觉远大师"],
  ["huang-yipao-alt", "黄一砲"],
];

for (const [id, canonicalName] of candidates) {
  decisions.identities[id] ??= {
    canonicalName,
    status: "unreviewed",
    entityKind: "named-person",
    presence: "unresolved",
    likelyCluster: "shendiao-public-index-candidate",
    decisionReason: "公开人物索引反查候选；待用户提供原著核对。",
    appearanceRefs: [],
  };
}

await writeFile(decisionsPath, `${JSON.stringify(decisions, null, 2)}\n`);
console.log(`Seeded ${candidates.length} public-index candidates for 《神雕侠侣》.`);
