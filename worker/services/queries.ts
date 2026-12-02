/** 읽기 전용 조회. 비로그인도 사용 (viewerId = null). */
import { sql } from "drizzle-orm";
import type { Db } from "../db/client";
import type { Genre } from "../../shared/constants";
import { NOVELS_PAGE_SIZE, type NovelSort } from "../../shared/validation";
import { ServiceError } from "./errors";
import type {
  ChapterView,
  NovelDetail,
  NovelList,
  NovelListItem,
  NovelTree,
  StoryContextDTO,
} from "../../shared/api-types";
import { defaultBranch, defaultNextChild, type TreeNode } from "./tree";

const toBool = (v: unknown) => v === 1 || v === true;

/* ---------------- 소설 목록 ---------------- */

const ORDER_BY: Record<NovelSort, string> = {
  latest: "n.created_at DESC, n.rowid DESC",
  popular: "likeCount DESC, n.created_at DESC, n.rowid DESC",
  chapters: "chapterCount DESC, n.created_at DESC, n.rowid DESC",
};

export async function listNovels(
  db: Db,
  {
    sort,
    genre,
    page,
    createdBy,
    q,
  }: { sort: NovelSort; genre?: Genre; page: number; createdBy?: string; q?: string },
): Promise<NovelList> {
  // LIKE의 %, _ 는 글자 그대로 찾도록 ! 로 이스케이프
  const pattern = q ? `%${q.replace(/[!%_]/g, "!$&")}%` : null;
  const conds = [
    genre ? sql`n.genre = ${genre}` : null,
    createdBy ? sql`n.created_by = ${createdBy}` : null,
    pattern
      ? sql`(n.title LIKE ${pattern} ESCAPE '!' OR n.synopsis LIKE ${pattern} ESCAPE '!' OR u.nickname LIKE ${pattern} ESCAPE '!')`
      : null,
  ].filter(
    (c): c is NonNullable<typeof c> => c !== null,
  );
  const where = conds.length ? sql`WHERE ${sql.join(conds, sql` AND `)}` : sql``;
  const offset = (page - 1) * NOVELS_PAGE_SIZE;

  const [items, totalRow] = await Promise.all([
    db.all<NovelListItem>(sql`
      SELECT n.id, n.title, n.synopsis, n.genre, n.created_at AS createdAt,
             u.nickname AS authorNickname,
             (SELECT COUNT(*) FROM chapters c WHERE c.novel_id = n.id) AS chapterCount,
             (SELECT COUNT(*) FROM likes l JOIN chapters c ON c.id = l.chapter_id
               WHERE c.novel_id = n.id) AS likeCount,
             (SELECT MAX(c.created_at) FROM chapters c WHERE c.novel_id = n.id) AS lastChapterAt
      FROM novels n
      JOIN "user" u ON u.id = n.created_by
      ${where}
      ORDER BY ${sql.raw(ORDER_BY[sort])}
      LIMIT ${NOVELS_PAGE_SIZE} OFFSET ${offset}`),
    db.get<{ total: number }>(sql`SELECT COUNT(*) AS total FROM novels n JOIN "user" u ON u.id = n.created_by ${where}`),
  ]);

  const total = totalRow?.total ?? 0;
  return {
    items,
    page,
    pageSize: NOVELS_PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / NOVELS_PAGE_SIZE)),
  };
}

/* ---------------- 트리 ---------------- */

export type TreeNodeRow = TreeNode & {
  title: string | null;
  authorId: string;
  authorNickname: string | null;
  isAiAssisted: boolean;
  isEnding: boolean;
};

/** 소설의 모든 장 메타데이터 (본문 제외) + 장별 좋아요 수 */
export async function loadTree(db: Db, novelId: string): Promise<TreeNodeRow[]> {
  const rows = await db.all<Omit<TreeNodeRow, "isAiAssisted" | "isEnding"> & { isAiAssisted: number; isEnding: number }>(sql`
    SELECT c.id, c.parent_id AS parentId, c.depth, c.title, c.author_id AS authorId,
           u.nickname AS authorNickname, c.is_ai_assisted AS isAiAssisted,
           c.ended_at IS NOT NULL AS isEnding,
           c.created_at AS createdAt,
           (SELECT COUNT(*) FROM likes l WHERE l.chapter_id = c.id) AS likeCount
    FROM chapters c
    JOIN "user" u ON u.id = c.author_id
    WHERE c.novel_id = ${novelId}
    ORDER BY c.depth, c.created_at`);
  return rows.map((r) => ({ ...r, isAiAssisted: toBool(r.isAiAssisted), isEnding: toBool(r.isEnding) }));
}

