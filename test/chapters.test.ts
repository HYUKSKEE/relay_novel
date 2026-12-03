import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { chapters, notifications, novels } from "../worker/db/schema";
import { createChapter, createNovel, deleteChapter, setEnding, updateChapter } from "../worker/services/chapters";
import { getChapterPath, getChapterView, getNovelDetail } from "../worker/services/queries";
import { ServiceError } from "../worker/services/errors";
import { VALID, db, makeUser, text } from "./helpers";

async function errorCode(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    if (e instanceof ServiceError) return `${e.status} ${e.code}`;
    throw e;
  }
  return "ok";
}

const novelInput = (title = "밤의 서재") => ({
  title,
  genre: "fantasy" as const,
  synopsis: null,
  firstChapter: { title: "1장", content: VALID, isAiAssisted: false },
});
const chapterInput = (parentId: string, extra: Partial<{ content: string; isAiAssisted: boolean }> = {}) => ({
  parentId,
  title: null,
  content: VALID,
  isAiAssisted: false,
  ...extra,
});
const getChapter = (id: string) => db.select().from(chapters).where(eq(chapters.id, id)).get();

let A: string, B: string, C: string;
beforeEach(async () => {
  [A, B, C] = await Promise.all([makeUser(), makeUser(), makeUser()]);
});

describe("소설 생성", () => {
  it("소설과 첫 장(depth 0, parent 없음)이 함께 생긴다", async () => {
    const { novelId, chapterId } = await createNovel(db, A, novelInput());
    const root = await getChapter(chapterId);
    expect(root).toMatchObject({ novelId, parentId: null, depth: 0, authorId: A });
    const novel = await db.select().from(novels).where(eq(novels.id, novelId)).get();
    expect(novel?.createdBy).toBe(A);
  });

  it("첫 장 분량이 넘치면 소설도 만들어지지 않는다", async () => {
    const before = (await db.select().from(novels).all()).length;
    const input = { ...novelInput(), firstChapter: { title: null, content: text(3001), isAiAssisted: false } };
    expect(await errorCode(createNovel(db, A, input))).toBe("400 CONTENT_LENGTH");
    expect((await db.select().from(novels).all()).length).toBe(before);
  });
});

