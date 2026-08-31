import { BOOKS, type BookAuditSummary, type BookId } from "./types";

const NEW_REVISION = "世纪新修版（待语料文件确认）";

const waitingAudit = (bookId: BookId): BookAuditSummary => ({
  bookId,
  edition: NEW_REVISION,
  corpusAccess: "awaiting-corpus",
  coverageStatus: "waiting",
  unitsTotal: null,
  unitsAudited: 0,
  includedAppeared: 0,
  verifiedCoverage: null,
  unresolved: 0,
  passAdditions: [],
  gameAvailability: "locked",
  note: "等待用户提供合法取得的原著文件；现有人物和关系仅作种子数据。",
});

const inProgressAudit = (
  bookId: BookId,
  edition: string,
  unitsTotal: number,
  unitName: string,
): BookAuditSummary => ({
  bookId,
  edition,
  corpusAccess: "user-supplied-full-text",
  coverageStatus: "in-progress",
  unitsTotal,
  unitsAudited: 0,
  includedAppeared: 0,
  verifiedCoverage: null,
  unresolved: 0,
  passAdditions: [],
  gameAvailability: "locked",
  note: `完整语料已登记，人工审计为0/${unitsTotal}${unitName}；现有人物和关系仍仅作种子数据。`,
});

export const BOOK_AUDITS: Record<BookId, BookAuditSummary> = Object.fromEntries(
  BOOKS.map((book) => [book.id, waitingAudit(book.id)]),
) as Record<BookId, BookAuditSummary>;

BOOK_AUDITS.shediao = {
  bookId: "shediao",
  edition: "2002年第三次修订文本（世纪新修版体系）",
  corpusAccess: "user-supplied-full-text",
  coverageStatus: "verified",
  unitsTotal: 40,
  unitsAudited: 40,
  includedAppeared: 158,
  verifiedCoverage: 1,
  unresolved: 0,
  passAdditions: [6, 4, 0, 0],
  gameAvailability: "ready",
  note: "40回五轮审计、公开索引反查及连续两轮零新增饱和检查已完成；正式题库只使用有章节证据的核验关系。",
};

BOOK_AUDITS.shendiao = {
  bookId: "shendiao", edition: "第三次修订文本（世纪新修版体系；以用户提供文件为准）",
  corpusAccess: "user-supplied-full-text", coverageStatus: "verified",
  unitsTotal: 40, unitsAudited: 40, includedAppeared: 119, verifiedCoverage: 1,
  unresolved: 0, passAdditions: [0, 0], gameAvailability: "ready",
  note: "40回人物普查与关系逐边复核完成；83条关系保留直接回目证据，10条不准确或证据不足的旧关系已删除。",
};
BOOK_AUDITS.yitian = {
  bookId: "yitian", edition: "第三次修订文本（世纪新修版体系；以用户提供文件为准）",
  corpusAccess: "user-supplied-full-text", coverageStatus: "verified",
  unitsTotal: 40, unitsAudited: 40, includedAppeared: 176, verifiedCoverage: 1,
  unresolved: 0, passAdditions: [0, 0], gameAvailability: "ready",
  note: "40章人物普查与关系逐边复核完成；94条关系保留直接章节证据，4条不准确或证据不足的旧关系已删除。",
};
BOOK_AUDITS.tianlong = inProgressAudit(
  "tianlong",
  "第三次修订文本（世纪新修版体系；版权页待确认）",
  50,
  "章",
);
BOOK_AUDITS.bixuejian = inProgressAudit(
  "bixuejian",
  "第三次修订文本（世纪新修版体系；版权页待确认）",
  20,
  "回",
);
BOOK_AUDITS.shujianenchoulu = inProgressAudit(
  "shujianenchoulu",
  "第三次修订文本（世纪新修版体系；版权页待确认）",
  20,
  "回",
);
BOOK_AUDITS.xiakexing = inProgressAudit(
  "xiakexing",
  "第三次修订文本（世纪新修版体系；版权页待确认）",
  20,
  "回",
);
BOOK_AUDITS.baimaxiaoxifeng = inProgressAudit(
  "baimaxiaoxifeng",
  "版本待确认（无版权页；用户提供完整文本）",
  1,
  "个全文单元",
);
BOOK_AUDITS.lianchengjue = inProgressAudit(
  "lianchengjue",
  "版本待确认（PDF无版权页；含12章及后记）",
  12,
  "章",
);
BOOK_AUDITS.xiaoao = inProgressAudit(
  "xiaoao",
  "第三次修订文本（世纪新修版体系；版权页待确认）",
  40,
  "章",
);
BOOK_AUDITS.ludingji = inProgressAudit(
  "ludingji",
  "第三次修订文本（世纪新修版体系；版权页待确认）",
  50,
  "回",
);
BOOK_AUDITS.feihuwaizhuan = inProgressAudit(
  "feihuwaizhuan",
  "第三次修订文本（世纪新修版体系；版权页待确认）",
  20,
  "章",
);
BOOK_AUDITS.xueshanfeihu = inProgressAudit(
  "xueshanfeihu",
  "第三次修订文本（世纪新修版体系；版权页待确认）",
  10,
  "章",
);
BOOK_AUDITS.yuanyangdao = inProgressAudit(
  "yuanyangdao",
  "版本待确认（无版权页；用户提供完整文本）",
  1,
  "个全文单元",
);

export const BOOK_ROLLOUT_ORDER: BookId[] = [
  "shediao",
  "shendiao",
  "yitian",
  "tianlong",
  "xiaoao",
  "ludingji",
  "bixuejian",
  "shujianenchoulu",
  "feihuwaizhuan",
  "xueshanfeihu",
  "lianchengjue",
  "xiakexing",
  "baimaxiaoxifeng",
  "yuanyangdao",
];

export function isBookGameReady(bookId: BookId): boolean {
  const audit = BOOK_AUDITS[bookId];
  if (
    audit.gameAvailability !== "ready" ||
    audit.coverageStatus !== "verified" ||
    audit.unitsTotal === null ||
    audit.unitsAudited !== audit.unitsTotal ||
    audit.verifiedCoverage === null ||
    audit.verifiedCoverage < 0.9 ||
    audit.passAdditions.length < 2
  ) {
    return false;
  }

  const saturationThreshold = audit.includedAppeared * 0.01;
  return audit.passAdditions.slice(-2).every((count) => count < saturationThreshold);
}
