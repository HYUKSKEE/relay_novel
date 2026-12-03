/**
 * 장 작성/수정/삭제 규칙. DB를 모르는 순수 함수로 두어 규칙마다 단위 테스트한다.
 * 실제 흐름은 chapters.ts가 이 함수들을 순서대로 호출한다.
 */
import { CHAPTER_MAX_LENGTH } from "../../shared/constants";
import { countChars, normalizeContent } from "../../shared/text";
import { ServiceError } from "./errors";

type ChapterLike = { id: string; novelId: string; authorId: string; depth: number };

/** 규칙 1: 분량은 공백 포함 3,000자 이하, 비어 있으면 안 된다. 정규화된 본문을 돌려준다. */
export function validateContent(content: string): string {
  const normalized = normalizeContent(content);
  const n = countChars(normalized);
  if (n === 0) {
    throw new ServiceError(400, "CONTENT_LENGTH", "본문을 입력해 주세요.");
  }
  if (n > CHAPTER_MAX_LENGTH) {
    throw new ServiceError(
      400,
      "CONTENT_LENGTH",
      `본문은 공백 포함 ${CHAPTER_MAX_LENGTH.toLocaleString()}자 이하여야 합니다. (현재 ${n.toLocaleString()}자)`,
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

/** 결말로 정해진 장 뒤에는 이어 쓸 수 없다 */
export function assertNotEnded(parent: { endedAt: Date | null }) {
  if (parent.endedAt) {
    throw new ServiceError(409, "BRANCH_ENDED", "이 갈래는 결말이 지어져 더 이어 쓸 수 없습니다.");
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
