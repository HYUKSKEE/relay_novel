import { Link, useParams } from "react-router";
import { GENRE_LABELS } from "@shared/constants";
import { useNovel } from "../lib/queries";
import { chapterName, nickname, timeAgo } from "../lib/format";
import AiBadge from "../components/AiBadge";
import { ErrorView, Loading } from "../components/Status";

export default function NovelPage() {
  const { novelId = "" } = useParams();
  const { data, isPending, error } = useNovel(novelId);
  if (isPending) return <Loading />;
  if (error) return <ErrorView error={error} />;

  const { novel, stats, defaultBranch, rootChapterId } = data;
  const last = defaultBranch.at(-1);

  return (
    <article className="mx-auto max-w-2xl space-y-6 py-4">
      <header className="space-y-2">
        <p className="text-sm text-neutral-500">{GENRE_LABELS[novel.genre]}</p>
        <h1 className="text-2xl font-bold">{novel.title}</h1>
        {novel.synopsis && <p className="text-neutral-700">{novel.synopsis}</p>}
        <p className="text-sm text-neutral-500">
          {nickname(novel.authorNickname)}이(가) 시작 · {timeAgo(novel.createdAt)}
        </p>
        <dl className="flex gap-4 text-sm">
          <Stat label="장" value={stats.chapterCount} />
          <Stat label="이야기 갈래" value={stats.branchCount} />
          <Stat label="작가" value={stats.authorCount} />
          <Stat label="좋아요" value={stats.likeCount} />
        </dl>
      </header>

      <div className="flex gap-2">
        {rootChapterId && (
          <Link to={`/chapters/${rootChapterId}`} className="flex-1 rounded bg-black px-4 py-2 text-center text-white">
            처음부터 읽기
          </Link>
        )}
        {last && (
          <Link to={`/chapters/${last.id}`} className="flex-1 rounded border px-4 py-2 text-center">
            마지막 장으로
          </Link>
        )}
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">
          대표 이야기 <span className="text-sm font-normal text-neutral-500">(좋아요가 가장 많은 갈래)</span>
        </h2>
        <ol className="divide-y rounded border">
          {defaultBranch.map((c) => (
            <li key={c.id}>
              <Link to={`/chapters/${c.id}`} className="flex items-center gap-2 px-3 py-2 hover:bg-neutral-50">
                <span className="flex-1">{chapterName(c)}</span>
                {c.isAiAssisted && <AiBadge />}
                <span className="text-sm text-neutral-500">{nickname(c.authorNickname)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-neutral-500">{label}</dt>
      <dd className="font-semibold">{value.toLocaleString()}</dd>
    </div>
  );
}
