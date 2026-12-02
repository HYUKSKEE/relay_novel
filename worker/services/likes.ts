import { and, count, eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { chapters, likes } from "../db/schema";
import type { LikeResult } from "../../shared/api-types";
import { ServiceError } from "./errors";

/**
 * 좋아요 켜기/끄기 (멱등). 좋아요 합이 기본 가지를 정하므로
 * 자기 장에는 누를 수 없다 (자기 가지를 기본으로 밀어 올리는 것 방지).
 */
export async function setLike(db: Db, userId: string, chapterId: string, liked: boolean): Promise<LikeResult> {
  const chapter = await db
    .select({ authorId: chapters.authorId })
    .from(chapters)
    .where(eq(chapters.id, chapterId))
    .get();
  if (!chapter) throw new ServiceError(404, "CHAPTER_NOT_FOUND", "장을 찾을 수 없습니다.");
  if (chapter.authorId === userId) {
    throw new ServiceError(403, "SELF_LIKE", "내가 쓴 장에는 좋아요를 누를 수 없어요.");
  }

  if (liked) {
    await db.insert(likes).values({ userId, chapterId }).onConflictDoNothing();
  } else {
    await db.delete(likes).where(and(eq(likes.userId, userId), eq(likes.chapterId, chapterId)));
  }
  const row = await db.select({ n: count() }).from(likes).where(eq(likes.chapterId, chapterId)).get();
  return { likeCount: row?.n ?? 0, likedByMe: liked };
}
