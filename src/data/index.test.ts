import { describe, expect, it } from "vitest";
import {
  allCharacters,
  allRelations,
  characterMap,
  getCharacterForBook,
  getCharactersByBook,
  getRelationsByBook,
  getRelationsOfCharacter,
} from "./index";
import { SHEDIAO_TOPICS } from "./shediaoTopics";

describe("Jin Yong data integrity", () => {
  it("uses unique character ids", () => {
    const ids = allCharacters.map((character) => character.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps every relationship endpoint valid", () => {
    for (const relation of allRelations) {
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

  it("does not leak Shendiao family relations into Guo Jing's Shediao card", () => {
    const relatedIds = getRelationsOfCharacter("guojing", "shediao").flatMap(
      (relation) => [relation.source, relation.target],
    );
    expect(relatedIds).not.toContain("guoxiang");
    expect(relatedIds).not.toContain("yangguo");
  });

  it("uses the book-specific Guo Jing biography", () => {
    const guoJing = characterMap.get("guojing");
    expect(guoJing).toBeDefined();
    const profile = getCharacterForBook(guoJing!, "shediao");
    expect(profile.bio).not.toContain("殉国于襄阳");
    expect(profile.role).toContain("射雕英雄");
    expect(profile.books).toEqual(["shediao"]);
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
    expect(getCharacterForBook(characterMap.get("boorchu")!, "shediao").name).toBe("博尔忽");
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
});
