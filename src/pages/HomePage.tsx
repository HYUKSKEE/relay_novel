import { useEffect, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router";
import { GENRES, GENRE_LABELS, type Genre } from "@shared/constants";
import { NOVEL_SEARCH_MAX, NOVEL_SORTS, type NovelSort } from "@shared/validation";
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
  const q = params.get("q")?.trim() || undefined;
  const { data, isPending, error, isFetching } = useNovels({ sort, genre, page, q });
  useDocumentTitle(null);

  /** 필터를 바꾸면 1페이지로 */
  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    if (!("page" in patch)) next.delete("page");
    // 검색어를 칠 때마다 방문 기록이 쌓이지 않게
    setParams(next, { replace: "q" in patch });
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
        <SearchBox value={q ?? ""} onChange={(v) => update({ q: v.trim() || undefined })} />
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
          {q ? (
            <>
              <p className="font-serif text-lg text-paper-300">
                ‘{q}’{genre ? ` (${GENRE_LABELS[genre]})` : ""}에 맞는 소설을 찾지 못했어요.
              </p>
              <p className="text-sm text-paper-400">제목, 소개, 시작한 작가의 닉네임에서 찾아요.</p>
              <button onClick={() => update({ q: undefined })} className="btn btn-ghost">
                검색 지우기
              </button>
            </>
          ) : (
            <>
              <p className="font-serif text-lg text-paper-300">
                {genre ? `아직 꽂힌 ${GENRE_LABELS[genre]} 소설이 없어요.` : "서재가 비어 있어요."}
              </p>
              <Link to="/novels/new" className="btn btn-ghost">
                첫 장을 써 보세요
              </Link>
            </>
          )}
        </div>
      ) : (
        <>
          {q && (
            <p className="text-sm text-paper-400" role="status">
              ‘<span className="text-gold-200">{q}</span>’ 검색 결과 {data.total.toLocaleString()}편
            </p>
          )}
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

/** 입력이 멈추면(0.3초) 검색. URL의 q와 맞춘다. */
function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  // 뒤로 가기 등으로 URL이 바뀌면 입력칸도 따라간다
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text.trim() === value) return;
    const t = setTimeout(() => onChange(text), 300);
    return () => clearTimeout(t);
  }, [text, value, onChange]);

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onChange(text);
      }}
      className="relative"
    >
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gold-400/70"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
      >
        <circle cx="8.5" cy="8.5" r="5.5" />
        <path d="m13 13 4 4" />
      </svg>
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={NOVEL_SEARCH_MAX}
        placeholder="제목, 소개, 작가 닉네임으로 찾기"
        aria-label="소설 검색"
        className="w-full rounded-full border border-gold-400/25 bg-night-900/70 py-2.5 pr-4 pl-10 text-sm text-paper-100 placeholder:text-paper-400/60 focus:border-gold-400 focus:outline-none"
      />
    </form>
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
