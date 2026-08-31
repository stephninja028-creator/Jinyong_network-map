import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

// Manual, corpus-backed decisions. Indexes are the stable 1-based candidate numbers in
// research/<book>/relationship-review.json. Omitted candidates are rejected.
const decisions = {
  shendiao: {
    keep: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,22,23,24,25,26,27,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,48,49,50,51,52,53,57,58,59,60,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,91,93],
    refs: {10:"第三十回",11:"第十五回",12:"第十五回",13:"第十三回",14:"第二回",15:"第三回",16:"第四回",17:"第一回",18:"第十五回",19:"第十一回",22:"第三回",23:"第六回",24:"第六回",25:"第四回",26:"第七回",27:"第三十二回",29:"第二十七回",30:"第七回",31:"第四回",32:"第四回",33:"第五回",34:"第五回",35:"第七回",36:"第七回",37:"第七回",38:"第十四回",39:"第三十五回",40:"第三十五回",41:"第三十五回",42:"第十二回",43:"第十二回",44:"第十二回",45:"第十二回",46:"第十二回",48:"第三十六回",49:"第二十三回",50:"第三回",51:"第二十二回",52:"第二十二回",53:"第二十二回",57:"第三十五回",58:"第四十回",59:"第三十四回",60:"第二十回",62:"第十九回",63:"第二十回",64:"第十九回",65:"第十九回",66:"第十九回",67:"第十九回",68:"第十九回",69:"第十九回",70:"第二十回",71:"第三十三回",72:"第三十五回",73:"第三十五回",74:"第三十五回",75:"第三十八回",76:"第二十一回",77:"第二十一回",78:"第二十一回",79:"第二十一回",80:"第二十三回",81:"第二十三回",82:"第三十二回",83:"第三十二回",84:"第三十三回",85:"第二十九回",86:"第三十回",87:"第三十三回",88:"第三十四回",89:"第三十六回",91:"第三十九回",93:"第三十六回"},
    overrides: {
      13:{category:"master",label:"师徒·逐出师门",direction:"source-to-target"},
      14:{category:"family",label:"父执·视若己出",direction:"bidirectional"},
      15:{category:"master",label:"授读诗书·心存防备",direction:"source-to-target"},
      19:{category:"friendship",label:"华山忘年交",direction:"bidirectional"},
      22:{category:"allegiance",label:"帮主与属下",direction:"target-to-source"},
      23:{category:"romance",label:"师徒成婚",direction:"bidirectional"},
      24:{category:"master",label:"授艺师父",direction:"source-to-target"},
      25:{category:"master",label:"名义师徒·苛待",direction:"source-to-target"},
      27:{category:"conflict",label:"伤害·以死相护",direction:"bidirectional"},
      29:{category:"betrayal",label:"同门要挟",direction:"target-to-source"},
      30:{category:"master",label:"授艺师父",direction:"source-to-target"},
      33:{category:"family",label:"抚养照料",direction:"bidirectional"},
      35:{category:"succession",label:"古墓派祖师传承",direction:"source-to-target"},
      37:{category:"succession",label:"主仆·衣钵传承",direction:"source-to-target"},
      39:{category:"romance",label:"夫妻",direction:"bidirectional"},
      40:{category:"romance",label:"夫妻",direction:"bidirectional"},
      41:{category:"romance",label:"夫妻",direction:"bidirectional"},
      49:{category:"friendship",label:"生死相伴",direction:"bidirectional"},
      50:{category:"encounter",label:"铁枪庙旧事证人",direction:"bidirectional"},
      51:{category:"alliance",label:"舍身解围",direction:"bidirectional"},
      52:{category:"alliance",label:"军营解围",direction:"bidirectional"},
      59:{category:"encounter",label:"助其化解旧怨",direction:"bidirectional"},
      60:{category:"romance",label:"单恋·舍命相救",direction:"source-to-target"},
      62:{category:"family",label:"夫妻·反目成仇",direction:"bidirectional"},
      66:{category:"romance",label:"私情·负心杀害",direction:"bidirectional"},
      71:{category:"romance",label:"单恋·终身难忘",direction:"source-to-target"},
      75:{category:"master",label:"收徒·舍身相救",direction:"source-to-target"},
      80:{category:"friendship",label:"故主与遗侣",direction:"bidirectional"},
      81:{category:"succession",label:"剑冢遗刻传承",direction:"source-to-target"},
      82:{category:"family",label:"师兄弟",direction:"bidirectional"},
      87:{category:"encounter",label:"引见神雕侠",direction:"bidirectional"},
      88:{category:"friendship",label:"治伤结交",direction:"bidirectional"},
      93:{category:"alliance",label:"襄阳共抗蒙古",direction:"bidirectional"}
    }
  },
  yitian: {
    keep: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,24,25,26,27,28,29,30,31,32,33,34,35,37,38,39,40,41,42,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,98],
    refs: {1:"第三章",2:"第二章",3:"第三章",4:"第三章",5:"第三章",6:"第三章",7:"第三章",8:"第三章",9:"第八章",10:"第八章",11:"第八章",12:"第八章",13:"第八章",14:"第七章",15:"第八章",16:"第三十五章",17:"第八章",18:"第八章",19:"第十一章",20:"第八章",21:"第八章",22:"第二十四章",24:"第十九章",25:"第二十章",26:"第十三章",27:"第十章",28:"第十章",29:"第三十四章",30:"第二十七章",31:"第十一章",32:"第三十七章",33:"第二十一章",34:"第十三章",35:"第十一章",37:"第十三章",38:"第三十五章",39:"第十五章",40:"第十五章",41:"第十三章",42:"第十三章",44:"第十九章",45:"第二十章",46:"第二十九章",47:"第十五章",48:"第十六章",49:"第四十章",50:"第十六章",51:"第十七章",52:"第十六章",53:"第十六章",54:"第十六章",55:"第十六章",56:"第二十章",57:"第十六章",58:"第二十章",59:"第二十章",60:"第二十章",61:"第二十章",62:"第三十一章",63:"第三十一章",64:"第三十七章",65:"第三十七章",66:"第三十七章",67:"第二十一章",68:"第十九章",69:"第十九章",70:"第二十章",71:"第二十九章",72:"第二十九章",73:"第四十章",74:"第二十四章",75:"第二十四章",76:"第二十四章",77:"第二十四章",78:"第二十五章",79:"第二十四章",80:"第二十六章",81:"第二十六章",82:"第二十六章",83:"第二十六章",84:"第二十六章",85:"第二十六章",86:"第二十六章",87:"第二十六章",88:"第二十六章",89:"第三十三章",90:"第三十一章",91:"第三十三章",92:"第三十三章",93:"第三十八章",94:"第三十六章",95:"第三十六章",96:"第三十六章",98:"第三十六章"},
    overrides: {
      2:{category:"conflict",label:"少林较技·败后践诺",direction:"bidirectional"},
      9:{category:"romance",label:"夫妻·同生共死",direction:"bidirectional"},
      10:{category:"sworn",label:"结义兄弟",direction:"bidirectional"},
      11:{category:"sworn",label:"结义兄妹",direction:"bidirectional"},
      12:{category:"encounter",label:"舍身感化",direction:"bidirectional"},
      14:{category:"master",label:"授业恩师·血海深仇",direction:"source-to-target"},
      15:{category:"betrayal",label:"借刀蒙骗",direction:"target-to-source"},
      22:{category:"master",label:"太师父·传授太极",direction:"target-to-source"},
      24:{category:"conflict",label:"旧爱成婚·蓄意复仇",direction:"bidirectional"},
      25:{category:"succession",label:"遗命暂摄教主",direction:"source-to-target"},
      26:{source:"miejueshishai",target:"jixiaofu",category:"master",label:"师徒·杀徒清门",direction:"source-to-target"},
      27:{category:"romance",label:"婚约未成",direction:"bidirectional"},
      29:{category:"romance",label:"相恋·婚变决裂",direction:"bidirectional"},
      30:{source:"miejueshishai",target:"zhouzhiruo",category:"master",label:"师徒·逼誓传位",direction:"source-to-target"},
      34:{source:"huqingniu",target:"zhangwuji",category:"master",label:"蝶谷授医",direction:"source-to-target"},
      35:{category:"friendship",label:"救命相交",direction:"bidirectional"},
      38:{category:"romance",label:"夫妻",direction:"bidirectional"},
      41:{category:"romance",label:"相恋·生女",direction:"bidirectional"},
      45:{category:"allegiance",label:"教主与光明左使",direction:"source-to-target"},
      46:{category:"family",label:"夫妻",direction:"bidirectional"},
      47:{category:"family",label:"夫妻",direction:"bidirectional"},
      55:{category:"romance",label:"幼年婚约·单恋",direction:"target-to-source"},
      58:{category:"alliance",label:"救命·护教",direction:"bidirectional"},
      64:{category:"betrayal",label:"徒孙叛门",direction:"source-to-target"},
      65:{category:"romance",label:"单恋·受其利用",direction:"source-to-target"},
      69:{category:"romance",label:"旧情私通",direction:"bidirectional"},
      70:{category:"allegiance",label:"教主与五散人",direction:"target-to-source"},
      71:{category:"romance",label:"彼此倾心·远隔波斯",direction:"bidirectional"},
      73:{category:"romance",label:"相恋·执手归隐",direction:"bidirectional"},
      74:{source:"zhaomin",target:"fangdongbai",category:"allegiance",label:"郡主与王府高手",direction:"source-to-target"},
      75:{source:"zhaomin",target:"aer",category:"allegiance",label:"郡主与王府高手",direction:"source-to-target"},
      76:{source:"zhaomin",target:"asan",category:"allegiance",label:"郡主与王府高手",direction:"source-to-target"},
      77:{source:"asan",target:"yudaiyan",category:"conflict",label:"大力金刚指致残",direction:"source-to-target"},
      80:{category:"allegiance",label:"教主与光明右使",direction:"source-to-target"},
      85:{source:"zhaomin",target:"luzhangke",category:"allegiance",label:"郡主与王府高手",direction:"source-to-target"},
      86:{source:"zhaomin",target:"hebiweng",category:"allegiance",label:"郡主与王府高手",direction:"source-to-target"},
      87:{category:"family",label:"师兄弟",direction:"bidirectional"},
      90:{category:"betrayal",label:"胁迫操纵",direction:"source-to-target"},
      92:{category:"alliance",label:"出手援助",direction:"bidirectional"},
      95:{category:"alliance",label:"金刚伏魔圈同修",direction:"bidirectional"},
      96:{category:"alliance",label:"金刚伏魔圈同修",direction:"bidirectional"}
    }
  }
};

