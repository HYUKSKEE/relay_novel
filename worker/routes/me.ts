import { Hono } from "hono";
import { and, eq, ne } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import { markReadBody, pageQuery, setNicknameBody } from "../../shared/validation";
import { parseJson, parseQuery } from "../lib/validate";
import { listMyChapters, listNotifications, markRead, unreadCount } from "../services/me";
import { listNovels } from "../services/queries";
import { user as userTable } from "../db/schema";
import type { AuthedEnv } from "../app-env";

export const meRoutes = new Hono<AuthedEnv>()
  .use(requireAuth)
  .get("/", (c) => {
    const u = c.get("user");
    return c.json({
      user: { id: u.id, email: u.email, nickname: u.nickname ?? null, image: u.image ?? null },
    });
  })
  .put("/nickname", async (c) => {
    const parsed = setNicknameBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "잘못된 요청입니다.", code: "VALIDATION" },
        400,
      );
    }
    const { nickname } = parsed.data;
    const me = c.get("user");
    const db = c.get("db");

    const taken = await db
      .select({ id: userTable.id })
      .from(userTable)
      .where(and(eq(userTable.nickname, nickname), ne(userTable.id, me.id)))
      .get();
    if (taken) {
      return c.json({ error: "이미 사용 중인 닉네임입니다.", code: "NICKNAME_TAKEN" }, 409);
    }

    try {
      await db
        .update(userTable)
        .set({ nickname, name: nickname })
        .where(eq(userTable.id, me.id));
    } catch (e) {
      // 동시에 같은 닉네임을 잡은 경우 UNIQUE 제약이 막아 준다
      if (String(e).includes("UNIQUE")) {
        return c.json({ error: "이미 사용 중인 닉네임입니다.", code: "NICKNAME_TAKEN" }, 409);
      }
      throw e;
    }
    return c.json({ nickname });
  })
  .get("/notifications", async (c) =>
    c.json(await listNotifications(c.get("db"), c.get("user").id, parseQuery(c, pageQuery).page)),
  )
  .get("/notifications/unread-count", async (c) =>
    c.json({ unread: await unreadCount(c.get("db"), c.get("user").id) }),
  )
  .post("/notifications/read", async (c) => {
    const { ids } = await parseJson(c, markReadBody);
    return c.json(await markRead(c.get("db"), c.get("user").id, ids));
  })
  .get("/novels", async (c) =>
    c.json(
      await listNovels(c.get("db"), {
        sort: "latest",
        page: parseQuery(c, pageQuery).page,
        createdBy: c.get("user").id,
      }),
    ),
  )
  .get("/chapters", async (c) =>
    c.json(await listMyChapters(c.get("db"), c.get("user").id, parseQuery(c, pageQuery).page)),
  );
