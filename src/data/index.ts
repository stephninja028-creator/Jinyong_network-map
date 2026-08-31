/**
 * 水墨江湖 · 数据聚合
 * 合并五部小说人物，处理跨书人物去重
 */
import {
  RELATION_STYLES,
  type BookId,
  type Character,
  type CharacterProfile,
  type Relation,
  type ResolvedRelation,
} from "./types";
import { tianlongCharacters, tianlongRelations } from "./tianlong";
import { BOOK_AUDITS } from "./audits";
import { shediaoCharacters, shediaoRelations } from "./shediao";
import {
  auditedShediaoCharacters,
  auditedShediaoRelations,
} from "./shediaoAudit.generated";
import {
  shendiaoCharacters,
  shendiaoRelations,
  crossBookRelations,
} from "./shendiao";
import { auditedShendiaoCharacters, auditedShendiaoRelations } from "./shendiaoAudit.generated";
import { xiaoaoCharacters, xiaoaoRelations } from "./xiaoao";
import { yitianCharacters, yitianRelations } from "./yitian";
import { auditedYitianCharacters, auditedYitianRelations } from "./yitianAudit.generated";
import { ludingjiCharacters, ludingjiRelations } from "./ludingji";
import { remainingCharacters, remainingRelations } from "./remaining_books";

export * from "./types";
export * from "./audits";

const verifiedBookProfile = (
  character: Character,
  existingProfile?: CharacterProfile,
): CharacterProfile => ({
  faction: existingProfile?.faction ?? character.faction,
  role: existingProfile?.role ?? character.role,
  skills: existingProfile?.skills ?? character.skills ?? [],
  bio: existingProfile?.bio ?? character.bio,
  aliases: character.aliases ?? existingProfile?.aliases ?? [],
  presence: character.presence,
  entityKind: character.entityKind,
  clusterIds: character.clusterIds,
  experiences: character.experiences ?? existingProfile?.experiences,
  firstAppearance: character.firstAppearance,
  lastAppearance: character.lastAppearance,
  appearanceRefs: character.appearanceRefs,
  evidence: character.evidence,
  auditStatus: character.auditStatus,
});

const mergeVerifiedBookProfiles = (
  character: Character,
  profiles: Character["profiles"] = {},
): Character["profiles"] => {
  if (character.auditStatus !== "verified") return profiles;
  const nextProfiles = { ...profiles };
  for (const book of character.books) {
    nextProfiles[book] = verifiedBookProfile(character, nextProfiles[book]);
  }
  return nextProfiles;
};

const baseCharacterProfile = (character: Character): CharacterProfile => ({
  faction: character.faction,
  role: character.role,
  skills: character.skills,
  bio: character.bio,
  aliases: character.aliases,
  presence: character.presence,
  entityKind: character.entityKind,
  clusterIds: character.clusterIds,
  experiences: character.experiences,
  firstAppearance: character.firstAppearance,
  lastAppearance: character.lastAppearance,
  appearanceRefs: character.appearanceRefs,
  evidence: character.evidence,
  auditStatus: character.auditStatus,
});

// 合并并去重所有人物
const mergedCharactersMap = new Map<string, Character>();

const addCharacters = (chars: Character[]) => {
  for (const c of chars) {
    if (mergedCharactersMap.has(c.id)) {
      const existing = mergedCharactersMap.get(c.id)!;
      const existingBooks = [...existing.books];
      const inheritedProfiles = {
        ...existing.profiles,
        ...c.profiles,
      };
      for (const book of c.books) {
        if (!inheritedProfiles[book]) {
          inheritedProfiles[book] = existingBooks.length === 1 && existingBooks[0] === book
            ? baseCharacterProfile(existing)
            : baseCharacterProfile(c);
        }
      }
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
      existing.profiles = mergeVerifiedBookProfiles(c, inheritedProfiles);
      if (c.auditStatus === "verified") {
        existing.aliases = c.aliases;
        existing.presence = c.presence;
        existing.entityKind = c.entityKind;
        existing.clusterIds = c.clusterIds;
        existing.firstAppearance = c.firstAppearance;
        existing.lastAppearance = c.lastAppearance;
        existing.appearanceRefs = c.appearanceRefs;
        existing.evidence = c.evidence;
        existing.auditStatus = c.auditStatus;
      }
    } else {
      // 浅拷贝以防修改原始数据文件
      mergedCharactersMap.set(c.id, {
        ...c,
        books: [...c.books],
        profiles: mergeVerifiedBookProfiles(c, c.profiles),
      });
    }
  }
};

addCharacters(tianlongCharacters);
addCharacters(shediaoCharacters);
addCharacters(auditedShediaoCharacters);
addCharacters(shendiaoCharacters);
addCharacters(auditedShendiaoCharacters);
addCharacters(xiaoaoCharacters);
addCharacters(yitianCharacters);
addCharacters(auditedYitianCharacters);
addCharacters(ludingjiCharacters);
addCharacters(remainingCharacters);

export const allCharacters: Character[] = Array.from(mergedCharactersMap.values());