for (const [book, config] of Object.entries(decisions)) {
  const path = resolve(root, "research", book, "relationship-review.json");
  const doc = JSON.parse(await readFile(path, "utf8"));
  const keep = new Set(config.keep);
  doc.reviewedAt = new Date().toISOString();
  doc.reviewMethod = "逐边核对指定版本正文；共同出场不作为关系证据；不确定关系予以删除。";
  doc.candidates = doc.candidates.map((candidate, zeroIndex) => {
    const index = zeroIndex + 1;
    if (!keep.has(index)) return {...candidate, review:{status:"rejected",reason:"无足够直接证据，或旧关系的对象/类型不准确。"}};
    const override = config.overrides[index] ?? {};
    const ref = config.refs[index] ?? candidate.oldEvidenceRef;
    return {...candidate, review:{status:"accepted",source:override.source ?? candidate.source,target:override.target ?? candidate.target,category:override.category ?? ({mentor:"master",love:"romance",ally:"alliance",other:"encounter"}[candidate.proposedCategory] ?? candidate.proposedCategory),label:override.label ?? candidate.proposedLabel,direction:override.direction ?? (["family","romance","friendship","alliance","rival"].includes(override.category ?? candidate.proposedCategory)?"bidirectional":"source-to-target"),confidence:5,evidenceRefs:[ref],note:`${ref}直接呈现“${override.label ?? candidate.proposedLabel}”关系。`}};
  });
  await writeFile(path, `${JSON.stringify(doc, null, 2)}\n`);
  console.log(`${book}: ${config.keep.length} accepted, ${doc.candidates.length-config.keep.length} rejected`);
}
