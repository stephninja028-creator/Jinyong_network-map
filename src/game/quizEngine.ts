import type {
  BookId,
  Character,
  QuizPath,
  QuizPathStep,
  QuizQuestion,
  ResolvedRelation,
} from "@/data";

export const QUESTION_BANK_VERSION = "2026-08-27-v3";
export const CAMPAIGN_PASS_SCORE = 600;
export type QuestionMode = "verified" | "preview";

export interface QuestionBankOptions {
  seed?: string;
  excludePairKeys?: Iterable<string>;
}

interface GraphEdge {
  relation: ResolvedRelation;
  from: string;
  to: string;
}

interface PairCandidate {
  start: string;
  end: string;
  distance: 1 | 2;
}

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed: string) {
  let state = hashSeed(seed) || 1;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(values: T[], random: () => number): T[] {
  const output = [...values];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [output[index], output[swapIndex]] = [output[swapIndex], output[index]];
  }
  return output;
}

function pairKey(start: string, end: string): string {
  return start < end ? `${start}|${end}` : `${end}|${start}`;
}

export function getQuestionPairKey(question: QuizQuestion): string {
  return pairKey(question.startCharacterId, question.endCharacterId);
}

export function getDurationForPathLength(pathLength: 1 | 2): 20 | 30 {
  return pathLength === 1 ? 20 : 30;
}

export function calculateQuestionScore(
  remainingMs: number,
  durationSeconds: number,
): number {
  const speedRatio = Math.min(1, Math.max(0, remainingMs) / (durationSeconds * 1000));
  const speedBonus = Math.round(speedRatio * 40);
  return 60 + speedBonus;
}

export function getScoreTitle(score: number): string {
  if (score >= 900) return "一代宗师";
  if (score >= 750) return "名震江湖";
  if (score >= 550) return "少年侠客";
  if (score >= 300) return "初涉江湖";
  return "再练一程";
}

export function isCharacterQuizEligible(character: Character, mode: QuestionMode): boolean {
  if ((character.entityKind ?? "named-person") !== "named-person") return false;
  if ((character.presence ?? "appeared") !== "appeared") return false;
  if (mode === "preview") return true;
  return character.auditStatus === "verified" && Boolean(character.evidence?.length);
}

export function isRelationQuizEligible(
  relation: ResolvedRelation,
  mode: QuestionMode,
): boolean {
  if (mode === "preview") return true;
  return (
    relation.auditStatus === "verified" &&
    relation.quizEligible &&
    (relation.confidence ?? 0) >= 4 &&
    Boolean(relation.evidenceRefs?.length)
  );
}

function relationTraversalLabel(relation: ResolvedRelation, from: string): string {
  if (relation.sourceRole && relation.targetRole) {
    return relation.source === from
      ? `${relation.sourceRole}→${relation.targetRole}`
      : `${relation.targetRole}→${relation.sourceRole}`;
  }
  return relation.quizLabel;
}

function buildAdjacency(
  characters: Character[],
  relations: ResolvedRelation[],
  mode: QuestionMode,
) {
  const eligibleIds = new Set(
    characters.filter((character) => isCharacterQuizEligible(character, mode)).map((character) => character.id),
  );
  const adjacency = new Map<string, GraphEdge[]>();
  for (const id of eligibleIds) adjacency.set(id, []);

  const eligibleRelations = relations.filter(
    (relation) =>
      eligibleIds.has(relation.source) &&
      eligibleIds.has(relation.target) &&
      isRelationQuizEligible(relation, mode),
  );

  for (const relation of eligibleRelations) {
    adjacency.get(relation.source)?.push({ relation, from: relation.source, to: relation.target });
    adjacency.get(relation.target)?.push({ relation, from: relation.target, to: relation.source });
  }

  for (const edges of adjacency.values()) {
    edges.sort((left, right) =>
      `${left.to}-${left.relation.id}`.localeCompare(`${right.to}-${right.relation.id}`),
    );
  }
  return { adjacency, eligibleIds, eligibleRelations };
}

