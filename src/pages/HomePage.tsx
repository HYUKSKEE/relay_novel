import { Link, useSearchParams } from "react-router";
import { GENRES, GENRE_LABELS, type Genre } from "@shared/constants";
import { NOVEL_SORTS, type NovelSort } from "@shared/validation";
import type { NovelListItem } from "@shared/api-types";
import { useNovels } from "../lib/queries";
import { nickname, timeAgo } from "../lib/format";
import { ErrorView, Loading } from "../components/Status";

const SORT_LABELS: Record<NovelSort, string> = { latest: "최신순", popular: "인기순", chapters: "장 많은 순" };

export default function HomePage() {
  const [params, setParams] = useSearchParams();
  const sort = (NOVEL_SORTS as readonly string[]).includes(params.get("sort") ?? "")
    ? (params.get("sort") as NovelSort)
    : "latest";
  const genre = (GENRES as readonly string[]).includes(params.get("genre") ?? "")
    ? (params.get("genre") as Genre)
    : undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const { data, isPending, error, isFetching } = useNovels({ sort, genre, page });

  /** 필터를 바꾸면 1페이지로 */
  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    if (!("page" in patch)) next.delete("page");
    setParams(next);
  };

  return (
    <section className="space-y-5 py-4">
      <div className="flex items-end justify-between">
        <h1 className="text-2xl font-bold">서재</h1>
        <Link to="/novels/new" className="rounded bg-black px-3 py-2 text-sm text-white">
          새 소설 시작하기
        </Link>
      </div>

      <div className="space-y-3">
        <div role="tablist" className="flex gap-1 text-sm">
          {NOVEL_SORTS.map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={sort === s}
              onClick={() => update({ sort: s === "latest" ? undefined : s })}
              className={`rounded px-3 py-1.5 ${sort === s ? "bg-neutral-900 text-white" : "border"}`}
            >
              {SORT_LABELS[s]}
            </button>
          ))}
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 text-sm">
          <GenreChip active={!genre} onClick={() => update({ genre: undefined })}>
            전체
          </GenreChip>
          {GENRES.map((g) => (
            <GenreChip key={g} active={genre === g} onClick={() => update({ genre: g })}>
              {GENRE_LABELS[g]}
            </GenreChip>
          ))}
        </div>
      </div>

      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorView error={error} />
      ) : data.items.length === 0 ? (
        <p className="py-16 text-center text-neutral-500">
          {genre ? `아직 ${GENRE_LABELS[genre]} 소설이 없어요.` : "아직 소설이 없어요."} 첫 장을 써 보세요.
        </p>
      ) : (
        <>
          <ul className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${isFetching ? "opacity-60" : ""}`}>
            {data.items.map((n) => (
              <li key={n.id}>
                <NovelCard novel={n} />
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={(p) => update({ page: String(p) })} />
        </>
      )}
    </section>
  );
}

function GenreChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 rounded-full px-3 py-1 ${active ? "bg-neutral-900 text-white" : "border"}`}
    >
      {children}
    </button>
  );
}

function NovelCard({ novel }: { novel: NovelListItem }) {
  return (
    <Link to={`/novels/${novel.id}`} className="flex h-full flex-col rounded border p-3 hover:bg-neutral-50">
      <span className="text-xs text-neutral-500">{GENRE_LABELS[novel.genre]}</span>
      <strong className="mt-1 line-clamp-2">{novel.title}</strong>
      {novel.synopsis && <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{novel.synopsis}</p>}
      <span className="mt-auto pt-3 text-xs text-neutral-500">
        {nickname(novel.authorNickname)} · {novel.chapterCount}장 · ♥ {novel.likeCount}
        <br />
        {timeAgo(novel.lastChapterAt)} 이어짐
      </span>
    </Link>
  );
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);
  return (
    <nav className="flex justify-center gap-1 text-sm" aria-label="페이지">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)} className="px-2 py-1 disabled:opacity-30">
        이전
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          aria-current={p === page ? "page" : undefined}
          className={`min-w-8 rounded px-2 py-1 ${p === page ? "bg-neutral-900 text-white" : ""}`}
        >
          {p}
        </button>
      ))}
      <button disabled={page >= totalPages} onClick={() => onChange(page + 1)} className="px-2 py-1 disabled:opacity-30">
        다음
      </button>
    </nav>
  );
}
