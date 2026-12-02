import type { ContentfulStatusCode } from "hono/utils/http-status";

export type ServiceErrorCode =
  | "VALIDATION"
  | "CONTENT_LENGTH"
  | "NOVEL_NOT_FOUND"
  | "CHAPTER_NOT_FOUND"
  | "PARENT_NOT_FOUND"
  | "PARENT_NOVEL_MISMATCH"
  | "NOT_AUTHOR"
  | "CHAPTER_LOCKED"
  | "SELF_LIKE"
  | "NOT_NOVEL_OWNER"
  | "BRANCH_ENDED";

/** 서비스 규칙 위반. 라우트의 onError가 { error, code } JSON으로 바꾼다. */
export class ServiceError extends Error {
  constructor(
    public status: ContentfulStatusCode,
    public code: ServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}
