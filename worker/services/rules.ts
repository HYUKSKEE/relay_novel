/**
 * 장 작성/수정/삭제 규칙. DB를 모르는 순수 함수로 두어 규칙마다 단위 테스트한다.
 * 실제 흐름은 chapters.ts가 이 함수들을 순서대로 호출한다.
 */
import { CHAPTER_MAX_LENGTH, CHAPTER_MIN_LENGTH } from "../../shared/constants";
import { countChars, normalizeContent } from "../../shared/text";
import { ServiceError } from "./errors";

type ChapterLike = { id: string; novelId: string; authorId: string; depth: number };

/** 규칙 1: 분량 1,000~3,000자 (공백 포함). 정규화된 본문을 돌려준다. */
export function validateContent(content: string): string {
  const normalized = normalizeContent(content);
  const n = countChars(normalized);
  if (n < CHAPTER_MIN_LENGTH || n > CHAPTER_MAX_LENGTH) {
    throw new ServiceError(
      400,
      "CONTENT_LENGTH",
      `본문은 공백 포함 ${CHAPTER_MIN_LENGTH.toLocaleString()}~${CHAPTER_MAX_LENGTH.toLocaleString()}자여야 합니다. (현재 ${n.toLocaleString()}자)`,
    );
  }
  return normalized;
}

/** 부모 장이 존재하고 같은 소설에 속하는지 */
export function assertParentInNovel<T extends ChapterLike>(
  parent: T | null | undefined,
  novelId: string,
): asserts parent is T {
  if (!parent) {
    throw new ServiceError(404, "PARENT_NOT_FOUND", "이어 쓸 장을 찾을 수 없습니다.");
  }
  if (parent.novelId !== novelId) {
    throw new ServiceError(400, "PARENT_NOVEL_MISMATCH", "다른 소설의 장에는 이어 쓸 수 없습니다.");
  }
}

/** 규칙 2: 같은 가지에서 연달아 두 장 금지 (부모 작가 ≠ 새 작가) */
export function assertNotConsecutive(parent: Pick<ChapterLike, "authorId">, userId: string) {
  if (parent.authorId === userId) {
    throw new ServiceError(
      403,
      "CONSECUTIVE_AUTHOR",
      "바로 앞 장을 쓴 사람은 연달아 이어 쓸 수 없습니다. 다른 작가의 차례를 기다려 주세요.",
    );
  }
}

/** depth는 클라이언트 값을 받지 않고 항상 부모 기준으로 계산 */
export function nextDepth(parent: Pick<ChapterLike, "depth">): number {
  return parent.depth + 1;
}

/** 규칙 5: 본인 글이고 자식 장이 없을 때만 수정/삭제 */
export function assertCanModify(chapter: Pick<ChapterLike, "authorId">, userId: string, childCount: number) {
  if (chapter.authorId !== userId) {
    throw new ServiceError(403, "NOT_AUTHOR", "본인이 쓴 장만 수정하거나 삭제할 수 있습니다.");
  }
  if (childCount > 0) {
    throw new ServiceError(
      409,
      "CHAPTER_LOCKED",
      "이미 다른 작가가 이어 쓴 장은 수정하거나 삭제할 수 없습니다.",
    );
  }
}

/** 알림 종류: 부모에 자식이 없었으면 '이어짐', 있었으면 '새 가지' */
export function notificationTypeFor(parentChildCountBefore: number) {
  return parentChildCountBefore === 0 ? ("continued" as const) : ("branched" as const);
}
