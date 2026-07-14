/**
 * 水墨江湖 · 数据聚合
 * 合并五部小说人物，处理跨书人物去重
 */
import type { BookId, Character, Relation } from "./types";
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
  return `${a}_${b}_${r.type}`;
};

const uniqueRelationsMap = new Map<string, Relation>();
const addRelations = (rels: Relation[]) => {
  for (const r of rels) {
    const key = relationKey(r);
    if (!uniqueRelationsMap.has(key)) {
      uniqueRelationsMap.set(key, r);
    }
  }
};

addRelations(tianlongRelations);
addRelations(shediaoRelations);
addRelations(shendiaoRelations);
addRelations(xiaoaoRelations);
addRelations(yitianRelations);
addRelations(ludingjiRelations);
addRelations(remainingRelations);
addRelations(crossBookRelations);

export const allRelations: Relation[] = Array.from(uniqueRelationsMap.values());

export const characterMap = mergedCharactersMap;

/** 按书目筛选人物 */
export function getCharactersByBook(book: BookId | "all"): Character[] {
  if (book === "all") return allCharacters;
  return allCharacters.filter((c) => c.books.includes(book));
}

/** 按书目筛选关系（两端人物都在该书中才保留） */
export function getRelationsByBook(book: BookId | "all"): Relation[] {
  if (book === "all") return allRelations;
  const ids = new Set(getCharactersByBook(book).map((c) => c.id));
  return allRelations.filter((r) => ids.has(r.source) && ids.has(r.target));
}

/** 获取某人物的所有关系 */
export function getRelationsOfCharacter(id: string): Relation[] {
  return allRelations.filter((r) => r.source === id || r.target === id);
}
