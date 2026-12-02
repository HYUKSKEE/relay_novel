import { createMiddleware } from "hono/factory";
import type { AppEnv, AuthedEnv } from "../app-env";

/** 모든 /api 요청: 세션이 있으면 user/session을 채운다 (없어도 통과) */
export const loadSession = createMiddleware<AppEnv>(async (c, next) => {
  const result = await c.get("auth").api.getSession({ headers: c.req.raw.headers });
  c.set("user", result?.user ?? null);
  c.set("session", result?.session ?? null);
  await next();
});

/** 쓰기 API: 로그인 필수 */
export const requireAuth = createMiddleware<AuthedEnv>(async (c, next) => {
  if (!c.get("user")) {
    return c.json({ error: "로그인이 필요합니다.", code: "UNAUTHORIZED" }, 401);
  }
  await next();
});

/** 글쓰기 API: 로그인 + 닉네임 설정 완료 필수 (작가 이름으로 표시되므로) */
export const requireNickname = createMiddleware<AuthedEnv>(async (c, next) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: "로그인이 필요합니다.", code: "UNAUTHORIZED" }, 401);
  }
  if (!user.nickname) {
    return c.json({ error: "닉네임을 먼저 설정해 주세요.", code: "NICKNAME_REQUIRED" }, 403);
  }
  await next();
});
