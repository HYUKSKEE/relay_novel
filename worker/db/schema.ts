import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  index,
  primaryKey,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import { GENRES, NOTIFICATION_TYPES } from "../../shared/constants";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

// SQL 기본값은 초 단위라, 앱에서 넣을 땐 ms 단위 시각을 직접 넣는다 (최신순·먼저 쓴 순 정렬 정확도)
const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)
    .$defaultFn(() => new Date());

const updatedAt = () =>
  integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)
    .$onUpdate(() => new Date());

/* ------------------------------------------------------------------ */
/* Better Auth 테이블 (2단계에서 Better Auth drizzle 어댑터가 사용)       */
/* 필드 키(camelCase)는 Better Auth가 기대하는 이름, 컬럼은 snake_case     */
/* ------------------------------------------------------------------ */

export const user = sqliteTable("user", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  /** 서비스에서 표시되는 이름. 가입 직후엔 null → 닉네임 설정 화면으로 유도 */
  nickname: text("nickname").unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = sqliteTable(
  "session",
  {
    id: id(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: id(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: id(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** Better Auth 요청 제한 카운터 (로그인 무차별 대입 방지). key = IP + 경로 */
export const rateLimit = sqliteTable("rate_limit", {
  id: id(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  /** ms 타임스탬프 (Better Auth가 숫자로 다룸) */
  lastRequest: integer("last_request").notNull(),
});

/* ------------------------------------------------------------------ */
/* 서비스 테이블                                                        */
/* ------------------------------------------------------------------ */

export const novels = sqliteTable(
  "novels",
  {
    id: id(),
    title: text("title").notNull(),
    synopsis: text("synopsis"),
    genre: text("genre", { enum: GENRES }).notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: createdAt(),
  },
  (t) => [
    index("novels_created_at_idx").on(t.createdAt),
    index("novels_genre_idx").on(t.genre),
    index("novels_created_by_idx").on(t.createdBy),
  ],
);

/**
 * 장들의 트리. parent_id가 null이면 첫 장(루트).
 * 이어쓰기/가지치기는 구조상 동일하게 "부모 아래 자식 추가".
 */
export const chapters = sqliteTable(
  "chapters",
  {
    id: id(),
    novelId: text("novel_id")
      .notNull()
      .references(() => novels.id, { onDelete: "cascade" }),
    parentId: text("parent_id").references((): AnySQLiteColumn => chapters.id),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id),
    title: text("title"),
    content: text("content").notNull(),
    isAiAssisted: integer("is_ai_assisted", { mode: "boolean" })
      .notNull()
      .default(false),
    /** 루트 = 0, 서버에서 부모.depth + 1로 계산 */
    depth: integer("depth").notNull().default(0),
    /** 소설을 시작한 작가가 이 장을 갈래의 결말로 정한 시각. null이면 아직 이어 쓸 수 있다 */
    endedAt: integer("ended_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("chapters_novel_id_idx").on(t.novelId),
    index("chapters_parent_id_idx").on(t.parentId),
    index("chapters_author_id_idx").on(t.authorId),
  ],
);

export const likes = sqliteTable(
  "likes",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    chapterId: text("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.chapterId] }),
    // 장별 좋아요 집계용 (PK는 user_id가 앞이라 chapter_id 단독 조회에 못 씀)
    index("likes_chapter_id_idx").on(t.chapterId),
  ],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: id(),
    /** 알림 받는 사람 */
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** 새로 이어진 장 */
    chapterId: text("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    type: text("type", { enum: NOTIFICATION_TYPES }).notNull(),
    isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_id_idx").on(t.userId, t.isRead, t.createdAt)],
);

export type User = typeof user.$inferSelect;
export type Novel = typeof novels.$inferSelect;
export type Chapter = typeof chapters.$inferSelect;
export type NewChapter = typeof chapters.$inferInsert;
export type Like = typeof likes.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
