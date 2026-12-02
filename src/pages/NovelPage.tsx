import { Link, useParams } from "react-router";
import { GENRE_LABELS } from "@shared/constants";
import { useNovel } from "../lib/queries";
import { chapterLabel, nickname, timeAgo } from "../lib/format";
import AiBadge from "../components/AiBadge";
import Paper from "../components/Paper";
import { ErrorView, Loading } from "../components/Status";

export default function NovelPage() {
  const { novelId = "" } = useParams();
  const { data, isPending, error } = useNovel(novelId);
  if (isPending) return <Loading />;
  if (error) return <ErrorView error={error} />;

  const { novel, stats, defaultBranch, rootChapterId } = data;
  const last = defaultBranch.at(-1);

  return (
    <div className="mx-auto max-w-[42rem] space-y-6 pt-6">
      <Paper as="article" className="space-y-8 sm:px-14">
        <header className="space-y-3 text-center">
          <p className="text-xs tracking-[0.35em] text-leather-500">{GENRE_LABELS[novel.genre]}</p>
          <h1 className="font-serif text-3xl leading-snug font-bold text-ink">{novel.title}</h1>
          {novel.synopsis && <p className="font-serif text-ink-soft">{novel.synopsis}</p>}
          <div className="ornament mx-auto max-w-[16rem]" aria-hidden>
            ❦
          </div>
          <p className="text-[13px] text-ink-soft">
            <strong className="font-semibold text-ink">{nickname(novel.authorNickname)}</strong>이(가) 시작한 이야기 ·{" "}
            {timeAgo(novel.createdAt)}
          </p>
        </header>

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
              마지막 장으로
            </Link>
          )}
        </div>

        <section className="space-y-3">
          <h2 className="text-center font-serif font-bold text-ink">
            목차
            <span className="mt-0.5 block text-xs font-normal text-ink-faint">좋아요가 가장 많은 갈래를 따라</span>
          </h2>
          <ol>
            {defaultBranch.map((c) => (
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
                  {/* 점선 리더 */}
                  <span aria-hidden className="mx-1 min-w-4 flex-1 translate-y-[-3px] border-b border-dotted border-ink-faint/50" />
                  <span className="max-w-[7rem] shrink-0 truncate font-sans text-xs text-ink-soft">
                    {nickname(c.authorNickname)}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </Paper>
    </div>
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
