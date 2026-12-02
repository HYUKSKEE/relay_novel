/**
 * 소설/장 쓰기 서비스. 모든 권한·규칙 검증이 이 모듈을 거친다.
 * author_id, depth, novel_id는 절대 클라이언트 값을 쓰지 않는다.
 */
import { and, count, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { chapters, novels, notifications } from "../db/schema";
import type { CreateChapterInput, CreateNovelInput, UpdateChapterInput } from "../../shared/validation";
import { ServiceError } from "./errors";
import {
  assertCanModify,
  assertNotEnded,
  assertParentInNovel,
  nextDepth,
  notificationTypeFor,
  validateContent,
} from "./rules";

/** 다른 요청이 그 사이에 자식을 붙였는지 원자적으로 확인하기 위한 조건 */
const hasNoChildren = (chapterId: string) =>
  sql`NOT EXISTS (SELECT 1 FROM chapters AS child WHERE child.parent_id = ${chapterId})`;

async function childCountOf(db: Db, chapterId: string): Promise<number> {
  const row = await db.select({ n: count() }).from(chapters).where(eq(chapters.parentId, chapterId)).get();
  return row?.n ?? 0;
}

async function getChapterOrThrow(db: Db, chapterId: string) {
  const chapter = await db.select().from(chapters).where(eq(chapters.id, chapterId)).get();
  if (!chapter) throw new ServiceError(404, "CHAPTER_NOT_FOUND", "장을 찾을 수 없습니다.");
  return chapter;
}

function isForeignKeyError(e: unknown) {
  const msg = String((e as { cause?: unknown })?.cause ?? e);
  return msg.includes("FOREIGN KEY");
}

/** 새 소설 = 소설 행 + 첫 장(루트)을 한 트랜잭션으로 */
export async function createNovel(db: Db, userId: string, input: CreateNovelInput) {
  const content = validateContent(input.firstChapter.content);
  const novelId = crypto.randomUUID();
  const chapterId = crypto.randomUUID();

  await db.batch([
    db.insert(novels).values({
      id: novelId,
      title: input.title,
      synopsis: input.synopsis,
      genre: input.genre,
      createdBy: userId,
    }),
    db.insert(chapters).values({
      id: chapterId,
      novelId,
      parentId: null,
      authorId: userId,
      title: input.firstChapter.title,
      content,
      isAiAssisted: input.firstChapter.isAiAssisted,
      depth: 0,
    }),
  ]);
  return { novelId, chapterId };
}

/**
 * 이어쓰기/가지치기 (구조상 동일: 부모 아래에 자식 추가).
 * 동시에 같은 부모에 쓰면 막지 않고 그대로 가지가 둘이 된다 (규칙 4).
 */
export async function createChapter(db: Db, userId: string, novelId: string, input: CreateChapterInput) {
  const novel = await db.select({ id: novels.id }).from(novels).where(eq(novels.id, novelId)).get();
  if (!novel) throw new ServiceError(404, "NOVEL_NOT_FOUND", "소설을 찾을 수 없습니다.");

  const parent = await db.select().from(chapters).where(eq(chapters.id, input.parentId)).get();
  assertParentInNovel(parent, novelId);
  assertNotEnded(parent);
  const content = validateContent(input.content);
  const depth = nextDepth(parent);
  const siblingsBefore = await childCountOf(db, parent.id);

  const chapterId = crypto.randomUUID();
  const insertChapter = db.insert(chapters).values({
    id: chapterId,
    novelId,
    parentId: parent.id,
    authorId: userId,
    title: input.title,
    content,
    isAiAssisted: input.isAiAssisted,
    depth,
  });
  try {
    // 내 장 뒤에 내가 이어 쓴 경우엔 나에게 알리지 않는다
    if (parent.authorId === userId) {
      await insertChapter;
    } else {
      await db.batch([
        insertChapter,
        db.insert(notifications).values({
          userId: parent.authorId,
          chapterId,
          type: notificationTypeFor(siblingsBefore),
        }),
      ]);
    }
  } catch (e) {
    // 검사 직후 부모가 삭제된 경우 (부모 작가가 동시에 삭제)
    if (isForeignKeyError(e)) {
      throw new ServiceError(404, "PARENT_NOT_FOUND", "이어 쓸 장을 찾을 수 없습니다.");
    }
    throw e;
  }
  return { chapterId, depth };
}

/** 규칙 5: 본인 글 + 자식 없음일 때만 수정 */
export async function updateChapter(db: Db, userId: string, chapterId: string, input: UpdateChapterInput) {
  const chapter = await getChapterOrThrow(db, chapterId);
  assertCanModify(chapter, userId, await childCountOf(db, chapterId));

  const patch: Partial<typeof chapters.$inferInsert> = { updatedAt: new Date() };
  if (input.title !== undefined) patch.title = input.title;
  if (input.content !== undefined) patch.content = validateContent(input.content);
  if (input.isAiAssisted !== undefined) patch.isAiAssisted = input.isAiAssisted;

  // 검사와 수정 사이에 누가 이어 썼을 수 있으므로 조건을 UPDATE 자체에 다시 건다
  const updated = await db
    .update(chapters)
    .set(patch)
    .where(and(eq(chapters.id, chapterId), eq(chapters.authorId, userId), hasNoChildren(chapterId)))
    .returning({ id: chapters.id })
    .get();
  if (!updated) assertCanModify(chapter, userId, 1); // → CHAPTER_LOCKED
  return { chapterId };
}

/**
 * 규칙 5: 본인 글 + 자식 없음일 때만 삭제.
 * 첫 장(루트)을 지우면 소설 자체가 사라진다.
 */
export async function deleteChapter(db: Db, userId: string, chapterId: string) {
  const chapter = await getChapterOrThrow(db, chapterId);
  assertCanModify(chapter, userId, await childCountOf(db, chapterId));

  const deleteStmt = db
    .delete(chapters)
    .where(and(eq(chapters.id, chapterId), eq(chapters.authorId, userId), hasNoChildren(chapterId)))
    .returning({ id: chapters.id });

  let deleted: { id: string }[];
  if (chapter.parentId === null) {
    const [rows] = await db.batch([
      deleteStmt,
      // 루트가 실제로 지워졌을 때만(남은 장이 없을 때만) 소설 삭제
      db
        .delete(novels)
        .where(
          and(
            eq(novels.id, chapter.novelId),
            sql`NOT EXISTS (SELECT 1 FROM chapters AS c WHERE c.novel_id = ${chapter.novelId})`,
          ),
        ),
    ]);
    deleted = rows;
  } else {
    deleted = await deleteStmt.all();
  }
  if (deleted.length === 0) assertCanModify(chapter, userId, 1); // → CHAPTER_LOCKED

  return {
    novelId: chapter.novelId,
    parentId: chapter.parentId,
    novelDeleted: chapter.parentId === null,
  };
}

/**
 * 갈래 마무리: 소설을 시작한 작가만, 아직 뒤에 이어진 장이 없는 장을 결말로 정하거나 되돌린다.
 * 결말인 장 뒤에는 아무도 이어 쓸 수 없다.
 */
export async function setEnding(db: Db, userId: string, chapterId: string, ended: boolean) {
  const chapter = await getChapterOrThrow(db, chapterId);
  const novel = await db
    .select({ createdBy: novels.createdBy })
    .from(novels)
    .where(eq(novels.id, chapter.novelId))
    .get();
  if (novel?.createdBy !== userId) {
    throw new ServiceError(403, "NOT_NOVEL_OWNER", "소설을 시작한 작가만 갈래의 결말을 정할 수 있습니다.");
  }

  if (!ended) {
    await db.update(chapters).set({ endedAt: null }).where(eq(chapters.id, chapterId));
    return { chapterId, isEnding: false };
  }

  // 검사와 수정 사이에 누가 이어 썼을 수 있으므로 조건을 UPDATE 자체에 건다 (이미 결말이면 시각 유지)
  const updated = await db
    .update(chapters)
    .set({ endedAt: sql`COALESCE(${chapters.endedAt}, ${Date.now()})` })
    .where(and(eq(chapters.id, chapterId), hasNoChildren(chapterId)))
    .returning({ id: chapters.id })
    .get();
  if (!updated) {
    throw new ServiceError(409, "CHAPTER_LOCKED", "이미 뒤에 이어진 장이 있어 결말로 정할 수 없습니다.");
  }
  return { chapterId, isEnding: true };
}
