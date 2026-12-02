import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Db } from "./db/client";
import * as schema from "./db/schema";

/**
 * Worker는 요청마다 env가 주어지므로 auth 인스턴스도 요청 단위로 만든다.
 */
export function createAuth(env: Env, db: Db) {
  const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    basePath: "/api/auth",
    trustedOrigins: [env.BETTER_AUTH_URL],
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    socialProviders: googleEnabled
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID!,
            clientSecret: env.GOOGLE_CLIENT_SECRET!,
            prompt: "select_account",
          },
        }
      : {},
    user: {
      additionalFields: {
        // 닉네임은 Better Auth의 회원가입/updateUser로는 못 바꾸고(input: false)
        // 검증이 들어간 PUT /api/me/nickname 으로만 설정한다.
        nickname: { type: "string", required: false, input: false },
      },
    },
    // 로그인·가입 시도 제한. D1에 저장해 여러 서버에 걸쳐 정확하게 센다.
    // (Cloudflare Rate Limiting 바인딩은 서버별로 따로 세어 느슨하다 → 앞단 보조 장치로만 사용)
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 5 },
        // 페이지마다 불리는 세션 확인은 제한하지 않는다 (매번 DB 쓰기를 만들지 않도록)
        "/get-session": false,
      },
    },
    advanced: {
      database: { generateId: () => crypto.randomUUID() },
      // Cloudflare가 넣어 주는 실제 접속 IP
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type SessionUser = Auth["$Infer"]["Session"]["user"];
export type Session = Auth["$Infer"]["Session"]["session"];
