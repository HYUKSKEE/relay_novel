import { describe, expect, it } from "vitest";
import { exports } from "cloudflare:workers";
import { VALID } from "./helpers";

const ORIGIN = "http://localhost";
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  exports.default.fetch(`${ORIGIN}/api${path}`, {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("남용 방지", () => {
  it("같은 IP에서 로그인 시도가 1분에 5번을 넘으면 429 (D1에 저장해 정확히 센다)", async () => {
    const ip = `10.0.0.${Math.floor(Math.random() * 250)}`;
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const r = await post("/auth/sign-in/email", { email: "x@test.com", password: "wrongpass1" }, { "cf-connecting-ip": ip });
      statuses.push(r.status);
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses.slice(5).every((s) => s === 429)).toBe(true);
    // 다른 IP는 영향 없음
    const other = await post("/auth/sign-in/email", { email: "x@test.com", password: "wrongpass1" }, { "cf-connecting-ip": "10.9.9.9" });
    expect(other.status).toBe(401);
  });

  it("한 사용자가 1분에 글을 10번 넘게 등록하면 429", async () => {
    const res = await post("/auth/sign-up/email", { email: `${crypto.randomUUID()}@test.com`, password: "password123", name: "r" });
    const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    await exports.default.fetch(`${ORIGIN}/api/me/nickname`, {
      method: "PUT",
      headers: { Origin: ORIGIN, "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ nickname: `도배${Math.floor(Math.random() * 1e6)}` }),
    });
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const r = await post(
        "/novels",
        { title: `도배 ${i}`, genre: "etc", firstChapter: { content: VALID } },
        { Cookie: cookie },
      );
      statuses.push(r.status);
    }
    expect(statuses.filter((s) => s === 201)).toHaveLength(10);
    expect(statuses.at(-1)).toBe(429);
  });

  it("동시에 몰려도 5번까지만 통과한다", async () => {
    const ip = `10.1.0.${Math.floor(Math.random() * 250)}`;
    const statuses = await Promise.all(
      Array.from({ length: 12 }, () =>
        post("/auth/sign-in/email", { email: "y@test.com", password: "wrongpass1" }, { "cf-connecting-ip": ip }).then(
          (r) => r.status,
        ),
      ),
    );
    expect(statuses.filter((s) => s === 401)).toHaveLength(5);
  });

  it("세션 확인은 제한하지 않는다", async () => {
    const ip = "10.2.0.1";
    for (let i = 0; i < 70; i++) {
      const r = await exports.default.fetch(`${ORIGIN}/api/auth/get-session`, { headers: { "cf-connecting-ip": ip } });
      expect(r.status).toBe(200);
    }
  });

  it("API 응답에 보안 헤더가 붙는다", async () => {
    const r = await exports.default.fetch(`${ORIGIN}/api/health`);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("x-frame-options")).toBe("SAMEORIGIN");
  });
});