describe("이어쓰기 / 가지치기", () => {
  it("depth는 부모+1, 작가는 인자로 받은 세션 사용자", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));
    const { chapterId: c2 } = await createChapter(db, A, novelId, chapterInput(c1));
    expect(await getChapter(c1)).toMatchObject({ depth: 1, authorId: B, parentId: root });
    expect(await getChapter(c2)).toMatchObject({ depth: 2, authorId: A, parentId: c1 });
  });

  it("내가 쓴 장 바로 뒤에도 이어 쓸 수 있다 (연달아 쓰기 허용)", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1, depth } = await createChapter(db, A, novelId, chapterInput(root));
    const { depth: d2 } = await createChapter(db, A, novelId, chapterInput(c1));
    expect([depth, d2]).toEqual([1, 2]);
    expect(await getChapter(c1)).toMatchObject({ authorId: A, parentId: root });
  });

  it("내 장 뒤에 내가 쓰면 나에게 알림이 가지 않는다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    await createChapter(db, A, novelId, chapterInput(root));
    expect(await db.select().from(notifications).where(eq(notifications.userId, A)).all()).toHaveLength(0);
  });

  it("한 장 건너서는 같은 사람이 다시 쓸 수 있다 (A → B → A)", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));
    expect(await errorCode(createChapter(db, A, novelId, chapterInput(c1)))).toBe("ok");
  });

  it("존재하지 않는 부모 장 → 404", async () => {
    const { novelId } = await createNovel(db, A, novelInput());
    expect(await errorCode(createChapter(db, B, novelId, chapterInput("nope")))).toBe("404 PARENT_NOT_FOUND");
  });

  it("다른 소설의 장을 부모로 지정 → 400", async () => {
    const n1 = await createNovel(db, A, novelInput("하나"));
    const n2 = await createNovel(db, A, novelInput("둘"));
    expect(await errorCode(createChapter(db, B, n2.novelId, chapterInput(n1.chapterId)))).toBe(
      "400 PARENT_NOVEL_MISMATCH",
    );
  });

  it("존재하지 않는 소설 → 404", async () => {
    const { chapterId } = await createNovel(db, A, novelInput());
    expect(await errorCode(createChapter(db, B, "nope", chapterInput(chapterId)))).toBe("404 NOVEL_NOT_FOUND");
  });

  it("분량 위반 → 400", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    expect(await errorCode(createChapter(db, B, novelId, chapterInput(root, { content: text(3001) })))).toBe(
      "400 CONTENT_LENGTH",
    );
  });

  it("규칙 3: 중간 장 아래에 쓰면 가지가 갈라진다 (이어쓰기와 같은 동작)", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));
    await createChapter(db, A, novelId, chapterInput(c1));
    // root 아래에 가지치기
    const { chapterId: branch, depth } = await createChapter(db, C, novelId, chapterInput(root));
    expect(depth).toBe(1);
    const kids = await db.select().from(chapters).where(eq(chapters.parentId, root)).all();
    expect(kids.map((k) => k.id).sort()).toEqual([c1, branch].sort());
  });

  it("규칙 4: 동시에 같은 장 뒤에 써도 둘 다 성공해 가지가 둘이 된다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const results = await Promise.all([
      createChapter(db, B, novelId, chapterInput(root)),
      createChapter(db, C, novelId, chapterInput(root)),
    ]);
    expect(results.every((r) => r.depth === 1)).toBe(true);
    const kids = await db.select().from(chapters).where(eq(chapters.parentId, root)).all();
    expect(kids).toHaveLength(2);
  });

  it("규칙 6: AI 사용 여부가 저장된다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId } = await createChapter(db, B, novelId, chapterInput(root, { isAiAssisted: true }));
    expect((await getChapter(chapterId))?.isAiAssisted).toBe(true);
  });

  it("부모 장 작가에게 알림: 첫 자식은 continued, 그 다음부터 branched", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));
    const { chapterId: c2 } = await createChapter(db, C, novelId, chapterInput(root));
    const rows = await db.select().from(notifications).where(eq(notifications.userId, A)).all();
    const byChapter = Object.fromEntries(rows.map((r) => [r.chapterId, r.type]));
    expect(byChapter).toEqual({ [c1]: "continued", [c2]: "branched" });
  });
});

