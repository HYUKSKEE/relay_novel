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
  /** 소설을 시작한 작가가 이 장을 갈래의 결말로 정했다 */
  isEnding: boolean;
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
  stats: { chapterCount: number; branchCount: number; endingCount: number; likeCount: number; authorCount: number };
};

export type TreeNodeDTO = ChapterSummary & {
  parentId: string | null;
  likeCount: number;
  createdAt: number;
};

export type NovelTree = { nodes: TreeNodeDTO[]; defaultBranchIds: string[] };

/** ENDED: 결말로 정해진 장 */
export type ContinueBlockedReason = "LOGIN_REQUIRED" | "ENDED";

export type ChapterView = {
  novel: { id: string; title: string; genre: Genre; synopsis: string | null; createdBy: string };
  chapter: {
    id: string;
    novelId: string;
    parentId: string | null;
    title: string | null;
    content: string;
    isAiAssisted: boolean;
    isEnding: boolean;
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
  permissions: {
    canEdit: boolean;
    canDelete: boolean;
    /** 소설을 시작한 작가이고, 결말로 정하거나(뒤에 이어진 장 없음) 되돌릴 수 있을 때 */
    canSetEnding: boolean;
    continueBlockedReason: ContinueBlockedReason | null;
  };
};

export type CreateNovelResult = { novelId: string; chapterId: string };
export type CreateChapterResult = { chapterId: string; depth: number };
export type DeleteChapterResult = { novelId: string; parentId: string | null; novelDeleted: boolean };

/** 프롬프트 만들기용: 루트 → 이 장까지 본문 포함 경로 */
export type StoryContextDTO = {
  novel: { title: string; genre: Genre; synopsis: string | null };
  chapters: { id: string; depth: number; title: string | null; authorNickname: string | null; content: string }[];
};

export type EndingResult = { chapterId: string; isEnding: boolean };

export type LikeResult = { likeCount: number; likedByMe: boolean };

export type NotificationItem = {
  id: string;
  type: "continued" | "branched";
  isRead: boolean;
  createdAt: number;
  /** 새로 이어진 장 */
  chapterId: string;
  chapterDepth: number;
  chapterTitle: string | null;
  actorNickname: string | null;
  /** 내가 쓴 장 (새 장의 부모) */
  parentId: string;
  parentTitle: string | null;
  novelId: string;
  novelTitle: string;
};

export type Paged<T> = { items: T[]; page: number; pageSize: number; total: number; totalPages: number };

export type MyChapterItem = {
  id: string;
  depth: number;
  title: string | null;
  isAiAssisted: boolean;
  createdAt: number;
  novelId: string;
  novelTitle: string;
  likeCount: number;
  childCount: number;
};