function shortestDistances(adjacency: Map<string, GraphEdge[]>, start: string, maxDistance = 2) {
  const distances = new Map<string, number>([[start, 0]]);
  const queue = [start];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const distance = distances.get(current)!;
    if (distance >= maxDistance) continue;
    for (const edge of adjacency.get(current) ?? []) {
      if (!distances.has(edge.to)) {
        distances.set(edge.to, distance + 1);
        queue.push(edge.to);
      }
    }
  }
  return distances;
}

function enumeratePairs(adjacency: Map<string, GraphEdge[]>): PairCandidate[] {
  const ids = [...adjacency.keys()].sort();
  const pairs: PairCandidate[] = [];
  ids.forEach((start, startIndex) => {
    const distances = shortestDistances(adjacency, start);
    for (let endIndex = startIndex + 1; endIndex < ids.length; endIndex += 1) {
      const end = ids[endIndex];
      const distance = distances.get(end);
      if (distance === 1 || distance === 2) {
        pairs.push({ start, end, distance });
      }
    }
  });
  return pairs;
}

function buildQuizPath(edges: GraphEdge[], start: string): QuizPath {
  const characterIds = [start];
  const steps: QuizPathStep[] = edges.map((edge) => {
    characterIds.push(edge.to);
    return {
      relationId: edge.relation.id,
      from: edge.from,
      to: edge.to,
      label: relationTraversalLabel(edge.relation, edge.from),
      detail: edge.relation.detail ?? edge.relation.label,
      evidenceRefs: edge.relation.evidenceRefs ?? [],
    };
  });
  return { characterIds, steps };
}

function findAllShortestPaths(
  adjacency: Map<string, GraphEdge[]>,
  start: string,
  end: string,
  maxPaths = 24,
): QuizPath[] {
  const fromStart = shortestDistances(adjacency, start);
  const targetDistance = fromStart.get(end);
  if (!targetDistance || targetDistance > 2) return [];
  const results: QuizPath[] = [];

  const visit = (current: string, edges: GraphEdge[], visited: Set<string>) => {
    if (results.length >= maxPaths) return;
    if (current === end) {
      if (edges.length === targetDistance) results.push(buildQuizPath(edges, start));
      return;
    }
    if (edges.length >= targetDistance) return;

    for (const edge of adjacency.get(current) ?? []) {
      if (visited.has(edge.to)) continue;
      const nextDistance = fromStart.get(edge.to);
      if (nextDistance !== edges.length + 1) continue;
      visited.add(edge.to);
      visit(edge.to, [...edges, edge], visited);
      visited.delete(edge.to);
    }
  };

  visit(start, [], new Set([start]));
  const unique = new Map<string, QuizPath>();
  for (const path of results) {
    const key = `${path.characterIds.join(">")}|${path.steps.map((step) => step.label).join(">")}`;
    if (!unique.has(key)) unique.set(key, path);
  }
  return [...unique.values()];
}