const nodeSummary = (n: TreeNodeRow) => ({
  id: n.id,
  title: n.title,
  depth: n.depth,
  authorNickname: n.authorNickname,
  isAiAssisted: n.isAiAssisted,
  isEnding: n.isEnding,
});

/* ---------------- 가지 경로 (WITH RECURSIVE) ---------------- */

export type PathEntry = {
  id: string;
  parentId: string | null;
  title: string | null;
  depth: number;
  authorId: string;
  authorNickname: string | null;
  isAiAssisted: boolean;
  isEnding: boolean;
  content?: string;
};

/**
 * 루트 → chapterId 경로. parent_id를 거슬러 올라간 뒤 depth 순으로 정렬.
 * includeContent: AI 컨텍스트(6단계)처럼 본문이 필요할 때만.
 */
export async function getChapterPath(
  db: Db,
  chapterId: string,
  { includeContent = false } = {},
): Promise<PathEntry[]> {
  const contentCol = includeContent ? sql`, c.content AS content` : sql``;
  const rows = await db.all<Omit<PathEntry, "isAiAssisted" | "isEnding"> & { isAiAssisted: number; isEnding: number }>(sql`
    WITH RECURSIVE path(id, parent_id) AS (
      SELECT id, parent_id FROM chapters WHERE id = ${chapterId}
      UNION ALL
      SELECT c.id, c.parent_id FROM chapters c JOIN path p ON c.id = p.parent_id
    )
    SELECT c.id, c.parent_id AS parentId, c.title, c.depth, c.author_id AS authorId,
           u.nickname AS authorNickname, c.is_ai_assisted AS isAiAssisted,
           c.ended_at IS NOT NULL AS isEnding ${contentCol}
    FROM path
    JOIN chapters c ON c.id = path.id
    JOIN "user" u ON u.id = c.author_id
    ORDER BY c.depth`);
  return rows.map((r) => ({ ...r, isAiAssisted: toBool(r.isAiAssisted), isEnding: toBool(r.isEnding) }));
}

/* ---------------- 소설 상세 ---------------- */

export async function getNovelDetail(db: Db, novelId: string): Promise<NovelDetail> {
  const novel = await db.get<{
    id: string;
    title: string;
    synopsis: string | null;
    genre: Genre;
    createdAt: number;
    createdBy: string;
    authorNickname: string | null;
  }>(sql`
    SELECT n.id, n.title, n.synopsis, n.genre, n.created_at AS createdAt,
           n.created_by AS createdBy, u.nickname AS authorNickname
    FROM novels n JOIN "user" u ON u.id = n.created_by
    WHERE n.id = ${novelId}`);
  if (!novel) throw new ServiceError(404, "NOVEL_NOT_FOUND", "소설을 찾을 수 없습니다.");

  const tree = await loadTree(db, novelId);
  const branch = defaultBranch(tree);
  const parentIds = new Set(tree.map((n) => n.parentId));

  return {
    novel,
    rootChapterId: tree.find((n) => n.parentId === null)?.id ?? null,
    defaultBranch: branch.map(nodeSummary),
    stats: {
      chapterCount: tree.length,
      branchCount: tree.filter((n) => !parentIds.has(n.id)).length, // leaf 수 = 이야기 수
      endingCount: tree.filter((n) => n.isEnding).length,
      likeCount: tree.reduce((s, n) => s + n.likeCount, 0),
      authorCount: new Set(tree.map((n) => n.authorId)).size,
    },
  };
}

export async function getNovelTree(db: Db, novelId: string): Promise<NovelTree> {
  const exists = await db.get(sql`SELECT 1 FROM novels WHERE id = ${novelId}`);
  if (!exists) throw new ServiceError(404, "NOVEL_NOT_FOUND", "소설을 찾을 수 없습니다.");
  const nodes = await loadTree(db, novelId);
  return {
    nodes: nodes.map((n) => ({ ...nodeSummary(n), parentId: n.parentId, likeCount: n.likeCount, createdAt: n.createdAt })),
    defaultBranchIds: defaultBranch(nodes).map((n) => n.id),
  };
}

/* ---------------- 읽기 뷰 (한 장) ---------------- */

