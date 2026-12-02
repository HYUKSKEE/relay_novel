/**
 * HTML 페이지 응답. SPA지만 링크 미리보기 봇(카카오톡·슬랙·X 등)은 JS를 실행하지 않으므로
 * 소설·장 주소로 들어오면 index.html의 메타 태그를 그 내용으로 바꿔서 내려준다.
 */
import { sql } from "drizzle-orm";
import type { Db } from "./db/client";
import { GENRE_LABELS, type Genre } from "../shared/constants";

export const SITE_NAME = "이어쓰기";
export const DEFAULT_TITLE = "이어쓰기 — 한 장씩, 함께 쓰는 릴레이 소설";
export const DEFAULT_DESCRIPTION =
  "누군가 첫 장을 쓰면 다른 이들이 한 장씩 이어 씁니다. 마음에 안 드는 전개는 가지를 쳐서 새 이야기로.";

export type PageMeta = {
  title: string;
  description: string;
  type: "website" | "article";
};

const DESCRIPTION_MAX = 120;

/** 본문을 한 줄 설명으로: 공백 정리 후 길이 제한 */
export function excerpt(text: string, max = DESCRIPTION_MAX): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if ([...flat].length <= max) return flat;
  return [...flat].slice(0, max - 1).join("").trimEnd() + "…";
}

const NOVEL_PATH = /^\/novels\/([^/]+)\/?$/;
const CHAPTER_PATH = /^\/chapters\/([^/]+)\/?$/;

/** 경로에 맞는 메타. 소설·장이 아니거나 없으면 null (기본값 사용) */
export async function metaForPath(db: Db, pathname: string): Promise<PageMeta | null> {
  const novelId = NOVEL_PATH.exec(pathname)?.[1];
  if (novelId && novelId !== "new") {
    const n = await db.get<{ title: string; synopsis: string | null; genre: Genre; author: string | null; chapters: number }>(sql`
      SELECT n.title, n.synopsis, n.genre, u.nickname AS author,
             (SELECT COUNT(*) FROM chapters c WHERE c.novel_id = n.id) AS chapters
      FROM novels n JOIN "user" u ON u.id = n.created_by WHERE n.id = ${novelId}`);
    if (!n) return null;
    const info = `${GENRE_LABELS[n.genre]} · ${n.chapters}장 · ${n.author ?? "이름 없는 작가"}이(가) 시작한 릴레이 소설`;
    return {
      title: `${n.title} — ${SITE_NAME}`,
      description: n.synopsis ? excerpt(`${n.synopsis} · ${info}`) : info,
      type: "website",
    };
  }

  const chapterId = CHAPTER_PATH.exec(pathname)?.[1];
  if (chapterId) {
    const c = await db.get<{ novelTitle: string; depth: number; title: string | null; content: string; author: string | null }>(sql`
      SELECT n.title AS novelTitle, c.depth, c.title, substr(c.content, 1, 400) AS content, u.nickname AS author
      FROM chapters c JOIN novels n ON n.id = c.novel_id JOIN "user" u ON u.id = c.author_id
      WHERE c.id = ${chapterId}`);
    if (!c) return null;
    const chapterName = `${c.depth + 1}장${c.title ? ` 「${c.title}」` : ""}`;
    return {
      title: `${c.novelTitle} ${chapterName} — ${SITE_NAME}`,
      description: excerpt(`${c.author ?? "이름 없는 작가"} · ${c.content}`),
      type: "article",
    };
  }
  return null;
}

const HTML_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const escapeAttr = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** index.html 응답의 메타 태그를 채운다. 이미지·주소는 요청 origin 기준 절대 경로로 */
export function rewriteHtml(res: Response, url: URL, meta: PageMeta | null): Response {
  const m = meta ?? { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, type: "website" as const };
  const pageUrl = `${url.origin}${url.pathname}`;
  const image = `${url.origin}/og.jpg`;
  const set = (value: string) => ({
    element(el: Element) {
      el.setAttribute("content", value);
    },
  });

  const out = new HTMLRewriter()
    .on("title", { element: (el) => void el.setInnerContent(m.title) })
    .on('meta[name="description"]', set(m.description))
    .on("head", {
      element: (el) => void el.append(`<link rel="canonical" href="${escapeAttr(pageUrl)}" />`, { html: true }),
    })
    .on('meta[property="og:type"]', set(m.type))
    .on('meta[property="og:url"]', set(pageUrl))
    .on('meta[property="og:title"]', set(m.title))
    .on('meta[property="og:description"]', set(m.description))
    .on('meta[property="og:image"]', set(image))
    .on('meta[name="twitter:title"]', set(m.title))
    .on('meta[name="twitter:description"]', set(m.description))
    .on('meta[name="twitter:image"]', set(image))
    .transform(res);

  const headers = new Headers(out.headers);
  for (const [k, v] of Object.entries(HTML_SECURITY_HEADERS)) headers.set(k, v);
  // 내용이 바뀌므로 짧게만 캐시
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  headers.delete("Content-Length");
  headers.delete("ETag");
  return new Response(out.body, { status: out.status, headers });
}
