import { describe, expect, it } from "vitest";
import { createChapter, createNovel } from "../worker/services/chapters";
import { DEFAULT_TITLE, excerpt, metaForPath, rewriteHtml } from "../worker/pages";
import { db, makeUser, text } from "./helpers";

const HTML = `<!doctype html><html><head><title>기본</title>
<meta name="description" content="기본 설명" />
<meta property="og:type" content="website" /><meta property="og:url" content="/" />
<meta property="og:title" content="기본" /><meta property="og:description" content="기본 설명" />
<meta property="og:image" content="/og.jpg" /><meta name="twitter:title" content="기본" />
<meta name="twitter:description" content="기본 설명" /><meta name="twitter:image" content="/og.jpg" />
</head><body><div id="root"></div></body></html>`;

const page = () => new Response(HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
const attr = (html: string, selector: RegExp) => selector.exec(html)?.[1];

describe("링크 미리보기 메타", () => {
  it("excerpt: 공백 정리, 길이 제한", () => {
    expect(excerpt("첫 줄\n\n  둘째   줄")).toBe("첫 줄 둘째 줄");
    const long = excerpt("가".repeat(300));
    expect([...long]).toHaveLength(120);
    expect(long.endsWith("…")).toBe(true);
  });

  it("소설·장 주소면 그 내용으로, 아니면 null", async () => {
    const [a, b] = await Promise.all([makeUser("미리보기작가"), makeUser("이어쓴작가")]);
    const { novelId, chapterId } = await createNovel(db, a, {
      title: "밤의 서재",
      genre: "mystery",
      synopsis: "이름이 적힌 책",
      firstChapter: { title: "등불", content: "서재의 등불이 한 번 깜박였다.\n\n" + text(1100), isAiAssisted: false },
    });
    const { chapterId: c1 } = await createChapter(db, b, novelId, { parentId: chapterId, title: null, content: text(1200), isAiAssisted: false });

    expect(await metaForPath(db, `/novels/${novelId}`)).toEqual({
      title: "밤의 서재 — 이어쓰기",
      description: "이름이 적힌 책 · 미스터리 · 2장 · 미리보기작가이(가) 시작한 릴레이 소설",
      type: "website",
    });
    const ch = await metaForPath(db, `/chapters/${chapterId}`);
    expect(ch?.title).toBe("밤의 서재 1장 「등불」 — 이어쓰기");
    expect(ch?.description.startsWith("미리보기작가 · 서재의 등불이 한 번 깜박였다.")).toBe(true);
    expect(ch?.type).toBe("article");
    expect((await metaForPath(db, `/chapters/${c1}`))?.title).toBe("밤의 서재 2장 — 이어쓰기");

    expect(await metaForPath(db, "/chapters/nope")).toBeNull();
    expect(await metaForPath(db, "/novels/new")).toBeNull();
    expect(await metaForPath(db, `/chapters/${chapterId}/write`)).toBeNull();
    expect(await metaForPath(db, "/")).toBeNull();
  });

  it("HTML 메타를 바꾸고 이미지·주소는 절대 경로로", async () => {
    const res = rewriteHtml(page(), new URL("https://example.com/chapters/abc?x=1"), {
      title: '따옴표 " 와 <태그> & 기호',
      description: "설명",
      type: "article",
    });
    const html = await res.text();
    expect(html).toContain("<title>따옴표 \" 와 &lt;태그&gt; &amp; 기호</title>");
    // 속성값: 큰따옴표가 이스케이프되어 속성 밖으로 빠져나갈 수 없다 (<, &는 속성 안에서 무해)
    expect(attr(html, /property="og:title" content="([^"]*)"/)).toBe("따옴표 &quot; 와 <태그> & 기호");
    expect(html).not.toContain('content="따옴표 " 와');
    expect(attr(html, /property="og:image" content="([^"]*)"/)).toBe("https://example.com/og.jpg");
    expect(attr(html, /property="og:url" content="([^"]*)"/)).toBe("https://example.com/chapters/abc");
    expect(attr(html, /rel="canonical" href="([^"]*)"/)).toBe("https://example.com/chapters/abc");
    expect(attr(html, /property="og:type" content="([^"]*)"/)).toBe("article");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  it("메타가 없으면 기본 문구 + 절대 이미지 주소", async () => {
    const html = await rewriteHtml(page(), new URL("https://example.com/"), null).text();
    expect(html).toContain(`<title>${DEFAULT_TITLE}</title>`);
    expect(attr(html, /name="twitter:image" content="([^"]*)"/)).toBe("https://example.com/og.jpg");
  });
});
