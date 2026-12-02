import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { notifications } from "../worker/db/schema";
import { createChapter, createNovel } from "../worker/services/chapters";
import { setLike } from "../worker/services/likes";
import { listMyChapters, listNotifications, markRead, unreadCount } from "../worker/services/me";
import { getChapterView, getNovelDetail, listNovels } from "../worker/services/queries";
import { ServiceError } from "../worker/services/errors";
import { layoutTree, pathIds, type LayoutInput } from "../shared/tree-layout";
import { VALID, db, makeUser } from "./helpers";

async function errorCode(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    if (e instanceof ServiceError) return `${e.status} ${e.code}`;
    throw e;
  }
  return "ok";
}
const novelInput = { title: "7단계", genre: "fantasy" as const, synopsis: null, firstChapter: { title: "시작", content: VALID, isAiAssisted: false } };
const add = (author: string, novelId: string, parentId: string, title: string | null = null) =>
  createChapter(db, author, novelId, { parentId, title, content: VALID, isAiAssisted: false });

describe("좋아요", () => {
  it("누르고 취소하기 (멱등), 개수와 내 상태", async () => {
    const [a, b, c] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const { chapterId } = await createNovel(db, a, novelInput);
    expect(await setLike(db, b, chapterId, true)).toEqual({ likeCount: 1, likedByMe: true });
    expect(await setLike(db, b, chapterId, true)).toEqual({ likeCount: 1, likedByMe: true });
    expect(await setLike(db, c, chapterId, true)).toEqual({ likeCount: 2, likedByMe: true });
    expect(await setLike(db, b, chapterId, false)).toEqual({ likeCount: 1, likedByMe: false });
    expect((await getChapterView(db, chapterId, c)).chapter).toMatchObject({ likeCount: 1, likedByMe: true });
  });

  it("내가 쓴 장에는 누를 수 없고, 없는 장은 404", async () => {
    const a = await makeUser();
    const { chapterId } = await createNovel(db, a, novelInput);
    expect(await errorCode(setLike(db, a, chapterId, true))).toBe("403 SELF_LIKE");
    expect(await errorCode(setLike(db, a, "nope", true))).toBe("404 CHAPTER_NOT_FOUND");
  });

  it("좋아요가 기본 가지를 바꾼다", async () => {
    const [a, b, c, d] = await Promise.all([makeUser(), makeUser(), makeUser(), makeUser()]);
    const { novelId, chapterId: root } = await createNovel(db, a, novelInput);
    const { chapterId: long1 } = await add(b, novelId, root);
    await add(a, novelId, long1);
    const { chapterId: short } = await add(c, novelId, root);
    expect((await getNovelDetail(db, novelId)).defaultBranch).toHaveLength(3); // 좋아요 없으면 긴 쪽
    await setLike(db, d, short, true);
    expect((await getNovelDetail(db, novelId)).defaultBranch.map((x) => x.id)).toEqual([root, short]);
  });
});

describe("알림", () => {
  it("내 장 뒤로 이어진 장: 누가, 어느 소설, 어떤 종류인지", async () => {
    const [a, b, c] = await Promise.all([makeUser("알림작가"), makeUser("이어쓴이"), makeUser("가지친이")]);
    const { novelId, chapterId: root } = await createNovel(db, a, novelInput);
    const { chapterId: c1 } = await add(b, novelId, root, "둘째 장");
    const { chapterId: c2 } = await add(c, novelId, root);

    const list = await listNotifications(db, a, 1);
    expect(list.total).toBe(2);
    expect(list.items[0]).toMatchObject({ chapterId: c2, type: "branched", actorNickname: "가지친이", isRead: false });
    expect(list.items[1]).toMatchObject({
      chapterId: c1,
      type: "continued",
      actorNickname: "이어쓴이",
      chapterDepth: 1,
      chapterTitle: "둘째 장",
      parentId: root,
      parentTitle: "시작",
      novelId,
      novelTitle: "7단계",
    });
    expect((await listNotifications(db, b, 1)).total).toBe(0);
  });

  it("읽음 처리: 일부 / 전부, 남의 알림은 못 건드린다", async () => {
    const [a, b, c] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const { novelId, chapterId: root } = await createNovel(db, a, novelInput);
    await add(b, novelId, root);
    await add(c, novelId, root);
    const ids = (await listNotifications(db, a, 1)).items.map((n) => n.id);
    expect(await unreadCount(db, a)).toBe(2);

    expect(await markRead(db, b, ids)).toEqual({ unread: 0 }); // b의 알림 아님
    expect(await unreadCount(db, a)).toBe(2);

    expect(await markRead(db, a, [ids[0]])).toEqual({ unread: 1 });
    expect(await markRead(db, a)).toEqual({ unread: 0 });
    const rows = await db.select().from(notifications).where(eq(notifications.userId, a)).all();
    expect(rows.every((r) => r.isRead)).toBe(true);
  });
});

