import { describe, expect, it } from "vitest";
import { buildPrompt, arrangeChapters, EARLIER_BUDGET, RECENT_FULL, type PromptChapter } from "../shared/ai-prompt";
import { createChapter, createNovel } from "../worker/services/chapters";
import { getStoryContext } from "../worker/services/queries";
import { ServiceError } from "../worker/services/errors";
import { VALID, db, makeUser, text } from "./helpers";

const novel = { title: "밤의 서재", genre: "mystery" as const, synopsis: "이름이 적힌 책" };
const ch = (depth: number, content = `${depth + 1}장 본문`): PromptChapter => ({ depth, title: null, content });

describe("프롬프트 만들기", () => {
  it("초안: 소설 정보, 앞 장 원문, 다음 장 번호, 분량, 방향이 들어간다", () => {
    const p = buildPrompt({ mode: "draft", novel, chapters: [ch(0), ch(1)], direction: "사서의 정체가 드러나는 전개로" });
    expect(p).toContain("제목: 밤의 서재");
    expect(p).toContain("장르: 미스터리");
    expect(p).toContain("[제1장]\n1장 본문");
    expect(p).toContain("제3장 본문을 써 주세요");
    expect(p).toContain("원하는 방향: 사서의 정체가 드러나는 전개로");
    expect(p).toMatch(/3,000자 이하/);
    expect(p).not.toMatch(/1,000자 이상/);
  });

  it("첫 장 초안: 앞 장 없이 첫 장을 요청한다", () => {
    const p = buildPrompt({ mode: "draft", novel, chapters: [] });
    expect(p).toContain("첫 장(제1장)");
    expect(p).not.toContain("최근 장");
  });

  it("다듬기: 다듬을 글이 들어가고 내용은 바꾸지 말라고 한다", () => {
    const p = buildPrompt({ mode: "polish", novel, chapters: [ch(0)], passage: "그는 문을 열었다 그리고 들어갔다." });
    expect(p).toContain('"""\n그는 문을 열었다 그리고 들어갔다.\n"""');
    expect(p).toContain("사건·내용·의미는 그대로");
  });

  it("아이디어: 쓰던 초고가 있으면 함께 넣는다", () => {
    expect(buildPrompt({ mode: "ideas", novel, chapters: [ch(0)], currentText: "쓰던 글" })).toContain("지금까지 쓴 초고");
    expect(buildPrompt({ mode: "ideas", novel, chapters: [ch(0)], currentText: "  " })).not.toContain("지금까지 쓴 초고");
  });

  it(`최근 ${RECENT_FULL}장은 항상 원문, 앞부분이 길면 각 장 첫 부분만 발췌`, () => {
    const long = Array.from({ length: 20 }, (_, i) => ch(i, `${i + 1}장 시작 ` + "가".repeat(2500)));
    const { earlier, recent, excerpted } = arrangeChapters(long);
    expect(recent.map((c) => c.depth)).toEqual([17, 18, 19]);
    expect(earlier).toHaveLength(17);
    expect(excerpted).toBe(true);

    const p = buildPrompt({ mode: "draft", novel, chapters: long });
    expect(p).toContain("첫 부분만 발췌");
    expect(p).toContain("1장 시작");
    expect(p).toContain(long[19].content); // 최근 장은 전부
    expect(p.length).toBeLessThan(EARLIER_BUDGET + 3 * 2600 + 3000);
  });

  it("앞부분이 짧으면 발췌하지 않는다", () => {
    expect(arrangeChapters([ch(0), ch(1), ch(2), ch(3), ch(4)]).excerpted).toBe(false);
  });
});

describe("GET /api/chapters/:id/context 용 조회", () => {
  it("루트부터 그 장까지 본문 포함, 다른 가지는 제외", async () => {
    const [a, b] = await Promise.all([makeUser(), makeUser()]);
    const { novelId, chapterId: root } = await createNovel(db, a, {
      title: "맥락",
      genre: "sf",
      synopsis: null,
      firstChapter: { title: "시작", content: VALID, isAiAssisted: false },
    });
    const { chapterId: c1 } = await createChapter(db, b, novelId, { parentId: root, title: null, content: text(1200), isAiAssisted: false });
    await createChapter(db, b, novelId, { parentId: root, title: "다른 가지", content: text(1300), isAiAssisted: false });

    const ctx = await getStoryContext(db, c1);
    expect(ctx.novel).toMatchObject({ title: "맥락", genre: "sf" });
    expect(ctx.chapters.map((c) => c.id)).toEqual([root, c1]);
    expect(ctx.chapters[0]).toMatchObject({ title: "시작", content: VALID });
  });

  it("없는 장이면 404", async () => {
    await expect(getStoryContext(db, "nope")).rejects.toBeInstanceOf(ServiceError);
  });
});
