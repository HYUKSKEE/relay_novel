import { z } from "zod";
import { CHAPTER_MAX_LENGTH, CHAPTER_MIN_LENGTH, GENRES } from "./constants";
import { countChars } from "./text";

/** 닉네임: 2~12자, 한글/영문/숫자/밑줄 */
export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 12;
export const nicknameSchema = z
  .string()
  .trim()
  .min(NICKNAME_MIN, `닉네임은 ${NICKNAME_MIN}자 이상이어야 합니다.`)
  .max(NICKNAME_MAX, `닉네임은 ${NICKNAME_MAX}자 이하여야 합니다.`)
  .regex(/^[가-힣a-zA-Z0-9_]+$/, "닉네임은 한글, 영문, 숫자, 밑줄(_)만 쓸 수 있습니다.");

export const setNicknameBody = z.object({ nickname: nicknameSchema });

/* ---------------- 소설 / 장 ---------------- */

export const NOVEL_TITLE_MAX = 50;
export const SYNOPSIS_MAX = 100;
export const CHAPTER_TITLE_MAX = 50;

export const contentSchema = z
  .string()
  .refine(
    (s) => {
      const n = countChars(s);
      return n >= CHAPTER_MIN_LENGTH && n <= CHAPTER_MAX_LENGTH;
    },
    {
      message: `본문은 공백 포함 ${CHAPTER_MIN_LENGTH.toLocaleString()}~${CHAPTER_MAX_LENGTH.toLocaleString()}자여야 합니다.`,
    },
  );

/** 빈 문자열은 "제목 없음"(null)으로 */
const optionalTitle = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `제목은 ${max}자 이하여야 합니다.`)
    .nullish()
    .transform((v) => (v ? v : null));

export const chapterFields = {
  title: optionalTitle(CHAPTER_TITLE_MAX),
  content: contentSchema,
  isAiAssisted: z.boolean().default(false),
};

// z.object는 정의되지 않은 키(authorId, depth, novelId 등)를 버린다 → 클라이언트 값 무시
export const createNovelBody = z.object({
  title: z
    .string()
    .trim()
    .min(1, "제목을 입력해 주세요.")
    .max(NOVEL_TITLE_MAX, `제목은 ${NOVEL_TITLE_MAX}자 이하여야 합니다.`),
  genre: z.enum(GENRES, { message: "장르를 선택해 주세요." }),
  synopsis: optionalTitle(SYNOPSIS_MAX),
  firstChapter: z.object(chapterFields),
});
export type CreateNovelInput = z.infer<typeof createNovelBody>;

export const createChapterBody = z.object({
  parentId: z.string().min(1, "부모 장이 필요합니다."),
  ...chapterFields,
});
export type CreateChapterInput = z.infer<typeof createChapterBody>;

export const updateChapterBody = z
  .object({
    // undefined = 그대로 두기, null 또는 "" = 제목 지우기
    title: z
      .string()
      .trim()
      .max(CHAPTER_TITLE_MAX, `제목은 ${CHAPTER_TITLE_MAX}자 이하여야 합니다.`)
      .nullable()
      .transform((v) => (v === "" ? null : v))
      .optional(),
    content: contentSchema.optional(),
    isAiAssisted: z.boolean().optional(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined || v.isAiAssisted !== undefined, {
    message: "수정할 내용이 없습니다.",
  });
export type UpdateChapterInput = z.infer<typeof updateChapterBody>;

export const NOVEL_SORTS = ["latest", "popular", "chapters"] as const;
export type NovelSort = (typeof NOVEL_SORTS)[number];
export const NOVELS_PAGE_SIZE = 12;
export const NOVEL_SEARCH_MAX = 50;

export const listNovelsQuery = z.object({
  sort: z.enum(NOVEL_SORTS).catch("latest"),
  genre: z.enum(GENRES).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
  /** 제목·소개·작가 닉네임 검색어. 비어 있으면 무시 */
  q: z
    .string()
    .trim()
    .max(NOVEL_SEARCH_MAX)
    .optional()
    .catch(undefined)
    .transform((v) => v || undefined),
});

export const pageQuery = z.object({ page: z.coerce.number().int().min(1).max(1000).catch(1) });
export const markReadBody = z.object({ ids: z.array(z.string().min(1)).max(100).optional() });
