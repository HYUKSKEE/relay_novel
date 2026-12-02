import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { ChapterView } from "@shared/api-types";
import { useChapter, useDeleteChapter } from "../lib/queries";
import { chapterLabel, chapterName, nickname, timeAgo } from "../lib/format";
import AiBadge from "../components/AiBadge";
import ChapterBody from "../components/ChapterBody";
import { ErrorView, Loading } from "../components/Status";

export default function ChapterPage() {
  const { chapterId = "" } = useParams();
  const { data, isPending, error } = useChapter(chapterId);
  const navigate = useNavigate();

  const prevId = data?.chapter.parentId ?? null;
  const nextId = data?.nextChapterId ?? null;

  // 장이 바뀌면 맨 위로
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [chapterId]);

  // ← → 키로 장 넘기기 (입력 중이 아닐 때)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowLeft" && prevId) navigate(`/chapters/${prevId}`);
      if (e.key === "ArrowRight" && nextId) navigate(`/chapters/${nextId}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prevId, nextId, navigate]);

  if (isPending) return <Loading />;
  if (error) return <ErrorView error={error} />;

  const { novel, chapter } = data;
  return (
    <article className="mx-auto max-w-2xl space-y-6 py-4">
      <header className="space-y-2">
        <Link to={`/novels/${novel.id}`} className="text-sm text-neutral-500 hover:underline">
          《{novel.title}》
        </Link>
        <PathTrail path={data.path} />
        <h1 className="text-xl font-bold">{chapterName(chapter)}</h1>
        <p className="flex items-center gap-2 text-sm text-neutral-500">
          {nickname(chapter.author.nickname)} · {timeAgo(chapter.createdAt)}
          {chapter.isAiAssisted && <AiBadge />}
        </p>
      </header>

      <ChapterBody content={chapter.content} />

      <ChapterNav prevId={prevId} nextId={nextId} />
      <Branches data={data} />
      <AuthorActions data={data} />
    </article>
  );
}

/** 지금 읽는 가지의 경로. 길면 앞부분은 접는다. */
function PathTrail({ path }: { path: ChapterView["path"] }) {
  const [open, setOpen] = useState(false);
  const MAX = 4;
  const hidden = !open && path.length > MAX ? path.length - MAX : 0;
  const shown = path.slice(hidden);
  return (
    <nav aria-label="지금 읽는 가지" className="flex flex-wrap items-center gap-1 text-xs text-neutral-500">
      {hidden > 0 && (
        <button onClick={() => setOpen(true)} className="underline">
          …{hidden}장
        </button>
      )}
      {shown.map((p, i) => (
        <span key={p.id} className="flex items-center gap-1">
          {(i > 0 || hidden > 0) && <span aria-hidden>›</span>}
          {i === shown.length - 1 ? (
            <span aria-current="page" className="font-semibold text-neutral-800">
              {chapterLabel(p.depth)}
            </span>
          ) : (
            <Link to={`/chapters/${p.id}`} className="hover:underline">
              {chapterLabel(p.depth)}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

function ChapterNav({ prevId, nextId }: { prevId: string | null; nextId: string | null }) {
  return (
    <nav className="flex justify-between gap-2 border-t pt-4">
      {prevId ? (
        <Link to={`/chapters/${prevId}`} className="rounded border px-4 py-2">
          ← 이전 장
        </Link>
      ) : (
        <span />
      )}
      {nextId && (
        <Link to={`/chapters/${nextId}`} className="rounded bg-black px-4 py-2 text-white">
          다음 장 →
        </Link>
      )}
    </nav>
  );
}

/** 이 장에서 갈라진 다른 이야기 + 이어쓰기/가지치기 */
function Branches({ data }: { data: ChapterView }) {
  const { children, nextChapterId, chapter } = data;
  const others = children.filter((c) => c.id !== nextChapterId);
  const [open, setOpen] = useState(false);
  const isEnd = children.length === 0;

  return (
    <section className="space-y-3 rounded border p-4">
      {isEnd ? (
        <p className="text-center text-neutral-700">이 갈래의 마지막 장이에요. 다음 이야기를 이어 써 주세요.</p>
      ) : others.length > 0 ? (
        <>
          <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="w-full text-left">
            이 장에서 갈라진 다른 이야기 <strong>{others.length}개</strong> {open ? "▴" : "▾"}
          </button>
          {open && (
            <ul className="space-y-2">
              {others.map((c) => (
                <li key={c.id}>
                  <Link to={`/chapters/${c.id}`} className="block rounded border p-3 hover:bg-neutral-50">
                    <span className="flex items-center gap-2 text-sm">
                      <strong>{chapterName(c)}</strong>
                      {c.isAiAssisted && <AiBadge />}
                      <span className="ml-auto text-neutral-500">
                        {nickname(c.authorNickname)} · ♥ {c.likeCount}
                      </span>
                    </span>
                    <span className="mt-1 line-clamp-2 text-sm text-neutral-600">{c.preview}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="text-sm text-neutral-500">이 장 뒤로는 아직 한 갈래뿐이에요.</p>
      )}
      <ContinueButton data={data} label={isEnd ? "이어 쓰기" : "여기서 새 갈래 쓰기"} chapterId={chapter.id} />
    </section>
  );
}

function ContinueButton({ data, label, chapterId }: { data: ChapterView; label: string; chapterId: string }) {
  const reason = data.permissions.continueBlockedReason;
  const writeUrl = `/chapters/${chapterId}/write`;
  if (reason === "LOGIN_REQUIRED") {
    return (
      <Link to={`/login?next=${encodeURIComponent(writeUrl)}`} className="block rounded border px-4 py-2 text-center">
        로그인하고 {label}
      </Link>
    );
  }
  if (reason === "CONSECUTIVE_AUTHOR") {
    return (
      <p className="rounded bg-neutral-100 px-4 py-2 text-center text-sm text-neutral-600">
        내가 쓴 장 바로 뒤는 다른 작가가 이어 쓸 차례예요.
      </p>
    );
  }
  return (
    <Link to={writeUrl} className="block rounded bg-black px-4 py-2 text-center text-white">
      {label}
    </Link>
  );
}

function AuthorActions({ data }: { data: ChapterView }) {
  const { chapter, permissions, novel } = data;
  const navigate = useNavigate();
  const del = useDeleteChapter(novel.id, chapter.id);
  const isMine = permissions.canEdit || permissions.canDelete;

  if (!isMine) {
    return null;
  }
  const isRoot = chapter.parentId === null;

  async function onDelete() {
    const msg = isRoot
      ? "첫 장을 삭제하면 소설 전체가 사라집니다. 삭제할까요?"
      : "이 장을 삭제할까요? 되돌릴 수 없습니다.";
    if (!confirm(msg)) return;
    const r = await del.mutateAsync();
    navigate(r.novelDeleted ? "/" : `/chapters/${r.parentId}`, { replace: true });
  }

  return (
    <div className="flex items-center justify-end gap-3 text-sm">
      <span className="mr-auto text-neutral-500">누군가 이어 쓰기 전까지 고칠 수 있어요.</span>
      <Link to={`/chapters/${chapter.id}/edit`} className="underline">
        수정
      </Link>
      <button onClick={onDelete} disabled={del.isPending} className="text-red-600 underline">
        삭제
      </button>
      {del.error && <span className="text-red-600">{del.error.message}</span>}
    </div>
  );
}
