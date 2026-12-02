import { useState } from "react";
import { useNavigate } from "react-router";
import { GENRES, GENRE_LABELS, type Genre } from "@shared/constants";
import { NOVEL_TITLE_MAX, SYNOPSIS_MAX } from "@shared/validation";
import { useCreateNovel } from "../lib/queries";
import { ApiError } from "../lib/api";
import ChapterEditor from "../components/ChapterEditor";
import { turn } from "../components/Layout";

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
    <div className="mx-auto max-w-[42rem] space-y-6 pt-6">
      <header className="space-y-1">
        <h1 className="font-serif text-2xl font-bold text-paper-50">새 소설 시작하기</h1>
        <p className="text-sm text-paper-400">제목과 첫 장을 쓰면 서재에 꽂히고, 다른 작가들이 이어 쓰기 시작해요.</p>
      </header>
      <ChapterEditor
        draftKey="new-novel"
        heading="제 1 장"
        submitLabel="서재에 꽂기"
        extraValid={metaValid}
        ai={{
          parentId: null,
          novel: metaValid
            ? { title: meta.title.trim(), genre: meta.genre as Genre, synopsis: meta.synopsis.trim() || null }
            : null,
        }}
        busy={create.isPending}
        error={create.error instanceof ApiError ? create.error.message : create.error ? "등록하지 못했어요." : null}
        header={
          <fieldset className="space-y-3 border-b border-leather-500/20 pb-8">
            <legend className="sr-only">소설 정보</legend>
            <input
              value={meta.title}
              onChange={(e) => setMeta({ title: e.target.value })}
              maxLength={NOVEL_TITLE_MAX}
              required
              aria-label="소설 제목"
              placeholder="소설 제목"
              className="field text-center font-serif text-2xl font-bold"
            />
            <select
              value={meta.genre}
              onChange={(e) => setMeta({ genre: e.target.value as Genre })}
              required
              aria-label="장르"
              className={`field ${meta.genre ? "" : "text-ink-faint"}`}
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
              aria-label="한 줄 소개"
              placeholder="한 줄 소개 (선택)"
              className="field"
            />
          </fieldset>
        }
        onSubmit={async ({ title, content, isAiAssisted }) => {
          try {
            const r = await create.mutateAsync({
              title: meta.title.trim(),
              genre: meta.genre as Genre,
              synopsis: meta.synopsis.trim() || null,
              firstChapter: { title, content, isAiAssisted },
            });
            localStorage.removeItem(META_KEY);
            navigate(`/chapters/${r.chapterId}`, { state: turn("next") });
            return true;
          } catch {
            return false;
          }
        }}
      />
    </div>
  );
}
