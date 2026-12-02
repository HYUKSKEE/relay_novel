import { Hono } from "hono";
import type { AppEnv } from "../app-env";
import { requireNickname } from "../middleware/auth";
import { writeRateLimit } from "../middleware/rate-limit";
import { parseJson, parseQuery } from "../lib/validate";
import { createChapterBody, createNovelBody, listNovelsQuery } from "../../shared/validation";
import { createChapter, createNovel } from "../services/chapters";
import { getNovelDetail, getNovelTree, listNovels } from "../services/queries";

export const novelRoutes = new Hono<AppEnv>()
  // 읽기: 비로그인 허용
  .get("/", async (c) => c.json(await listNovels(c.get("db"), parseQuery(c, listNovelsQuery))))
  .get("/:id", async (c) => c.json(await getNovelDetail(c.get("db"), c.req.param("id"))))
  .get("/:id/tree", async (c) => c.json(await getNovelTree(c.get("db"), c.req.param("id"))))
  // 쓰기: 로그인 + 닉네임 필수, 작가는 항상 세션 사용자
  .post("/", requireNickname, writeRateLimit, async (c) => {
    const input = await parseJson(c, createNovelBody);
    return c.json(await createNovel(c.get("db"), c.get("user").id, input), 201);
  })
  // 이어쓰기와 가지치기는 같은 엔드포인트 (parentId만 다름)
  .post("/:id/chapters", requireNickname, writeRateLimit, async (c) => {
    const input = await parseJson(c, createChapterBody);
    return c.json(await createChapter(c.get("db"), c.get("user").id, c.req.param("id"), input), 201);
  });
