import type { CSSProperties } from "react";
import { Link, useSearchParams } from "react-router";
import { GENRES, GENRE_LABELS, type Genre } from "@shared/constants";
import { NOVEL_SORTS, type NovelSort } from "@shared/validation";
import type { NovelListItem } from "@shared/api-types";
import { useNovels } from "../lib/queries";
import { nickname, timeAgo } from "../lib/format";
import { COVER_COLORS } from "../lib/covers";
import { ErrorView, Loading } from "../components/Status";
import { useDocumentTitle } from "../lib/title";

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
  useDocumentTitle(null);

  /** 필터를 바꾸면 1페이지로 */
  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    if (!("page" in patch)) next.delete("page");
    setParams(next);
  };

  return (
    <section className="space-y-6 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-paper-50">서재</h1>
          <p className="mt-1 text-sm text-paper-400">한 사람이 시작하고, 여럿이 한 장씩 이어 쓰는 이야기들</p>
        </div>
        <Link to="/novels/new" className="btn btn-primary">
          ✒ 새 소설 시작하기
        </Link>
      </div>

      <div className="space-y-3">
        <div role="tablist" aria-label="정렬" className="flex gap-5 border-b border-gold-400/15 text-sm">
          {NOVEL_SORTS.map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={sort === s}
              onClick={() => update({ sort: s === "latest" ? undefined : s })}
              className={`-mb-px border-b-2 pb-2 transition-colors ${
                sort === s
                  ? "border-gold-400 font-semibold text-gold-200"
                  : "border-transparent text-paper-400 hover:text-paper-200"
              }`}
            >
              {SORT_LABELS[s]}
            </button>
          ))}
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 text-sm [scrollbar-width:none]">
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
        <div className="space-y-4 py-20 text-center">
          <p className="font-serif text-lg text-paper-300">
            {genre ? `아직 꽂힌 ${GENRE_LABELS[genre]} 소설이 없어요.` : "서재가 비어 있어요."}
          </p>
          <Link to="/novels/new" className="btn btn-ghost">
            첫 장을 써 보세요
          </Link>
        </div>
      ) : (
        <>
          <ul
            className={`grid grid-cols-2 gap-x-5 gap-y-9 transition-opacity sm:grid-cols-3 lg:grid-cols-4 ${
              isFetching ? "opacity-60" : ""
            }`}
          >
            {data.items.map((n) => (
              <li key={n.id}>
                <BookCard novel={n} />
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
      className={`shrink-0 rounded-full border px-3.5 py-1.5 transition-colors ${
        active
          ? "border-gold-400 bg-gold-400 font-semibold text-night-950"
          : "border-gold-400/25 text-paper-300 hover:border-gold-400/60 hover:text-gold-200"
      }`}
    >
      {children}
    </button>
  );
}

/** 하드커버 책 모양 카드 */
function BookCard({ novel }: { novel: NovelListItem }) {
  return (
    <Link to={`/novels/${novel.id}`} className="group block outline-none">
      <div
        className="book-cover aspect-[3/4]"
        style={{ "--cover": COVER_COLORS[novel.genre] } as CSSProperties}
      >
        <div className="book-frame" />
        <div className="absolute inset-0 flex flex-col py-5 pr-5 pl-8 text-center">
          <span className="text-[10px] tracking-[0.3em] text-gold-300/70">{GENRE_LABELS[novel.genre]}</span>
          <div className="flex flex-1 flex-col items-center justify-center gap-2">
            <strong className="foil line-clamp-4 font-serif text-[15px] leading-snug sm:text-base">
              {novel.title}
            </strong>
            <span aria-hidden className="text-xs text-gold-400/60">
              ❦
            </span>
          </div>
          <span className="truncate font-serif text-[11px] text-gold-200/70">{nickname(novel.authorNickname)}</span>
        </div>
      </div>
      <div className="mt-3 space-y-0.5 px-0.5">
        {novel.synopsis && <p className="line-clamp-1 text-[13px] text-paper-300">{novel.synopsis}</p>}
        <p className="text-xs text-paper-400/80">
          {novel.chapterCount}장 · ♥ {novel.likeCount} · {timeAgo(novel.lastChapterAt)}
        </p>
      </div>
    </Link>
  );
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);
  const btn = "min-w-9 min-h-9 rounded px-2 transition-colors";
  return (
    <nav className="flex items-center justify-center gap-1 pt-4 font-serif text-sm" aria-label="페이지">
      <button
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className={`${btn} text-paper-300 hover:text-gold-200 disabled:opacity-30`}
        aria-label="이전 페이지"
      >
        ‹
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          aria-current={p === page ? "page" : undefined}
          className={`${btn} ${p === page ? "bg-gold-400/15 text-gold-200 ring-1 ring-gold-400/50" : "text-paper-400 hover:text-gold-200"}`}
        >
          {p}
        </button>
      ))}
      <button
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        className={`${btn} text-paper-300 hover:text-gold-200 disabled:opacity-30`}
        aria-label="다음 페이지"
      >
        ›
      </button>
    </nav>
  );
}
