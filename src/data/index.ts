/**
 * 水墨江湖 · 数据聚合
 * 合并五部小说人物，处理跨书人物去重
 */
import type { BookId, Character, CharacterProfile, Relation } from "./types";
import { tianlongCharacters, tianlongRelations } from "./tianlong";
import { shediaoCharacters, shediaoRelations } from "./shediao";
import {
  shendiaoCharacters,
  shendiaoRelations,
  crossBookRelations,
} from "./shendiao";
import { xiaoaoCharacters, xiaoaoRelations } from "./xiaoao";
import { yitianCharacters, yitianRelations } from "./yitian";
import { ludingjiCharacters, ludingjiRelations } from "./ludingji";
import { remainingCharacters, remainingRelations } from "./remaining_books";

export * from "./types";

// 合并并去重所有人物
const mergedCharactersMap = new Map<string, Character>();

const addCharacters = (chars: Character[]) => {
  for (const c of chars) {
    if (mergedCharactersMap.has(c.id)) {
      const existing = mergedCharactersMap.get(c.id)!;
      // 合并书籍标签并去重
      const booksSet = new Set<BookId>([...existing.books, ...c.books]);
      existing.books = Array.from(booksSet);
      // 优先保留更详尽的技能与生平
      if (c.skills && c.skills.length > (existing.skills?.length || 0)) {
        existing.skills = c.skills;
      }
      if (c.bio.length > existing.bio.length) {
        existing.bio = c.bio;
      }
      existing.profiles = { ...existing.profiles, ...c.profiles };
    } else {
      // 浅拷贝以防修改原始数据文件
      mergedCharactersMap.set(c.id, { ...c, books: [...c.books] });
    }
  }
};

addCharacters(tianlongCharacters);
addCharacters(shediaoCharacters);
addCharacters(shendiaoCharacters);
addCharacters(xiaoaoCharacters);
addCharacters(yitianCharacters);
addCharacters(ludingjiCharacters);
addCharacters(remainingCharacters);

export const allCharacters: Character[] = Array.from(mergedCharactersMap.values());

// 去重关系线
const relationKey = (r: Relation) => {
  const [a, b] = [r.source, r.target].sort();
  return `${a}_${b}_${r.type}_${[...(r.books ?? [])].sort().join("-")}`;
};

const uniqueRelationsMap = new Map<string, Relation>();
const addRelations = (rels: Relation[], books: BookId[]) => {
  for (const r of rels) {
    const source = mergedCharactersMap.get(r.source);
    const target = mergedCharactersMap.get(r.target);
    const inferredBooks = books.filter(
      (book) => source?.books.includes(book) && target?.books.includes(book),
    );
    const relation = {
      ...r,
      books: r.books ?? (books.length === 1 ? books : inferredBooks),
    };
    const key = relationKey(relation);
    if (!uniqueRelationsMap.has(key)) {
      uniqueRelationsMap.set(key, relation);
    }
  }
};

addRelations(tianlongRelations, ["tianlong"]);
addRelations(shediaoRelations, ["shediao"]);
addRelations(shendiaoRelations, ["shendiao"]);
addRelations(xiaoaoRelations, ["xiaoao"]);
addRelations(yitianRelations, ["yitian"]);
addRelations(ludingjiRelations, ["ludingji"]);
addRelations(remainingRelations, [
  "feihuwaizhuan",
  "xueshanfeihu",
  "lianchengjue",
  "baimaxiaoxifeng",
  "shujianenchoulu",
  "xiakexing",
  "bixuejian",
  "yuanyangdao",
]);
addRelations(crossBookRelations, ["shendiao"]);

export const allRelations: Relation[] = Array.from(uniqueRelationsMap.values());

export const characterMap = mergedCharactersMap;

export function getCharacterProfile(
  character: Character,
  book?: BookId | "all",
): CharacterProfile {
  if (book && book !== "all" && character.profiles?.[book]) {
    return character.profiles[book]!;
  }
  return {
    faction: character.faction,
    role: character.role,
    skills: character.skills,
    bio: character.bio,
  };
}

export function getCharacterForBook(
  character: Character,
  book?: BookId | "all",
): Character {
  const profile = getCharacterProfile(character, book);
  return {
    ...character,
    ...profile,
    books: book && book !== "all" ? [book] : character.books,
  };
}

/** 按书目筛选人物 */
export function getCharactersByBook(book: BookId | "all"): Character[] {
  if (book === "all") return allCharacters;
  return allCharacters
    .filter((c) => c.books.includes(book))
    .map((c) => getCharacterForBook(c, book));
}

/** 按书目筛选关系（两端人物都在该书中才保留） */
export function getRelationsByBook(book: BookId | "all"): Relation[] {
  if (book === "all") return allRelations;
  const ids = new Set(getCharactersByBook(book).map((c) => c.id));
  return allRelations.filter(
    (r) => r.books?.includes(book) && ids.has(r.source) && ids.has(r.target),
  );
}

/** 获取某人物的所有关系 */
export function getRelationsOfCharacter(
  id: string,
  book: BookId | "all" = "all",
): Relation[] {
  return getRelationsByBook(book).filter(
    (r) => r.source === id || r.target === id,
  );
}