describe("마이페이지 목록", () => {
  it("내가 쓴 장: 좋아요·이어진 장 수 포함, 최신순", async () => {
    const [a, b] = await Promise.all([makeUser(), makeUser()]);
    const { novelId, chapterId: root } = await createNovel(db, a, novelInput);
    const { chapterId: c1 } = await add(b, novelId, root);
    await add(a, novelId, c1);
    await setLike(db, b, root, true);
    const mine = await listMyChapters(db, a, 1);
    expect(mine.total).toBe(2);
    expect(mine.items[1]).toMatchObject({ id: root, likeCount: 1, childCount: 1, novelTitle: "7단계" });
  });

  it("내가 시작한 소설만", async () => {
    const [a, b] = await Promise.all([makeUser(), makeUser()]);
    const mine = await createNovel(db, a, novelInput);
    await createNovel(db, b, novelInput);
    const list = await listNovels(db, { sort: "latest", page: 1, createdBy: a });
    expect(list.items.map((n) => n.id)).toEqual([mine.novelId]);
  });
});

describe("가지 지도 배치", () => {
  const n = (id: string, parentId: string | null, depth: number, likeCount = 0, createdAt = 0): LayoutInput => ({
    id,
    parentId,
    depth,
    likeCount,
    createdAt,
  });
  //  r ─ a ─ a1 ─ a2      (기본 가지)
  //  │    └─ a1b
  //  └ b ─ b1
  const nodes = [
    n("r", null, 0),
    n("a", "r", 1),
    n("b", "r", 1, 0, 5),
    n("a1", "a", 2),
    n("a1b", "a", 2, 3),
    n("a2", "a1", 3),
    n("b1", "b", 2),
  ];
  const def = ["r", "a", "a1", "a2"];

  it("기본 가지는 0행 곧은 줄기, 나머지는 아래 행", () => {
    const { nodes: out, rows, cols } = layoutTree(nodes, def);
    const at = Object.fromEntries(out.map((x) => [x.id, [x.col, x.row]]));
    expect(at).toEqual({ r: [0, 0], a: [1, 0], a1: [2, 0], a2: [3, 0], a1b: [2, 1], b: [1, 2], b1: [2, 2] });
    expect(rows).toBe(3);
    expect(cols).toBe(4);
  });

  it("가지 굵기용 끝 장 수, 끝 장 표시", () => {
    const out = Object.fromEntries(layoutTree(nodes, def).nodes.map((x) => [x.id, x]));
    expect(out.r.leaves).toBe(3);
    expect(out.a.leaves).toBe(2);
    expect(out.a2.isLeaf && !out.a.isLeaf).toBe(true);
    expect(out.a1.onDefault && !out.b.onDefault).toBe(true);
  });

  it("같은 칸에 두 장이 겹치지 않는다", () => {
    const { nodes: out } = layoutTree(nodes, def);
    expect(new Set(out.map((x) => `${x.col},${x.row}`)).size).toBe(out.length);
  });

  it("경로 강조용 id 집합", () => {
    expect([...pathIds(nodes, "a1b")].sort()).toEqual(["a", "a1b", "r"]);
    expect(pathIds(nodes, null).size).toBe(0);
  });

  it("깊은 트리(3,000장)도 처리", () => {
    const deep = Array.from({ length: 3000 }, (_, i) => n(`c${i}`, i ? `c${i - 1}` : null, i));
    const { rows, cols } = layoutTree(deep, []);
    expect([rows, cols]).toEqual([1, 3000]);
  });
});
