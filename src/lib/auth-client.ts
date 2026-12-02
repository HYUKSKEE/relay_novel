import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

// 같은 도메인의 /api/auth 로 요청 (세션은 httpOnly 쿠키)
export const authClient = createAuthClient({
  basePath: "/api/auth",
  plugins: [
    inferAdditionalFields({
      user: { nickname: { type: "string", required: false, input: false } },
    }),
  ],
});

export const { useSession, signIn, signUp, signOut } = authClient;
