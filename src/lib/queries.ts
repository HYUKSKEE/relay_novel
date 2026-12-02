import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type {
  ChapterView,
  CreateChapterResult,
  CreateNovelResult,
  DeleteChapterResult,
  NovelDetail,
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

export function useNovels(params: { sort: NovelSort; genre?: Genre; page: number }) {
  const qs = new URLSearchParams({ sort: params.sort, page: String(params.page) });
  if (params.genre) qs.set("genre", params.genre);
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
