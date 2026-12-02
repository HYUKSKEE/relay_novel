import { Link, useParams, useSearchParams } from "react-router";
import { GENRE_LABELS } from "@shared/constants";
import type { NovelDetail } from "@shared/api-types";
import { useNovel, useNovelTree } from "../lib/queries";
import { chapterLabel, nickname, timeAgo } from "../lib/format";
import AiBadge from "../components/AiBadge";
import BranchMap from "../components/BranchMap";
import Paper from "../components/Paper";
import { ErrorView, Loading } from "../components/Status";
import { useDocumentTitle } from "../lib/title";

type Tab = "toc" | "map";

export default function NovelPage() {
  const { novelId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "map" ? "map" : "toc";
  const focusId = params.get("focus");
  const { data, isPending, error } = useNovel(novelId);
  useDocumentTitle(data?.novel.title);

  if (isPending) return <Loading />;
  if (error) return <ErrorView error={error} />;

  const { novel, stats, defaultBranch, rootChapterId } = data;
  const last = defaultBranch.at(-1);
  const setTab = (t: Tab) => {
    const next = new URLSearchParams(params);
    if (t === "map") next.set("tab", "map");
    else next.delete("tab");
    setParams(next, { replace: true });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pt-6">
      <div className="mx-auto max-w-[42rem]">
        <Paper as="header" className="space-y-8 sm:px-14">
          <div className="space-y-3 text-center">
            <p className="text-xs tracking-[0.35em] text-leather-500">{GENRE_LABELS[novel.genre]}</p>
            <h1 className="font-serif text-3xl leading-snug font-bold text-ink">{novel.title}</h1>
            {novel.synopsis && <p className="font-serif text-ink-soft">{novel.synopsis}</p>}
            <div className="ornament mx-auto max-w-[16rem]" aria-hidden>
              ❦
            </div>
            <p className="text-[13px] text-ink-soft">
              <strong className="font-semibold text-ink">{nickname(novel.authorNickname)}</strong>이(가)
              시작한 이야기 · {timeAgo(novel.createdAt)}
            </p>
          </div>

          <dl className="grid grid-cols-4 divide-x divide-leather-500/20 border-y border-leather-500/20 py-3 text-center">
            <Stat label="장" value={stats.chapterCount} />
            <Stat label="갈래" value={stats.branchCount} />
            <Stat label="작가" value={stats.authorCount} />
            <Stat label="좋아요" value={stats.likeCount} />
          </dl>

          <div className="flex flex-col gap-2 sm:flex-row">
            {rootChapterId && (
              <Link to={`/chapters/${rootChapterId}`} className="btn btn-primary flex-1">
                처음부터 읽기
              </Link>
            )}
            {last && defaultBranch.length > 1 && (
              <Link to={`/chapters/${last.id}`} className="btn btn-outline flex-1">
                {last.isEnding ? "결말로" : "마지막 장으로"}
              </Link>
            )}
          </div>
          {stats.endingCount > 0 && (
            <p className="-mt-4 text-center text-xs text-ink-soft">
              ✦ 결말을 맺은 갈래 {stats.endingCount}개
            </p>
          )}
        </Paper>
      </div>

      <div
        role="tablist"
        aria-label="보기"
        className="mx-auto flex max-w-[42rem] justify-center gap-6 border-b border-gold-400/15"
      >
        {(
          [
            ["toc", "목차"],
            ["map", `가지 지도${stats.branchCount > 1 ? ` · ${stats.branchCount}갈래` : ""}`],
          ] as const
        ).map(([t, label]) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-1 pb-2 font-serif transition-colors ${
              tab === t
                ? "border-gold-400 font-bold text-gold-200"
                : "border-transparent text-paper-400 hover:text-paper-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "toc" ? (
        <TableOfContents branch={defaultBranch} />
      ) : (
        <MapTab novelId={novelId} focusId={focusId} />
      )}
    </div>
  );
}

function TableOfContents({ branch }: { branch: NovelDetail["defaultBranch"] }) {
  return (
    <div className="mx-auto max-w-[42rem]">
      <Paper as="section" className="space-y-3 sm:px-14 sm:py-10">
        <h2 className="text-center font-serif font-bold text-ink">
          목차
          <span className="mt-0.5 block text-xs font-normal text-ink-faint">
            좋아요가 가장 많은 갈래를 따라
          </span>
        </h2>
        <ol>
          {branch.map((c) => (
            <li key={c.id}>
              <Link
                to={`/chapters/${c.id}`}
                className="group flex items-baseline gap-2 rounded px-1 py-2 font-serif hover:bg-leather-500/[0.06]"
              >
                <span className="w-10 shrink-0 text-sm text-ink-faint">{chapterLabel(c.depth)}</span>
                <span className="min-w-0 truncate text-ink group-hover:text-leather-600">
                  {c.title ?? <span className="text-ink-faint">제목 없음</span>}
                </span>
                {c.isAiAssisted && <AiBadge />}
                <span
                  aria-hidden
                  className="mx-1 min-w-4 flex-1 translate-y-[-3px] border-b border-dotted border-ink-faint/50"
                />
                <span className="max-w-[7rem] shrink-0 truncate font-sans text-xs text-ink-soft">
                  {nickname(c.authorNickname)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
        {branch.at(-1)?.isEnding && (
          <p className="pt-3 text-center font-serif text-sm tracking-[0.5em] text-leather-600">— 끝 —</p>
        )}
      </Paper>
    </div>
  );
}

function MapTab({ novelId, focusId }: { novelId: string; focusId: string | null }) {
  const { data, isPending, error } = useNovelTree(novelId);
  return (
    <Paper as="section" className="space-y-4 sm:px-8 sm:py-8">
      <div className="text-center">
        <h2 className="font-serif font-bold text-ink">가지 지도</h2>
        <p className="mt-0.5 text-xs text-ink-faint">
          장을 누르면 그 장부터 읽을 수 있어요. 가지가 굵을수록 그 뒤로 갈라진 이야기가 많아요.
        </p>
      </div>
      {isPending ? (
        <p className="py-16 text-center font-serif text-ink-faint">지도를 그리는 중…</p>
      ) : error ? (
        <p className="py-16 text-center text-danger">지도를 불러오지 못했어요.</p>
      ) : (
        <BranchMap tree={data} focusId={focusId} />
      )}
    </Paper>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse px-1">
      <dt className="text-[11px] text-ink-faint">{label}</dt>
      <dd className="font-serif text-xl font-bold text-ink">{value.toLocaleString()}</dd>
    </div>
  );
}
