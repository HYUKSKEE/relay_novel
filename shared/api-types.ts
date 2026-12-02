/**
 * API 응답 타입. 서버 조회 함수의 반환 타입으로도 쓰여서
 * 서버와 클라이언트가 어긋나면 타입 검사에서 걸린다. 날짜는 ms 타임스탬프.
 */
import type { Genre } from "./constants";

export type NovelListItem = {
  id: string;
  title: string;
  synopsis: string | null;
  genre: Genre;
  createdAt: number;
  authorNickname: string | null;
  chapterCount: number;
  likeCount: number;
  lastChapterAt: number;
};

export type NovelList = {
  items: NovelListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type ChapterSummary = {
  id: string;
  title: string | null;
  depth: number;
  authorNickname: string | null;
  isAiAssisted: boolean;
};

export type NovelDetail = {
  novel: {
    id: string;
    title: string;
    synopsis: string | null;
    genre: Genre;
    createdAt: number;
    createdBy: string;
    authorNickname: string | null;
  };
  rootChapterId: string | null;
  defaultBranch: ChapterSummary[];
  stats: { chapterCount: number; branchCount: number; likeCount: number; authorCount: number };
};

export type TreeNodeDTO = ChapterSummary & {
  parentId: string | null;
  likeCount: number;
  createdAt: number;
};

export type NovelTree = { nodes: TreeNodeDTO[]; defaultBranchIds: string[] };

export type ContinueBlockedReason = "LOGIN_REQUIRED" | "CONSECUTIVE_AUTHOR";

export type ChapterView = {
  novel: { id: string; title: string; genre: Genre; synopsis: string | null; createdBy: string };
  chapter: {
    id: string;
    novelId: string;
    parentId: string | null;
    title: string | null;
    content: string;
    isAiAssisted: boolean;
    depth: number;
    createdAt: number;
    updatedAt: number;
    author: { id: string; nickname: string | null; image: string | null };
    likeCount: number;
    likedByMe: boolean;
    childCount: number;
  };
  /** 루트 → 현재 장 (현재 장 포함) */
  path: ChapterSummary[];
  /** nextChapterId가 맨 앞, 나머지는 "갈라진 다른 이야기" */
  children: (ChapterSummary & { likeCount: number; createdAt: number; preview: string })[];
  nextChapterId: string | null;
  permissions: { canEdit: boolean; canDelete: boolean; continueBlockedReason: ContinueBlockedReason | null };
};

export type CreateNovelResult = { novelId: string; chapterId: string };
export type CreateChapterResult = { chapterId: string; depth: number };
export type DeleteChapterResult = { novelId: string; parentId: string | null; novelDeleted: boolean };

/** 프롬프트 만들기용: 루트 → 이 장까지 본문 포함 경로 */
export type StoryContextDTO = {
  novel: { title: string; genre: Genre; synopsis: string | null };
  chapters: { id: string; depth: number; title: string | null; authorNickname: string | null; content: string }[];
};