describe("규칙 5: 수정 / 삭제", () => {
  it("본인 글이고 자식이 없으면 수정할 수 있다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId } = await createChapter(db, B, novelId, chapterInput(root));
    const newContent = text(2000, "나");
    await updateChapter(db, B, chapterId, { title: "새 제목", content: newContent });
    expect(await getChapter(chapterId)).toMatchObject({ title: "새 제목", content: newContent });
  });

  it("수정 시에도 분량 규칙을 지킨다", async () => {
    const { chapterId } = await createNovel(db, A, novelInput());
    expect(await errorCode(updateChapter(db, A, chapterId, { content: text(3001) }))).toBe("400 CONTENT_LENGTH");
    expect(await errorCode(updateChapter(db, A, chapterId, { content: "  \n " }))).toBe("400 CONTENT_LENGTH");
    expect(await errorCode(updateChapter(db, A, chapterId, { content: text(10) }))).toBe("ok"); // 짧아도 된다
  });

  it("남의 글은 수정·삭제할 수 없다", async () => {
    const { chapterId } = await createNovel(db, A, novelInput());
    expect(await errorCode(updateChapter(db, B, chapterId, { title: "x" }))).toBe("403 NOT_AUTHOR");
    expect(await errorCode(deleteChapter(db, B, chapterId))).toBe("403 NOT_AUTHOR");
  });

  it("누가 이어 쓰면 고정되어 수정·삭제할 수 없다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    await createChapter(db, B, novelId, chapterInput(root));
    expect(await errorCode(updateChapter(db, A, root, { title: "x" }))).toBe("409 CHAPTER_LOCKED");
    expect(await errorCode(deleteChapter(db, A, root))).toBe("409 CHAPTER_LOCKED");
    expect((await getChapter(root))?.title).toBe("1장");
  });

  it("없는 장 → 404", async () => {
    expect(await errorCode(updateChapter(db, A, "nope", { title: "x" }))).toBe("404 CHAPTER_NOT_FOUND");
    expect(await errorCode(deleteChapter(db, A, "nope"))).toBe("404 CHAPTER_NOT_FOUND");
  });

  it("중간 장을 삭제하면 그 장만 사라지고 부모는 다시 수정 가능해진다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, B, novelInput());
    const { chapterId } = await createChapter(db, A, novelId, chapterInput(root));
    const res = await deleteChapter(db, A, chapterId);
    expect(res).toEqual({ novelId, parentId: root, novelDeleted: false });
    expect(await getChapter(chapterId)).toBeUndefined();
    expect(await errorCode(updateChapter(db, B, root, { title: "다시" }))).toBe("ok");
  });

  it("이어진 장이 없는 첫 장을 삭제하면 소설도 사라진다", async () => {
    const { novelId, chapterId } = await createNovel(db, A, novelInput());
    const res = await deleteChapter(db, A, chapterId);
    expect(res.novelDeleted).toBe(true);
    expect(await db.select().from(novels).where(eq(novels.id, novelId)).get()).toBeUndefined();
  });

  it("전제: D1이 외래 키를 강제한다 (없는 부모를 가리키는 장은 저장 불가)", async () => {
    const { novelId } = await createNovel(db, A, novelInput());
    await expect(
      db.insert(chapters).values({ novelId, parentId: "ghost", authorId: B, content: VALID, depth: 1 }),
    ).rejects.toThrow();
  });

  it("삭제와 이어쓰기가 경합해도 고아 장이 생기지 않는다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: mid } = await createChapter(db, B, novelId, chapterInput(root));
    const [del, add] = await Promise.allSettled([
      deleteChapter(db, B, mid),
      createChapter(db, C, novelId, chapterInput(mid)),
    ]);
    const midExists = Boolean(await getChapter(mid));
    const orphans = await db.select().from(chapters).where(eq(chapters.parentId, mid)).all();
    // 둘 중 하나만 성공: 삭제됐으면 자식이 없어야 하고, 자식이 생겼으면 mid는 남아 있어야 한다
    if (del.status === "fulfilled") expect(orphans).toHaveLength(0);
    if (add.status === "fulfilled") expect(midExists).toBe(true);
    expect(del.status === "fulfilled" && add.status === "fulfilled").toBe(false);
  });
});

