import { useEffect } from "react";

const SITE = "이어쓰기";
export const DEFAULT_DOC_TITLE = "이어쓰기 — 한 장씩, 함께 쓰는 릴레이 소설";

/** 탭 제목. 링크 미리보기(worker/pages.ts)와 같은 형식 */
export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    document.title = title ? `${title} — ${SITE}` : DEFAULT_DOC_TITLE;
  }, [title]);
}
