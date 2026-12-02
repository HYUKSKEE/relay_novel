import { useState } from "react";
import { useNavigate } from "react-router";
import { GENRES, GENRE_LABELS, type Genre } from "@shared/constants";
import { NOVEL_TITLE_MAX, SYNOPSIS_MAX } from "@shared/validation";
import { useCreateNovel } from "../lib/queries";
import { ApiError } from "../lib/api";
import ChapterEditor from "../components/ChapterEditor";

const META_KEY = "draft:new-novel-meta";

type Meta = { title: string; genre: Genre | ""; synopsis: string };

function loadMeta(): Meta {
  try {
    return { title: "", genre: "", synopsis: "", ...JSON.parse(localStorage.getItem(META_KEY) ?? "{}") };
  } catch {
    return { title: "", genre: "", synopsis: "" };
  }
}

export default function NewNovelPage() {
  const navigate = useNavigate();
  const create = useCreateNovel();
  const [meta, setMetaState] = useState<Meta>(loadMeta);
  const setMeta = (patch: Partial<Meta>) =>
    setMetaState((m) => {
      const next = { ...m, ...patch };
      localStorage.setItem(META_KEY, JSON.stringify(next));
      return next;
    });
  const metaValid = meta.title.trim().length > 0 && meta.genre !== "";

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-4">
      <h1 className="text-xl font-bold">새 소설 시작하기</h1>
      <ChapterEditor
        draftKey="new-novel"
        submitLabel="첫 장 등록하기"
        extraValid={metaValid}
        busy={create.isPending}
        error={create.error instanceof ApiError ? create.error.message : create.error ? "등록하지 못했어요." : null}
        header={
          <fieldset className="space-y-3 rounded border p-3">
            <legend className="px-1 text-sm font-semibold">소설 정보</legend>
            <input
              value={meta.title}
              onChange={(e) => setMeta({ title: e.target.value })}
              maxLength={NOVEL_TITLE_MAX}
              required
              placeholder="소설 제목"
              className="w-full rounded border px-3 py-2 text-lg"
            />
            <select
              value={meta.genre}
              onChange={(e) => setMeta({ genre: e.target.value as Genre })}
              required
              className="w-full rounded border px-3 py-2"
            >
              <option value="" disabled>
                장르 선택
              </option>
              {GENRES.map((g) => (
                <option key={g} value={g}>
                  {GENRE_LABELS[g]}
                </option>
              ))}
            </select>
            <input
              value={meta.synopsis}
              onChange={(e) => setMeta({ synopsis: e.target.value })}
              maxLength={SYNOPSIS_MAX}
              placeholder="한 줄 소개 (선택)"
              className="w-full rounded border px-3 py-2"
            />
            <p className="text-sm text-neutral-500">아래에 첫 장을 써 주세요. 다른 작가들이 이어 쓰게 됩니다.</p>
          </fieldset>
        }
        onSubmit={async ({ title, content }) => {
          try {
            const r = await create.mutateAsync({
              title: meta.title.trim(),
              genre: meta.genre as Genre,
              synopsis: meta.synopsis.trim() || null,
              firstChapter: { title, content, isAiAssisted: false },
            });
            localStorage.removeItem(META_KEY);
            navigate(`/chapters/${r.chapterId}`);
            return true;
          } catch {
            return false;
          }
        }}
      />
    </div>
  );
}
