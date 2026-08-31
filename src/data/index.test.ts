import { describe, expect, it } from "vitest";
import {
  allCharacters,
  allRelations,
  characterMap,
  getCharacterForBook,
  getCharacterAliases,
  getCharactersByBook,
  getPeopleByBook,
  getRelationsByBook,
  getRelationsOfCharacter,
  getVerifiedRelationsByBook,
  getVerifiedRelationsOfCharacter,
} from "./index";
import { SHEDIAO_TOPICS } from "./shediaoTopics";

describe("Jin Yong data integrity", () => {
  it("uses unique character ids", () => {
    const ids = allCharacters.map((character) => character.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps every relationship endpoint valid", () => {
    const relationIds = allRelations.map((relation) => relation.id);
    expect(new Set(relationIds).size).toBe(relationIds.length);
    for (const relation of allRelations) {
      expect(relation.id).toMatch(/^(rel-|ch\d+-)/);
      expect(characterMap.has(relation.source), relation.source).toBe(true);
      expect(characterMap.has(relation.target), relation.target).toBe(true);
      expect(relation.books?.length, JSON.stringify(relation)).toBeGreaterThan(0);
    }
  });

  it("keeps Shediao relationships inside Shediao", () => {
    const shediaoIds = new Set(
      getCharactersByBook("shediao").map((character) => character.id),
    );
    for (const relation of getRelationsByBook("shediao")) {
      expect(relation.books).toContain("shediao");
      expect(shediaoIds.has(relation.source)).toBe(true);
      expect(shediaoIds.has(relation.target)).toBe(true);
    }
  });

  it("keeps collective audit records out of person-facing Shediao data", () => {
    const people = getPeopleByBook("shediao");
    expect(people).toHaveLength(215);
    expect(people.every((character) => character.entityKind !== "collective")).toBe(true);
    expect(people.filter((character) => character.presence === "appeared")).toHaveLength(158);
    expect(people.filter((character) => character.presence === "mentioned-only")).toHaveLength(57);
  });

  it("uses only evidenced verified relations in the Shediao product views", () => {
    const relations = getVerifiedRelationsByBook("shediao");
    expect(relations).toHaveLength(100);
    expect(relations.every((relation) => relation.auditStatus === "verified")).toBe(true);
    expect(relations.every((relation) => relation.evidenceRefs?.length)).toBe(true);
    expect(relations.map((relation) => relation.id)).toContain("ch1-guo-li-marriage");
    expect(relations.map((relation) => relation.id)).not.toContain(
      "rel-guoxiaotian-liping-family-tk3y0j",
    );
  });

  it("uses the manually reviewed Shendiao and Yitian relationship sets", () => {
    const shendiao = getVerifiedRelationsByBook("shendiao");
    const yitian = getVerifiedRelationsByBook("yitian");
    expect(shendiao).toHaveLength(83);
    expect(yitian).toHaveLength(94);
    expect([...shendiao, ...yitian].every((relation) => relation.evidenceRefs?.length)).toBe(true);

    expect(shendiao).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ source: "haodatong", target: "zhaozhijing" }),
      expect.objectContaining({ source: "menge", target: "nimoxing" }),
    ]));
    expect(shendiao).toEqual(expect.arrayContaining([
      expect.objectContaining({ source: "zhaozhijing", target: "zhenzhibing", type: "betrayal" }),
    ]));

    expect(yitian).toEqual(expect.arrayContaining([
      expect.objectContaining({ source: "miejueshishai", target: "jixiaofu", type: "master" }),
      expect.objectContaining({ source: "miejueshishai", target: "zhouzhiruo", type: "master" }),
      expect.objectContaining({ source: "huqingniu", target: "zhangwuji", type: "master" }),
      expect.objectContaining({ source: "zhaomin", target: "luzhangke", type: "service" }),
      expect.objectContaining({ source: "asan", target: "yudaiyan", type: "enemy" }),
    ]));
    expect(yitian).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ source: "miejueshishai", target: "guhongzi", type: "lover" }),
    ]));
  });

  it("keeps the Shediao map card on the same verified relation set as the archive page", () => {
    const verified = getVerifiedRelationsOfCharacter("guojing", "shediao");
    const legacyAndVerified = getRelationsOfCharacter("guojing", "shediao");

    expect(verified).toHaveLength(34);
    expect(legacyAndVerified.length).toBeGreaterThan(verified.length);
    expect(verified.every((relation) => relation.evidenceRefs?.length)).toBe(true);
  });

  it("never exposes internal cluster slugs as Shediao factions", () => {
    const rawSlug = /^[a-z0-9]+(?:-[a-z0-9]+)+$/;
    for (const character of getPeopleByBook("shediao")) {
      expect(character.faction, character.name).not.toMatch(rawSlug);
    }
  });

  it("keeps cross-book-only family relations out while retaining infant Yang Guo's Shediao scene", () => {
    const relatedIds = getRelationsOfCharacter("guojing", "shediao").flatMap(
      (relation) => [relation.source, relation.target],
    );
    expect(relatedIds).not.toContain("guoxiang");
    expect(relatedIds).toContain("yangguo");
  });

  it("uses the book-specific Guo Jing biography", () => {
    const guoJing = characterMap.get("guojing");
    expect(guoJing).toBeDefined();
    const profile = getCharacterForBook(guoJing!, "shediao");
    expect(profile.bio).not.toContain("殉国于襄阳");
    expect(profile.role).toContain("射雕英雄");
    expect(profile.books).toEqual(["shediao"]);
  });

  it("does not leak Shendiao profiles into audited Shediao character pages", () => {
    const fisherman = getCharacterForBook(characterMap.get("diancang-yuyin")!, "shediao");
    const yangGuo = getCharacterForBook(characterMap.get("yangguo")!, "shediao");

    expect(fisherman.name).toBe("渔人");
    expect(getCharacterAliases(fisherman)).not.toContain("点苍渔隐");
    expect(fisherman.bio).not.toContain("绝情谷");
    expect(fisherman.skills).toEqual([]);
    expect(yangGuo.bio).not.toContain("小龙女");
    expect(yangGuo.bio).toContain("郭靖为他取名杨过");
    expect(yangGuo.firstAppearance).toBe("第四十回");
  });

  it("retains curated same-book profiles when audit metadata verifies them", () => {
    const ouyangKe = getCharacterForBook(characterMap.get("ouyangke")!, "shediao");

    expect(ouyangKe.faction).toContain("白驼山");
    expect(ouyangKe.role).toContain("少主");
    expect(ouyangKe.skills).toContain("灵蛇拳");
    expect(ouyangKe.bio).toContain("欧阳锋");
    expect(ouyangKe.auditStatus).toBe("verified");
    expect(ouyangKe.firstAppearance).toBeTruthy();
  });

  it("gives every appearing Shediao person a user-facing profile", () => {
    const appearing = getPeopleByBook("shediao").filter(
      (character) => character.presence === "appeared",
    );

    expect(appearing.filter((character) => character.faction === "《射雕英雄传》"))
      .toEqual([]);
    expect(appearing.filter(
      (character) => character.bio === "已在人工复核章节确认实际进入场景。",
    )).toEqual([]);
  });

  it("keeps the Five Greats' identities and signature skills aligned", () => {
    const expected = [
      ["huangyaoshi", "桃花岛", "弹指神通"],
      ["ouyangfeng", "白驼山", "蛤蟆功"],
      ["hongqigong", "丐帮", "降龙十八掌"],
      ["yideng", "大理", "一阳指"],
      ["wangchongyang", "全真教", "先天功"],
    ] as const;

    for (const [id, faction, skill] of expected) {
      const character = characterMap.get(id);
      expect(character, id).toBeDefined();
      const profile = getCharacterForBook(character!, "shediao");
      expect(profile.faction, id).toContain(faction);
      expect(profile.skills, id).toContain(skill);
    }
  });

  it("uses names from the selected third-revision corpus", () => {
    expect(getCharacterForBook(characterMap.get("fengheng")!, "shediao")).toMatchObject({
      name: "黄夫人",
      alias: "阿衡",
    });
    expect(getCharacterForBook(characterMap.get("wu-mianfeng")!, "shediao").name).toBe("武罡风");
    expect(getCharacterForBook(characterMap.get("jochi")!, "shediao").name).toBe("朮赤");
    expect(getCharacterForBook(characterMap.get("boorchu")!, "shediao").name).toBe("博尔朮");
    expect(getCharacterForBook(characterMap.get("borokhula")!, "shediao").name).toBe("博尔忽");
  });

  it("keeps every Shediao topic complete", () => {
    for (const topic of SHEDIAO_TOPICS) {
      expect(topic.characterIds.length, topic.name).toBeGreaterThanOrEqual(5);
      for (const id of topic.characterIds) {
        const character = characterMap.get(id);
        expect(character, `${topic.name}: ${id}`).toBeDefined();
        expect(character?.books, `${topic.name}: ${id}`).toContain("shediao");
      }
    }
  });

  it("normalizes legacy and structured aliases for search", () => {
    const yangKang = characterMap.get("yangkang");
    expect(yangKang).toBeDefined();
    expect(getCharacterAliases(yangKang!)).toEqual(
      expect.arrayContaining(["完颜康", "小王爷"]),
    );
  });

  it("keeps relationship evidence fields valid when present", () => {
    for (const relation of allRelations) {
      if (relation.confidence !== undefined) {
        expect(relation.confidence).toBeGreaterThanOrEqual(1);
        expect(relation.confidence).toBeLessThanOrEqual(5);
      }
      for (const ref of relation.evidenceRefs ?? []) {
        expect(ref).toMatch(/^第[一二三四五六七八九十百〇零\d]+[回章]$/);
      }
    }
  });
});
