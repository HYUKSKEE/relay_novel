import { Hono } from "hono";
import type { AppEnv } from "../app-env";
import { requireAuth } from "../middleware/auth";
import { parseJson } from "../lib/validate";
import { updateChapterBody } from "../../shared/validation";
import { deleteChapter, setEnding, updateChapter } from "../services/chapters";
import { getChapterView, getStoryContext } from "../services/queries";
import { setLike } from "../services/likes";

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
  )
  // 갈래 마무리 (멱등, 소설을 시작한 작가만): PUT = 결말로 정하기, DELETE = 되돌리기
  .put("/:id/ending", requireAuth, async (c) =>
    c.json(await setEnding(c.get("db"), c.get("user").id, c.req.param("id"), true)),
  )
  .delete("/:id/ending", requireAuth, async (c) =>
    c.json(await setEnding(c.get("db"), c.get("user").id, c.req.param("id"), false)),
  )
  // 좋아요 (멱등): PUT = 누르기, DELETE = 취소
  .put("/:id/like", requireAuth, async (c) =>
    c.json(await setLike(c.get("db"), c.get("user").id, c.req.param("id"), true)),
  )
  .delete("/:id/like", requireAuth, async (c) =>
    c.json(await setLike(c.get("db"), c.get("user").id, c.req.param("id"), false)),
  );
