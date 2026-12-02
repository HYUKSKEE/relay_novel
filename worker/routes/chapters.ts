import { Hono } from "hono";
import type { AppEnv } from "../app-env";
import { requireAuth } from "../middleware/auth";
import { parseJson } from "../lib/validate";
import { updateChapterBody } from "../../shared/validation";
import { deleteChapter, updateChapter } from "../services/chapters";
import { getChapterView, getStoryContext } from "../services/queries";

export const chapterRoutes = new Hono<AppEnv>()
  .get("/:id", async (c) =>
    c.json(await getChapterView(c.get("db"), c.req.param("id"), c.get("user")?.id ?? null)),
  )
  // 루트부터 이 장까지 본문 (AI 프롬프트 만들기용, 공개 정보)
  .get("/:id/context", async (c) => c.json(await getStoryContext(c.get("db"), c.req.param("id"))))
  .patch("/:id", requireAuth, async (c) => {
    const input = await parseJson(c, updateChapterBody);
    return c.json(await updateChapter(c.get("db"), c.get("user").id, c.req.param("id"), input));
  })
  .delete("/:id", requireAuth, async (c) =>
    c.json(await deleteChapter(c.get("db"), c.get("user").id, c.req.param("id"))),
  );