export async function getChapterView(
  db: Db,
  chapterId: string,
  viewerId: string | null,
): Promise<ChapterView> {
  const chapter = await db.get<{
    id: string;
    novelId: string;
    parentId: string | null;
    title: string | null;
    content: string;
    isAiAssisted: number;
    isEnding: number;
    depth: number;
    createdAt: number;
    updatedAt: number;
    authorId: string;
    authorNickname: string | null;
    authorImage: string | null;
  }>(sql`
    SELECT c.id, c.novel_id AS novelId, c.parent_id AS parentId, c.title, c.content,
           c.is_ai_assisted AS isAiAssisted, c.ended_at IS NOT NULL AS isEnding,
           c.depth, c.created_at AS createdAt,
           c.updated_at AS updatedAt, c.author_id AS authorId,
           u.nickname AS authorNickname, u.image AS authorImage
    FROM chapters c JOIN "user" u ON u.id = c.author_id
    WHERE c.id = ${chapterId}`);
  if (!chapter) throw new ServiceError(404, "CHAPTER_NOT_FOUND", "장을 찾을 수 없습니다.");

  const [novel, path, tree, children, liked] = await Promise.all([
    db.get<{ id: string; title: string; genre: Genre; synopsis: string | null; createdBy: string }>(
      sql`SELECT id, title, genre, synopsis, created_by AS createdBy FROM novels WHERE id = ${chapter.novelId}`,
    ),
    getChapterPath(db, chapterId),
    loadTree(db, chapter.novelId),
    db.all<{ id: string; preview: string }>(
      sql`SELECT id, substr(content, 1, 120) AS preview FROM chapters WHERE parent_id = ${chapterId}`,
    ),
    viewerId
      ? db.get(sql`SELECT 1 FROM likes WHERE user_id = ${viewerId} AND chapter_id = ${chapterId}`)
      : Promise.resolve(undefined),
  ]);

  const previews = new Map(children.map((c) => [c.id, c.preview]));
  const childNodes = tree.filter((n) => n.parentId === chapterId);
  const next = defaultNextChild(tree, chapterId);
  const likeCount = tree.find((n) => n.id === chapterId)?.likeCount ?? 0;
  const isAuthor = viewerId === chapter.authorId;
  const locked = childNodes.length > 0;

  const isEnding = toBool(chapter.isEnding);
  const isNovelOwner = viewerId !== null && viewerId === novel?.createdBy;

  const { authorId, authorNickname, authorImage, isAiAssisted, isEnding: _e, ...rest } = chapter;
  return {
    novel: novel!,
    chapter: {
      ...rest,
      isAiAssisted: toBool(isAiAssisted),
      isEnding,
      author: { id: authorId, nickname: authorNickname, image: authorImage },
      likeCount,
      likedByMe: Boolean(liked),
      childCount: childNodes.length,
    },
    /** 루트 → 현재 장 (현재 장 포함) */
    path: path.map(({ authorId: _a, parentId: _p, ...p }) => p),
    /** 이 장에서 이어지는 장들. nextChapterId가 기본 가지, 나머지가 "갈라진 다른 이야기" */
    children: childNodes
      .map((n) => ({ ...nodeSummary(n), likeCount: n.likeCount, createdAt: n.createdAt, preview: previews.get(n.id) ?? "" }))
      .sort((a, b) => (a.id === next?.id ? -1 : b.id === next?.id ? 1 : b.likeCount - a.likeCount || a.createdAt - b.createdAt)),
    nextChapterId: next?.id ?? null,
    permissions: {
      canEdit: isAuthor && !locked,
      canDelete: isAuthor && !locked,
      canSetEnding: isNovelOwner && (isEnding || !locked),
      /** null이면 이어쓰기 가능 */
      continueBlockedReason: isEnding ? ("ENDED" as const) : viewerId ? null : ("LOGIN_REQUIRED" as const),
    },
  };
}

/* ---------------- 프롬프트용 이야기 맥락 ---------------- */

export async function getStoryContext(db: Db, chapterId: string): Promise<StoryContextDTO> {
  const path = await getChapterPath(db, chapterId, { includeContent: true });
  if (path.length === 0) throw new ServiceError(404, "CHAPTER_NOT_FOUND", "장을 찾을 수 없습니다.");
  const novel = await db.get<StoryContextDTO["novel"]>(sql`
    SELECT n.title, n.genre, n.synopsis FROM novels n
    JOIN chapters c ON c.novel_id = n.id WHERE c.id = ${chapterId}`);
  return {
    novel: novel!,
    chapters: path.map((p) => ({
      id: p.id,
      depth: p.depth,
      title: p.title,
      authorNickname: p.authorNickname,
      content: p.content ?? "",
    })),
  };
}
