/** 마이페이지: 알림, 내가 시작한 소설, 내가 쓴 장 */
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { notifications } from "../db/schema";
import type { MyChapterItem, NotificationItem, Paged } from "../../shared/api-types";

export const ME_PAGE_SIZE = 20;

const paged = <T>(items: T[], page: number, total: number): Paged<T> => ({
  items,
  page,
  pageSize: ME_PAGE_SIZE,
  total,
  totalPages: Math.max(1, Math.ceil(total / ME_PAGE_SIZE)),
});

export async function listNotifications(db: Db, userId: string, page: number): Promise<Paged<NotificationItem>> {
  const offset = (page - 1) * ME_PAGE_SIZE;
  const [rows, totalRow] = await Promise.all([
    db.all<Omit<NotificationItem, "isRead"> & { isRead: number }>(sql`
      SELECT n.id, n.type, n.is_read AS isRead, n.created_at AS createdAt,
             c.id AS chapterId, c.depth AS chapterDepth, c.title AS chapterTitle,
             u.nickname AS actorNickname,
             p.id AS parentId, p.title AS parentTitle,
             nv.id AS novelId, nv.title AS novelTitle
      FROM notifications n
      JOIN chapters c ON c.id = n.chapter_id
      JOIN chapters p ON p.id = c.parent_id
      JOIN "user" u ON u.id = c.author_id
      JOIN novels nv ON nv.id = c.novel_id
      WHERE n.user_id = ${userId}
      ORDER BY n.created_at DESC, n.rowid DESC
      LIMIT ${ME_PAGE_SIZE} OFFSET ${offset}`),
    db.get<{ total: number }>(sql`SELECT COUNT(*) AS total FROM notifications WHERE user_id = ${userId}`),
  ]);
  return paged(
    rows.map((r) => ({ ...r, isRead: r.isRead === 1 })),
    page,
    totalRow?.total ?? 0,
  );
}

export async function unreadCount(db: Db, userId: string): Promise<number> {
  const row = await db.get<{ n: number }>(
    sql`SELECT COUNT(*) AS n FROM notifications WHERE user_id = ${userId} AND is_read = 0`,
  );
  return row?.n ?? 0;
}

/** ids가 없으면 전부 읽음. 남의 알림은 user_id 조건으로 걸러진다. */
export async function markRead(db: Db, userId: string, ids?: string[]) {
  const mine = eq(notifications.userId, userId);
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(ids?.length ? and(mine, inArray(notifications.id, ids.slice(0, 100))) : mine);
  return { unread: await unreadCount(db, userId) };
}

export async function listMyChapters(db: Db, userId: string, page: number): Promise<Paged<MyChapterItem>> {
  const offset = (page - 1) * ME_PAGE_SIZE;
  const [rows, totalRow] = await Promise.all([
    db.all<Omit<MyChapterItem, "isAiAssisted"> & { isAiAssisted: number }>(sql`
      SELECT c.id, c.depth, c.title, c.is_ai_assisted AS isAiAssisted, c.created_at AS createdAt,
             nv.id AS novelId, nv.title AS novelTitle,
             (SELECT COUNT(*) FROM likes l WHERE l.chapter_id = c.id) AS likeCount,
             (SELECT COUNT(*) FROM chapters k WHERE k.parent_id = c.id) AS childCount
      FROM chapters c JOIN novels nv ON nv.id = c.novel_id
      WHERE c.author_id = ${userId}
      ORDER BY c.created_at DESC, c.rowid DESC
      LIMIT ${ME_PAGE_SIZE} OFFSET ${offset}`),
    db.get<{ total: number }>(sql`SELECT COUNT(*) AS total FROM chapters WHERE author_id = ${userId}`),
  ]);
  return paged(
    rows.map((r) => ({ ...r, isAiAssisted: r.isAiAssisted === 1 })),
    page,
    totalRow?.total ?? 0,
  );
}
