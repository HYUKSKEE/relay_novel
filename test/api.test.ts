/** HTTP 레벨: 세션 미들웨어, 권한, 클라이언트 값 무시가 실제 라우트에서 지켜지는지 */
import { beforeAll, describe, expect, it } from "vitest";
import { exports } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { chapters } from "../worker/db/schema";
import { VALID, db, text } from "./helpers";

const ORIGIN = "http://localhost";

async function call(method: string, path: string, opts: { cookie?: string; body?: unknown } = {}) {
  const res = await exports.default.fetch(`${ORIGIN}/api${path}`, {
    method,
    headers: {
      Origin: ORIGIN,
      ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(opts.cookie ? { Cookie: opts.cookie } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const json = (await res.json().catch(() => null)) as any;
  return { status: res.status, json, headers: res.headers };
}

/** 이메일 가입 → 세션 쿠키 (닉네임은 선택) */
async function signUp(nickname?: string) {
  const email = `${crypto.randomUUID()}@test.com`;
  const res = await call("POST", "/auth/sign-up/email", {
    body: { email, password: "password123", name: "tester" },
  });
  expect(res.status).toBe(200);
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  if (nickname) {
    const r = await call("PUT", "/me/nickname", { cookie, body: { nickname } });
    expect(r.status).toBe(200);
  }
  return { cookie, userId: res.json.user.id as string };
}

const newNovelBody = {
  title: "API 소설",
  genre: "mystery",
  synopsis: "한 줄 소개",
  firstChapter: { title: "시작", content: VALID },
};

let alice: { cookie: string; userId: string };
let bob: { cookie: string; userId: string };
beforeAll(async () => {
  alice = await signUp(`앨리스${Math.floor(Math.random() * 1e6)}`);
  bob = await signUp(`밥${Math.floor(Math.random() * 1e6)}`);
});

describe("인증", () => {
  it("비로그인은 쓰기 API를 쓸 수 없다 (401)", async () => {
    expect((await call("POST", "/novels", { body: newNovelBody })).status).toBe(401);
    expect((await call("POST", "/novels/x/chapters", { body: {} })).status).toBe(401);
    expect((await call("PATCH", "/chapters/x", { body: { title: "a" } })).status).toBe(401);
    expect((await call("DELETE", "/chapters/x")).status).toBe(401);
  });

  it("닉네임을 정하지 않으면 글을 쓸 수 없다 (403)", async () => {
    const noNick = await signUp();
    const res = await call("POST", "/novels", { cookie: noNick.cookie, body: newNovelBody });
    expect(res.status).toBe(403);
    expect(res.json.code).toBe("NICKNAME_REQUIRED");
  });

  it("읽기 API는 비로그인도 쓸 수 있다", async () => {
    const created = await call("POST", "/novels", { cookie: alice.cookie, body: newNovelBody });
    const { novelId, chapterId } = created.json;
    expect((await call("GET", "/novels")).status).toBe(200);
    expect((await call("GET", `/novels/${novelId}`)).status).toBe(200);
    expect((await call("GET", `/novels/${novelId}/tree`)).status).toBe(200);
    const view = await call("GET", `/chapters/${chapterId}`);
    expect(view.status).toBe(200);
    expect(view.json.chapter.content).toBe(VALID);
  });
});

describe("클라이언트가 보낸 author_id / depth / novel_id는 무시", () => {
  it("작가는 세션 사용자, depth는 서버 계산", async () => {
    const created = await call("POST", "/novels", {
      cookie: alice.cookie,
      body: { ...newNovelBody, createdBy: bob.userId, firstChapter: { ...newNovelBody.firstChapter, authorId: bob.userId, depth: 99 } },
    });
    expect(created.status).toBe(201);
    const { novelId, chapterId: root } = created.json;

    const res = await call("POST", `/novels/${novelId}/chapters`, {
      cookie: bob.cookie,
      body: { parentId: root, content: VALID, authorId: alice.userId, depth: 42, novelId: "other" },
    });
    expect(res.status).toBe(201);
    const row = await db.select().from(chapters).where(eq(chapters.id, res.json.chapterId)).get();
    expect(row).toMatchObject({ authorId: bob.userId, depth: 1, novelId });

    const rootRow = await db.select().from(chapters).where(eq(chapters.id, root)).get();
    expect(rootRow).toMatchObject({ authorId: alice.userId, depth: 0 });
  });
});

describe("규칙이 API 응답 코드로 드러난다", () => {
  it("분량·권한·연달아 쓰기·고정", async () => {
    const { json } = await call("POST", "/novels", { cookie: alice.cookie, body: newNovelBody });
    const { novelId, chapterId: root } = json;

    const long = await call("POST", `/novels/${novelId}/chapters`, {
      cookie: bob.cookie,
      body: { parentId: root, content: text(3001) },
    });
    expect([long.status, long.json.code]).toEqual([400, "CONTENT_LENGTH"]);

    const notMine = await call("PATCH", `/chapters/${root}`, { cookie: bob.cookie, body: { title: "탈취" } });
    expect([notMine.status, notMine.json.code]).toEqual([403, "NOT_AUTHOR"]);

    const mine = await call("PATCH", `/chapters/${root}`, { cookie: alice.cookie, body: { title: "고친 제목" } });
    expect(mine.status).toBe(200);

    // 내 장 뒤에 내가 이어 쓰기 허용 → 이어진 장이 생겼으니 첫 장은 고정된다
    const consecutive = await call("POST", `/novels/${novelId}/chapters`, {
      cookie: alice.cookie,
      body: { parentId: root, content: VALID },
    });
    expect(consecutive.status).toBe(201);
    const locked = await call("DELETE", `/chapters/${root}`, { cookie: alice.cookie });
    expect([locked.status, locked.json.code]).toEqual([409, "CHAPTER_LOCKED"]);

    // 최소 분량은 없다
    const short = await call("POST", `/novels/${novelId}/chapters`, {
      cookie: bob.cookie,
      body: { parentId: root, content: "짧은 장도 된다." },
    });
    expect(short.status).toBe(201);
  });

  it("갈래 마무리: 소설을 시작한 작가만 PUT/DELETE, 결말 뒤로는 409", async () => {
    const { json } = await call("POST", "/novels", { cookie: alice.cookie, body: newNovelBody });
    const { novelId, chapterId: root } = json;
    const c1 = (await call("POST", `/novels/${novelId}/chapters`, { cookie: bob.cookie, body: { parentId: root, content: VALID } })).json.chapterId;

    expect((await call("PUT", `/chapters/${c1}/ending`)).status).toBe(401);
    const byBob = await call("PUT", `/chapters/${c1}/ending`, { cookie: bob.cookie });
    expect([byBob.status, byBob.json.code]).toEqual([403, "NOT_NOVEL_OWNER"]);

    const ended = await call("PUT", `/chapters/${c1}/ending`, { cookie: alice.cookie });
    expect([ended.status, ended.json]).toEqual([200, { chapterId: c1, isEnding: true }]);
    const blocked = await call("POST", `/novels/${novelId}/chapters`, { cookie: bob.cookie, body: { parentId: c1, content: VALID } });
    expect([blocked.status, blocked.json.code]).toEqual([409, "BRANCH_ENDED"]);
    expect((await call("GET", `/novels/${novelId}/tree`)).json.nodes.find((n: any) => n.id === c1).isEnding).toBe(true);

    const undone = await call("DELETE", `/chapters/${c1}/ending`, { cookie: alice.cookie });
    expect(undone.json.isEnding).toBe(false);
  });

  it("잘못된 입력은 400 VALIDATION", async () => {
    const bad = await call("POST", "/novels", { cookie: alice.cookie, body: { ...newNovelBody, genre: "없는장르" } });
    expect([bad.status, bad.json.code]).toEqual([400, "VALIDATION"]);
    const noBody = await call("PATCH", "/chapters/x", { cookie: alice.cookie, body: {} });
    expect([noBody.status, noBody.json.code]).toEqual([400, "VALIDATION"]);
  });
});

describe("목록", () => {
  it("장르 필터와 정렬, 페이지네이션 정보", async () => {
    const genre = "horror";
    const a = await call("POST", "/novels", { cookie: alice.cookie, body: { ...newNovelBody, genre, title: "적은 장" } });
    const b = await call("POST", "/novels", { cookie: alice.cookie, body: { ...newNovelBody, genre, title: "많은 장" } });
    await call("POST", `/novels/${b.json.novelId}/chapters`, {
      cookie: bob.cookie,
      body: { parentId: b.json.chapterId, content: VALID },
    });

    const list = await call("GET", `/novels?genre=${genre}&sort=chapters`);
    expect(list.status).toBe(200);
    expect(list.json.items.every((n: any) => n.genre === genre)).toBe(true);
    const ids = list.json.items.map((n: any) => n.id);
    expect(ids.indexOf(b.json.novelId)).toBeLessThan(ids.indexOf(a.json.novelId));
    expect(list.json).toMatchObject({ page: 1, pageSize: 12 });

    const weird = await call("GET", "/novels?sort=DROP&page=-5");
    expect(weird.status).toBe(200);
    expect(weird.json.page).toBe(1);
  });

  it("검색: 제목·소개·작가 닉네임, %와 _는 글자 그대로", async () => {
    const tag = crypto.randomUUID().slice(0, 8);
    const t = await call("POST", "/novels", { cookie: alice.cookie, body: { ...newNovelBody, title: `검색제목${tag}` } });
    const s = await call("POST", "/novels", { cookie: bob.cookie, body: { ...newNovelBody, title: "다른 이름", synopsis: `소개 속 ${tag}` } });
    const pct = await call("POST", "/novels", { cookie: bob.cookie, body: { ...newNovelBody, title: `100%_${tag}` } });

    const ids = async (q: string) =>
      (await call("GET", `/novels?q=${encodeURIComponent(q)}`)).json.items.map((n: any) => n.id).sort();

    expect(await ids(tag)).toEqual([t.json.novelId, s.json.novelId, pct.json.novelId].sort());
    expect(await ids(`  검색제목${tag}  `)).toEqual([t.json.novelId]); // 앞뒤 공백 무시
    expect(await ids(`%_${tag}`)).toEqual([pct.json.novelId]); // 와일드카드로 해석되지 않는다
    expect(await ids(`0__${tag}`)).toEqual([]);

    const nick: string = (await call("GET", "/me", { cookie: alice.cookie })).json.user.nickname;
    const byNick = (await call("GET", `/novels?q=${encodeURIComponent(nick)}`)).json.items;
    expect(byNick.some((n: any) => n.id === t.json.novelId)).toBe(true);
    expect(byNick.some((n: any) => n.id === s.json.novelId)).toBe(false); // 밥의 소설은 안 나온다

    const count = await call("GET", `/novels?q=${tag}`);
    expect(count.json.total).toBe(3);
    expect((await call("GET", "/novels?q=" + "가".repeat(60))).status).toBe(200); // 너무 길면 무시
  });
});
