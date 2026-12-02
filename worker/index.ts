import { Hono } from "hono";
import { sql } from "drizzle-orm";
import { createDb } from "./db/client";
import { createAuth } from "./auth";
import { loadSession } from "./middleware/auth";
import { meRoutes } from "./routes/me";
import type { AppEnv } from "./app-env";

export type { AppEnv } from "./app-env";

const app = new Hono<AppEnv>().basePath("/api");

app.use("*", async (c, next) => {
  const db = createDb(c.env.DB);
  c.set("db", db);
  c.set("auth", createAuth(c.env, db));
  await next();
});

// Better Auth 엔드포인트 (/api/auth/sign-up/email, /api/auth/sign-in/social, ...)
app.on(["GET", "POST"], "/auth/*", (c) => c.get("auth").handler(c.req.raw));

app.use("*", loadSession);

// 클라이언트가 로그인 수단을 그릴 때 사용
app.get("/config", (c) =>
  c.json({ googleEnabled: Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET) }),
);

app.route("/me", meRoutes);

app.get("/health", async (c) => {
  const rows = await c
    .get("db")
    .all<{ name: string }>(
      sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT GLOB '_*' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB 'd1_*' ORDER BY name`,
    );
  return c.json({ ok: true, tables: rows.map((r) => r.name) });
});

app.notFound((c) => c.json({ error: "Not Found" }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Internal Server Error" }, 500);
});

export default app satisfies ExportedHandler<Env>;