// 去重关系线
const relationKey = (r: Relation) => {
  const [a, b] = [r.source, r.target].sort();
  return `${a}_${b}_${r.type}_${r.label}_${[...(r.books ?? [])].sort().join("-")}`;
};

const stableHash = (value: string) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
};

const symmetricRelationTypes = new Set<Relation["type"]>([
  "family",
  "lover",
  "sworn",
  "friend",
  "ally",
  "rival",
]);

const resolveRelation = (relation: Relation): ResolvedRelation => {
  const identity = relationKey(relation);
  return {
    ...relation,
    id: relation.id ?? `rel-${relation.source}-${relation.target}-${relation.type}-${stableHash(identity)}`,
    direction:
      relation.direction ??
      (symmetricRelationTypes.has(relation.type) ? "bidirectional" : "directed"),
    quizLabel: relation.quizLabel ?? relation.label ?? RELATION_STYLES[relation.type].label,
    auditStatus: relation.auditStatus ?? "unverified",
    quizEligible: relation.quizEligible ?? false,
  };
};

const uniqueRelationsMap = new Map<string, ResolvedRelation>();
const addRelations = (rels: Relation[], books: BookId[]) => {
  for (const r of rels) {
    const source = mergedCharactersMap.get(r.source);
    const target = mergedCharactersMap.get(r.target);
    const inferredBooks = books.filter(
      (book) => source?.books.includes(book) && target?.books.includes(book),
    );
    const relation = resolveRelation({
      ...r,
      books: r.books ?? (books.length === 1 ? books : inferredBooks),
    });
    const key = relationKey(relation);
    const existing = uniqueRelationsMap.get(key);
    if (
      !existing ||
      (relation.auditStatus === "verified" && existing.auditStatus !== "verified")
    ) {
      uniqueRelationsMap.set(key, relation);
    }
  }
};

addRelations(tianlongRelations, ["tianlong"]);
addRelations(shediaoRelations, ["shediao"]);
addRelations(auditedShediaoRelations, ["shediao"]);
addRelations(shendiaoRelations, ["shendiao"]);
addRelations(auditedShendiaoRelations, ["shendiao"]);
addRelations(xiaoaoRelations, ["xiaoao"]);
addRelations(yitianRelations, ["yitian"]);
addRelations(auditedYitianRelations, ["yitian"]);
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

export const allRelations: ResolvedRelation[] = Array.from(uniqueRelationsMap.values());

export const characterMap = mergedCharactersMap;

export function getCharacterProfile(
  character: Character,
  book?: BookId | "all",
): CharacterProfile {
  const baseProfile: CharacterProfile = {
    faction: character.faction,
    role: character.role,
    skills: character.skills,
    bio: character.bio,
    aliases: character.aliases,
    presence: character.presence,
    entityKind: character.entityKind,
    clusterIds: character.clusterIds,
    experiences: character.experiences,
    firstAppearance: character.firstAppearance,
    lastAppearance: character.lastAppearance,
    appearanceRefs: character.appearanceRefs,
    evidence: character.evidence,
    auditStatus: character.auditStatus,
  };
  if (book && book !== "all" && character.profiles?.[book]) {
    return { ...baseProfile, ...character.profiles[book] };
  }
  return baseProfile;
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

/** 按书目筛选可作为人物节点展示的记录，排除不可区分组合。 */
export function getPeopleByBook(book: BookId | "all"): Character[] {
  return getCharactersByBook(book).filter(
    (character) => character.entityKind !== "collective",
  );
}

/** 按书目筛选关系（两端人物都在该书中才保留） */
export function getRelationsByBook(book: BookId | "all"): ResolvedRelation[] {
  if (book === "all") return allRelations;
  const ids = new Set(getCharactersByBook(book).map((c) => c.id));
  return allRelations.filter(
    (r) => r.books?.includes(book) && ids.has(r.source) && ids.has(r.target),
  );
}

/** 获取已核验且具有章节依据的作品关系。 */
export function getVerifiedRelationsByBook(
  book: BookId,
): ResolvedRelation[] {
  if (BOOK_AUDITS[book].gameAvailability !== "ready") return [];
  return getRelationsByBook(book).filter(
    (relation) =>
      relation.auditStatus === "verified" &&
      Boolean(relation.evidenceRefs?.length),
  );
}

/** 获取某人物的所有关系 */
export function getRelationsOfCharacter(
  id: string,
  book: BookId | "all" = "all",
): ResolvedRelation[] {
  return getRelationsByBook(book).filter(
    (r) => r.source === id || r.target === id,
  );
}

export function getVerifiedRelationsOfCharacter(
  id: string,
  book: BookId,
): ResolvedRelation[] {
  return getVerifiedRelationsByBook(book).filter(
    (relation) => relation.source === id || relation.target === id,
  );
}

export function getCharacterAliases(character: Character): string[] {
  const legacyAliases = character.alias
    ? character.alias.split(/[·、/]/).map((alias) => alias.trim())
    : [];
  return [...new Set([...(character.aliases ?? []), ...legacyAliases])].filter(Boolean);
}
