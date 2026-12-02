import type { Db } from "./db/client";
import type { Auth, Session, SessionUser } from "./auth";

export type AppEnv = {
  Bindings: Env;
  Variables: {
    db: Db;
    auth: Auth;
    /** 비로그인이면 null */
    user: SessionUser | null;
    session: Session | null;
  };
};

/** requireAuth 이후의 라우트에서 user가 null이 아님을 표현 */
export type AuthedEnv = AppEnv & {
  Variables: AppEnv["Variables"] & { user: SessionUser; session: Session };
};
