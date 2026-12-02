import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type {
  ChapterView,
  CreateChapterResult,
  CreateNovelResult,
  DeleteChapterResult,
  EndingResult,
  LikeResult,
  MyChapterItem,
  NotificationItem,
  NovelDetail,
  Paged,
  NovelList,
  NovelTree,
} from "@shared/api-types";
import type { Genre } from "@shared/constants";
import type { NovelSort } from "@shared/validation";

export const keys = {
  novels: (p: object) => ["novels", p] as const,
  novel: (id: string) => ["novel", id] as const,
  tree: (id: string) => ["tree", id] as const,
  chapter: (id: string) => ["chapter", id] as const,
};

export function useNovels(params: { sort: NovelSort; genre?: Genre; page: number; q?: string }) {
  const qs = new URLSearchParams({ sort: params.sort, page: String(params.page) });
  if (params.genre) qs.set("genre", params.genre);
  if (params.q) qs.set("q", params.q);
  return useQuery({
    queryKey: keys.novels(params),
    queryFn: () => api<NovelList>(`/novels?${qs}`),
    placeholderData: keepPreviousData,
  });
}

export function useNovel(id: string) {
  return useQuery({ queryKey: keys.novel(id), queryFn: () => api<NovelDetail>(`/novels/${id}`) });
}

export function useNovelTree(id: string) {
  return useQuery({ queryKey: keys.tree(id), queryFn: () => api<NovelTree>(`/novels/${id}/tree`) });
}

export function useChapter(id: string | undefined) {
  return useQuery({
    queryKey: keys.chapter(id ?? ""),
    queryFn: () => api<ChapterView>(`/chapters/${id}`),
    enabled: Boolean(id),
  });
}

type ChapterBody = { title: string | null; content: string; isAiAssisted: boolean };

/** 장을 추가/수정/삭제하면 관련 화면 데이터를 모두 새로 받는다 */
function useInvalidateNovel() {
  const qc = useQueryClient();
  return (novelId: string, chapterIds: (string | null | undefined)[] = []) =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["novels"] }),
      qc.invalidateQueries({ queryKey: keys.novel(novelId) }),
      qc.invalidateQueries({ queryKey: keys.tree(novelId) }),
      ...chapterIds.filter(Boolean).map((id) => qc.invalidateQueries({ queryKey: keys.chapter(id!) })),
    ]);
}

export function useCreateNovel() {
  const invalidate = useInvalidateNovel();
  return useMutation({
    mutationFn: (body: { title: string; genre: Genre; synopsis: string | null; firstChapter: ChapterBody }) =>
      api<CreateNovelResult>("/novels", { method: "POST", json: body }),
    onSuccess: (r) => invalidate(r.novelId),
  });
}

export function useCreateChapter(novelId: string) {
  const invalidate = useInvalidateNovel();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ChapterBody & { parentId: string }) =>
      api<CreateChapterResult>(`/novels/${novelId}/chapters`, { method: "POST", json: body }),
    // 경로상의 모든 장의 "다음 장"이 바뀔 수 있으므로 장 캐시는 통째로 비운다
    onSuccess: async () => {
      await Promise.all([invalidate(novelId), qc.invalidateQueries({ queryKey: ["chapter"] })]);
    },
  });
}

export function useUpdateChapter(novelId: string, chapterId: string) {
  const invalidate = useInvalidateNovel();
  return useMutation({
    mutationFn: (body: Partial<ChapterBody>) =>
      api(`/chapters/${chapterId}`, { method: "PATCH", json: body }),
    onSuccess: () => invalidate(novelId, [chapterId]),
  });
}

export function useDeleteChapter(novelId: string, chapterId: string) {
  const invalidate = useInvalidateNovel();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<DeleteChapterResult>(`/chapters/${chapterId}`, { method: "DELETE" }),
    onSuccess: async (r) => {
      qc.removeQueries({ queryKey: keys.chapter(chapterId) });
      await invalidate(novelId, [r.parentId]);
    },
  });
}

/** 갈래 마무리: 결말로 정하기 / 되돌리기 (소설을 시작한 작가만) */
export function useSetEnding(novelId: string, chapterId: string) {
  const invalidate = useInvalidateNovel();
  return useMutation({
    mutationFn: (ended: boolean) =>
      api<EndingResult>(`/chapters/${chapterId}/ending`, { method: ended ? "PUT" : "DELETE" }),
    onSuccess: () => invalidate(novelId, [chapterId]),
  });
}

/* ---------------- 좋아요 ---------------- */

/** 낙관적 업데이트: 누르는 즉시 화면에 반영하고, 실패하면 되돌린다 */
export function useLike(novelId: string, chapterId: string) {
  const qc = useQueryClient();
  const key = keys.chapter(chapterId);
  return useMutation({
    mutationFn: (liked: boolean) =>
      api<LikeResult>(`/chapters/${chapterId}/like`, { method: liked ? "PUT" : "DELETE" }),
    onMutate: async (liked) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<ChapterView>(key);
      if (prev) {
        qc.setQueryData<ChapterView>(key, {
          ...prev,
          chapter: {
            ...prev.chapter,
            likedByMe: liked,
            likeCount: prev.chapter.likeCount + (liked === prev.chapter.likedByMe ? 0 : liked ? 1 : -1),
          },
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
    },
    onSuccess: (r) => {
      qc.setQueryData<ChapterView>(key, (old) =>
        old ? { ...old, chapter: { ...old.chapter, likeCount: r.likeCount, likedByMe: r.likedByMe } } : old,
      );
      // 좋아요는 기본 가지·목록 정렬을 바꿀 수 있다
      void qc.invalidateQueries({ queryKey: keys.novel(novelId) });
      void qc.invalidateQueries({ queryKey: keys.tree(novelId) });
      void qc.invalidateQueries({ queryKey: ["novels"] });
    },
  });
}

/* ---------------- 마이페이지 / 알림 ---------------- */

export function useUnreadCount(enabled: boolean) {
  return useQuery({
    queryKey: ["unread"],
    queryFn: () => api<{ unread: number }>("/me/notifications/unread-count"),
    enabled,
    refetchInterval: 60_000,
    staleTime: 15_000,
  });
}

export function useNotifications(page: number) {
  return useQuery({
    queryKey: ["notifications", page],
    queryFn: () => api<Paged<NotificationItem>>(`/me/notifications?page=${page}`),
    placeholderData: keepPreviousData,
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) =>
      api<{ unread: number }>("/me/notifications/read", { method: "POST", json: ids ? { ids } : {} }),
    onSuccess: (r) => {
      qc.setQueryData(["unread"], r);
      void qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useMyNovels(page: number) {
  return useQuery({
    queryKey: ["my-novels", page],
    queryFn: () => api<NovelList>(`/me/novels?page=${page}`),
    placeholderData: keepPreviousData,
  });
}

export function useMyChapters(page: number) {
  return useQuery({
    queryKey: ["my-chapters", page],
    queryFn: () => api<Paged<MyChapterItem>>(`/me/chapters?page=${page}`),
    placeholderData: keepPreviousData,
  });
}