function buildQuestion(
  pair: PairCandidate,
  level: number,
  bookId: BookId,
  characters: Character[],
  eligibleRelations: ResolvedRelation[],
  adjacency: Map<string, GraphEdge[]>,
  mode: QuestionMode,
  random: () => number,
): QuizQuestion | null {
  const acceptedPaths = findAllShortestPaths(adjacency, pair.start, pair.end);
  if (acceptedPaths.length === 0) return null;

  const correctIntermediates = new Set(
    acceptedPaths.flatMap((path) => path.characterIds.slice(1, -1)),
  );
  const characterById = new Map(characters.map((character) => [character.id, character]));
  const anchor = characterById.get(pair.start);
  const distractors = characters
    .filter(
      (character) =>
        isCharacterQuizEligible(character, mode) &&
        character.id !== pair.start &&
        character.id !== pair.end &&
        !correctIntermediates.has(character.id),
    )
    .sort((left, right) => {
      const leftAffinity = Number(left.faction === anchor?.faction) + Number(left.importance === anchor?.importance);
      const rightAffinity = Number(right.faction === anchor?.faction) + Number(right.importance === anchor?.importance);
      return rightAffinity - leftAffinity || left.id.localeCompare(right.id);
    });

  const neededCharacterCards = Math.max(0, 6 - correctIntermediates.size);
  const candidateCharacterIds = shuffle(
    [...correctIntermediates, ...shuffle(distractors, random).slice(0, neededCharacterCards).map((item) => item.id)],
    random,
  );

  const requiredLabelCounts = new Map<string, number>();
  for (const path of acceptedPaths) {
    const pathCounts = new Map<string, number>();
    for (const step of path.steps) {
      pathCounts.set(step.label, (pathCounts.get(step.label) ?? 0) + 1);
    }
    for (const [label, count] of pathCounts) {
      requiredLabelCounts.set(label, Math.max(requiredLabelCounts.get(label) ?? 0, count));
    }
  }
  const requiredRelationCards = [...requiredLabelCounts].flatMap(([label, count]) =>
    Array.from({ length: count }, () => label),
  );
  const correctLabels = new Set(requiredRelationCards);
  const relationLabels = [...new Set(eligibleRelations.map((relation) => relation.quizLabel))].filter(
    (label) => !correctLabels.has(label),
  );
  const relationOptions = shuffle(
    [
      ...requiredRelationCards,
      ...shuffle(relationLabels, random).slice(0, Math.max(0, 7 - requiredRelationCards.length)),
    ],
    random,
  );

  return {
    id: `${bookId}-${mode}-level-${String(level).padStart(2, "0")}-${pair.start}-${pair.end}`,
    bookId,
    level,
    pathLength: pair.distance,
    durationSeconds: getDurationForPathLength(pair.distance),
    startCharacterId: pair.start,
    endCharacterId: pair.end,
    acceptedPaths,
    candidateCharacterIds,
    relationOptions,
    preview: mode === "preview",
  };
}

export function generateQuestionBank(
  bookId: BookId,
  characters: Character[],
  relations: ResolvedRelation[],
  mode: QuestionMode = "verified",
  options: QuestionBankOptions = {},
): QuizQuestion[] {
  const { adjacency, eligibleRelations } = buildAdjacency(characters, relations, mode);
  const random = seededRandom(
    `${QUESTION_BANK_VERSION}:${bookId}:${mode}:${options.seed ?? "stable-preview"}`,
  );
  const excludedPairKeys = new Set(options.excludePairKeys ?? []);
  const pairs = enumeratePairs(adjacency);
  const byDistance = new Map<1 | 2, PairCandidate[]>([
    [1, shuffle(pairs.filter((pair) => pair.distance === 1), random)],
    [2, shuffle(pairs.filter((pair) => pair.distance === 2), random)],
  ]);
  const selected: PairCandidate[] = [];
  const usedPairs = new Set<string>();

  const take = (distance: 1 | 2, count: number) => {
    const candidates = byDistance.get(distance) ?? [];
    const preferred = candidates.filter((pair) => !excludedPairKeys.has(pairKey(pair.start, pair.end)));
    const fallback = candidates.filter((pair) => excludedPairKeys.has(pairKey(pair.start, pair.end)));
    for (const pair of [...preferred, ...fallback]) {
      const key = pairKey(pair.start, pair.end);
      if (usedPairs.has(key)) continue;
      selected.push(pair);
      usedPairs.add(key);
      if (selected.filter((item) => item.distance === distance).length >= count) break;
    }
  };

  take(1, 5);
  take(2, 5);

  return selected
    .slice(0, 10)
    .map((pair, index) => {
      const orientedPair = random() < 0.5
        ? pair
        : { ...pair, start: pair.end, end: pair.start };
      return buildQuestion(
        orientedPair,
        index + 1,
        bookId,
        characters,
        eligibleRelations,
        adjacency,
        mode,
        random,
      );
    })
    .filter((question): question is QuizQuestion => question !== null);
}

export function isQuizAnswerCorrect(
  question: QuizQuestion,
  intermediateCharacterIds: string[],
  relationLabels: string[],
): boolean {
  const characterIds = [
    question.startCharacterId,
    ...intermediateCharacterIds,
    question.endCharacterId,
  ];
  return question.acceptedPaths.some(
    (path) =>
      path.characterIds.length === characterIds.length &&
      path.characterIds.every((id, index) => id === characterIds[index]) &&
      path.steps.every((step, index) => step.label === relationLabels[index]),
  );
}