describe("조회", () => {
  it("WITH RECURSIVE 경로: 루트 → 현재 장 순서", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));
    const { chapterId: c2 } = await createChapter(db, C, novelId, chapterInput(c1));
    await createChapter(db, B, novelId, chapterInput(root)); // 다른 가지는 경로에 없음
    const path = await getChapterPath(db, c2);
    expect(path.map((p) => p.id)).toEqual([root, c1, c2]);
    expect(path[0].content).toBeUndefined();
    const withContent = await getChapterPath(db, c2, { includeContent: true });
    expect(withContent[2].content).toBe(VALID);
  });

  it("소설 상세: 좋아요 없으면 가장 긴 가지가 기본, 이야기 수 = 끝 장 수", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));
    const { chapterId: c2 } = await createChapter(db, C, novelId, chapterInput(c1));
    await createChapter(db, C, novelId, chapterInput(root));
    const detail = await getNovelDetail(db, novelId);
    expect(detail.defaultBranch.map((c) => c.id)).toEqual([root, c1, c2]);
    expect(detail.stats).toMatchObject({ chapterCount: 4, branchCount: 2, authorCount: 3 });
  });

  it("읽기 뷰: 다음 장, 갈라진 가지, 권한 표시", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));
    await createChapter(db, C, novelId, chapterInput(c1));
    const { chapterId: side } = await createChapter(db, C, novelId, chapterInput(root));

    const asAnon = await getChapterView(db, root, null);
    expect(asAnon.nextChapterId).toBe(c1);
    expect(asAnon.children.map((c) => c.id)).toEqual([c1, side]); // 기본 가지가 먼저
    expect(asAnon.permissions).toEqual({
      canEdit: false,
      canDelete: false,
      canSetEnding: false,
      continueBlockedReason: "LOGIN_REQUIRED",
    });

    const asAuthor = await getChapterView(db, root, A);
    expect(asAuthor.permissions).toEqual({
      canEdit: false, // 자식이 있어 고정
      canDelete: false,
      canSetEnding: false, // 이미 이어진 장은 결말이 될 수 없다
      continueBlockedReason: null, // 작가 본인도 바로 이어 쓸 수 있다
    });

    const sideView = await getChapterView(db, side, C);
    expect(sideView.path.map((p) => p.id)).toEqual([root, side]);
    expect(sideView.permissions.canEdit).toBe(true);
    expect(sideView.nextChapterId).toBeNull();
  });
});

describe("갈래 마무리 (결말)", () => {
  it("소설을 시작한 작가가 끝 장을 결말로 정하면 아무도 이어 쓸 수 없다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));

    expect(await setEnding(db, A, c1, true)).toEqual({ chapterId: c1, isEnding: true });
    expect(await errorCode(createChapter(db, C, novelId, chapterInput(c1)))).toBe("409 BRANCH_ENDED");
    expect(await errorCode(createChapter(db, A, novelId, chapterInput(c1)))).toBe("409 BRANCH_ENDED");

    // 다른 곳에서 새 갈래는 계속 칠 수 있다
    expect(await errorCode(createChapter(db, C, novelId, chapterInput(root)))).toBe("ok");

    const view = await getChapterView(db, c1, C);
    expect(view.chapter.isEnding).toBe(true);
    expect(view.permissions.continueBlockedReason).toBe("ENDED");
    expect(view.permissions.canSetEnding).toBe(false);
    expect((await getChapterView(db, c1, A)).permissions.canSetEnding).toBe(true);

    const detail = await getNovelDetail(db, novelId);
    expect(detail.stats.endingCount).toBe(1);
  });

  it("결말을 되돌리면 다시 이어 쓸 수 있고, 두 번 정해도 같다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));
    await setEnding(db, A, c1, true);
    const first = (await getChapter(c1))?.endedAt;
    await setEnding(db, A, c1, true);
    expect((await getChapter(c1))?.endedAt).toEqual(first);

    expect(await setEnding(db, A, c1, false)).toEqual({ chapterId: c1, isEnding: false });
    expect(await errorCode(createChapter(db, C, novelId, chapterInput(c1)))).toBe("ok");
  });

  it("소설을 시작한 작가만, 뒤에 이어진 장이 없는 장만 결말로 정할 수 있다", async () => {
    const { novelId, chapterId: root } = await createNovel(db, A, novelInput());
    const { chapterId: c1 } = await createChapter(db, B, novelId, chapterInput(root));

    expect(await errorCode(setEnding(db, B, c1, true))).toBe("403 NOT_NOVEL_OWNER"); // 장 작가여도 안 된다
    expect(await errorCode(setEnding(db, A, root, true))).toBe("409 CHAPTER_LOCKED");
    expect(await errorCode(setEnding(db, A, "없는-장", true))).toBe("404 CHAPTER_NOT_FOUND");

    // 첫 장만 있는 소설은 첫 장이 바로 결말이 될 수 있다
    const solo = await createNovel(db, A, novelInput("단편"));
    expect(await errorCode(setEnding(db, A, solo.chapterId, true))).toBe("ok");
  });
});
