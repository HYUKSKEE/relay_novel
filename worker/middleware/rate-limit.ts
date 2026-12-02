import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../app-env";

const tooMany = { error: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.", code: "RATE_LIMITED" } as const;

/** 비밀번호 대입·가입 남용 방지: 인증 시도는 IP 기준으로 제한 */
const LIMITED_AUTH_PATHS = /^\/api\/auth\/(sign-in|sign-up|forget-password|reset-password|request-password-reset)/;

export const authRateLimit = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.method === "POST" && LIMITED_AUTH_PATHS.test(c.req.path)) {
    // Cloudflare가 항상 넣어 주는 헤더. 없으면(로컬 개발) 제한하지 않는다
    const ip = c.req.header("cf-connecting-ip");
    if (ip) {
      const { success } = await c.env.AUTH_LIMITER.limit({ key: `auth:${ip}` });
      if (!success) return c.json(tooMany, 429);
    }
  }
  await next();
});

/** 글 등록 도배 방지: 로그인 사용자 기준 (requireNickname 뒤에 둔다) */
export const writeRateLimit = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get("user");
  if (user) {
    const { success } = await c.env.WRITE_LIMITER.limit({ key: `write:${user.id}` });
    if (!success) return c.json(tooMany, 429);
  }
  await next();
});
