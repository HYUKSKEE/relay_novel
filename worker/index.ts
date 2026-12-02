import { Hono } from "hono";
import { sql } from "drizzle-orm";
import { createDb, type Db } from "./db/client";

export type AppEnv = {
  Bindings: Env;
  Variables: { db: Db };
};

const app = new Hono<AppEnv>().basePath("/api");

app.use("*", async (c, next) => {
  c.set("db", createDb(c.env.DB));
  await next();
});

app.get("/health", async (c) => {
  const db = c.get("db");
  const rows = await db.all<{ name: string }>(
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
