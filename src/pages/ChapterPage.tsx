import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { ChapterView } from "@shared/api-types";
import { useChapter, useDeleteChapter, useLike, useSetEnding } from "../lib/queries";
import { useSession } from "../lib/auth-client";
import { chapterLabel, nickname, timeAgo } from "../lib/format";
import AiBadge from "../components/AiBadge";
import { BranchIcon, ChevronDown, HeartIcon } from "../components/Icons";
import ChapterBody from "../components/ChapterBody";
import Paper from "../components/Paper";
import { turn } from "../components/Layout";
import { ErrorView, Loading } from "../components/Status";
import { useDocumentTitle } from "../lib/title";

export default function ChapterPage() {
  const { chapterId = "" } = useParams();
  const { data, isPending, error } = useChapter(chapterId);
  useDocumentTitle(
    data ? `${data.novel.title} ${data.chapter.depth + 1}장${data.chapter.title ? ` 「${data.chapter.title}」` : ""}` : null,
  );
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
      if (e.key === "ArrowLeft" && prevId) navigate(`/chapters/${prevId}`, { state: turn("prev") });
      if (e.key === "ArrowRight" && nextId) navigate(`/chapters/${nextId}`, { state: turn("next") });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prevId, nextId, navigate]);

  if (isPending) return <Loading />;
  if (error) return <ErrorView error={error} />;

  const { novel, chapter } = data;
  return (
    <div className="mx-auto max-w-[42rem] space-y-6 pt-6">
      <div className="space-y-1.5 text-center">
        <Link to={`/novels/${novel.id}`} className="font-serif text-sm text-gold-300/90 hover:text-gold-200">
          《{novel.title}》
        </Link>
        <PathTrail path={data.path} />
        <Link
          to={`/novels/${novel.id}?tab=map&focus=${chapter.id}`}
          className="inline-flex items-center gap-1 text-xs text-paper-400 hover:text-gold-200"
        >
          <BranchIcon className="size-3.5" /> 가지 지도에서 보기
        </Link>
      </div>

      <Paper as="article" className="sm:px-14 sm:py-14">
        <header className="mb-8 space-y-3 text-center">
          <p className="font-serif text-sm tracking-[0.35em] text-ink-faint">제 {chapter.depth + 1} 장</p>
          {chapter.title && <h1 className="font-serif text-2xl leading-snug font-bold text-ink">{chapter.title}</h1>}
          {!chapter.title && <h1 className="sr-only">{chapterLabel(chapter.depth)}</h1>}
          <div className="ornament mx-auto max-w-[14rem]" aria-hidden>
            ❦
          </div>
          <p className="flex items-center justify-center gap-2 text-[13px] text-ink-soft">
            <span>
              글 <strong className="font-semibold text-ink">{nickname(chapter.author.nickname)}</strong>
            </span>
            <span aria-hidden className="text-ink-faint">·</span>
            <time dateTime={new Date(chapter.createdAt).toISOString()}>{timeAgo(chapter.createdAt)}</time>
            {chapter.isAiAssisted && <AiBadge />}
          </p>
        </header>

        <ChapterBody content={chapter.content} />

        {chapter.isEnding ? (
          <div className="mt-12 space-y-2 text-center">
            <div className="ornament mx-auto max-w-[12rem]" aria-hidden>
              ❦
            </div>
            <p className="font-serif text-lg font-bold tracking-[0.5em] text-leather-600">끝</p>
            <p className="text-xs text-ink-faint">이 갈래는 여기서 결말을 맺었어요</p>
          </div>
        ) : (
          <p aria-hidden className="mt-10 text-center font-serif tracking-[0.6em] text-gold-500/70">
            · · ·
          </p>
        )}

        <LikeButton data={data} />

        <nav className="mt-8 flex items-center justify-between gap-2 border-t border-leather-500/20 pt-6">
          {prevId ? (
            <Link to={`/chapters/${prevId}`} state={turn("prev")} className="btn btn-outline">
              ← 이전 장
            </Link>
          ) : (
            <span className="text-xs text-ink-faint">첫 장</span>
          )}
          {nextId ? (
            <Link to={`/chapters/${nextId}`} state={turn("next")} className="btn btn-primary">
              다음 장 →
            </Link>
          ) : (
            <span className="text-xs text-ink-faint">{chapter.isEnding ? "이 갈래의 결말" : "이 갈래의 끝"}</span>
          )}
        </nav>
      </Paper>

      <Branches data={data} />
      <AuthorActions data={data} />
    </div>
  );
}

/** 좋아요: 비로그인은 로그인으로, 내 장은 개수만 */
function LikeButton({ data }: { data: ChapterView }) {
  const { chapter, novel } = data;
  const { data: session } = useSession();
  const like = useLike(novel.id, chapter.id);
  const isMine = session?.user.id === chapter.author.id;
  const base =
    "mx-auto mt-6 flex w-fit items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors";

  if (!session?.user) {
    return (
      <Link
        to={`/login?next=${encodeURIComponent(`/chapters/${chapter.id}`)}`}
        className={`${base} border-leather-500/30 text-ink-soft hover:border-leather-500`}
      >
        <HeartIcon className="size-4" /> 좋아요 {chapter.likeCount}
      </Link>
    );
  }
  if (isMine) {
    return (
      <p className={`${base} border-leather-500/15 text-ink-faint`} title="내가 쓴 장에는 좋아요를 누를 수 없어요">
        <HeartIcon className="size-4" /> 좋아요 {chapter.likeCount}
      </p>
    );
  }
  return (
    <div className="text-center">
      <button
        type="button"
        aria-pressed={chapter.likedByMe}
        onClick={() => like.mutate(!chapter.likedByMe)}
        className={`${base} ${
          chapter.likedByMe
            ? "border-leather-500 bg-leather-500 text-paper-50"
            : "border-leather-500/40 text-leather-600 hover:border-leather-500 hover:bg-leather-500/[0.07]"
        }`}
      >
        <HeartIcon className="size-4" filled={chapter.likedByMe} />
        {chapter.likedByMe ? "좋아요 취소" : "이 장이 좋아요"} · {chapter.likeCount}
      </button>
      {like.error && <p className="mt-1 text-xs text-danger">{like.error.message}</p>}
    </div>
  );
}

/** 지금 읽는 가지의 경로. 길면 앞부분은 접는다. */
function PathTrail({ path }: { path: ChapterView["path"] }) {
  const [open, setOpen] = useState(false);
  const MAX = 5;
  const hidden = !open && path.length > MAX ? path.length - MAX : 0;
  const shown = path.slice(hidden);
  return (
    <nav
      aria-label="지금 읽는 갈래"
      className="flex flex-wrap items-center justify-center gap-1 text-xs text-paper-400"
    >
      {hidden > 0 && (
        <button onClick={() => setOpen(true)} className="hover:text-gold-200" title="앞 장 모두 보기">
          …{hidden}장
        </button>
      )}
      {shown.map((p, i) => (
        <span key={p.id} className="flex items-center gap-1">
          {(i > 0 || hidden > 0) && (
            <span aria-hidden className="text-gold-500/50">
              ›
            </span>
          )}
          {i === shown.length - 1 ? (
            <span aria-current="page" className="font-semibold text-gold-200">
              {chapterLabel(p.depth)}
            </span>
          ) : (
            <Link to={`/chapters/${p.id}`} state={turn("prev")} className="hover:text-gold-200">
              {chapterLabel(p.depth)}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

/** 이 장에서 갈라진 다른 이야기 + 이어쓰기/가지치기 */
function Branches({ data }: { data: ChapterView }) {
  const { children, nextChapterId, chapter, novel } = data;
  const others = children.filter((c) => c.id !== nextChapterId);
  const [open, setOpen] = useState(false);
  const isEnd = children.length === 0;

  if (chapter.isEnding) {
    return (
      <section className="space-y-4 rounded-md border border-gold-400/30 bg-night-900/70 p-5 text-center">
        <div className="space-y-1">
          <p className="font-serif text-lg text-gold-200">✦ 결말</p>
          <p className="text-sm text-paper-400">
            이야기를 시작한 작가가 이 장을 갈래의 결말로 정했어요. 이 뒤로는 이어 쓸 수 없어요.
          </p>
        </div>
        <Link to={`/novels/${novel.id}?tab=map&focus=${chapter.id}`} className="btn btn-ghost w-full">
          <BranchIcon className="size-4" /> 다른 갈래 둘러보기
        </Link>
        <EndingControl data={data} />
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-md border border-gold-400/20 bg-night-900/70 p-5">
      {isEnd ? (
        <div className="space-y-1 text-center">
          <p className="font-serif text-lg text-paper-100">이 갈래는 여기까지 쓰였어요</p>
          <p className="text-sm text-paper-400">다음 장면을 이어 써 주세요.</p>
        </div>
      ) : others.length > 0 ? (
        <div>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <span className="flex items-center gap-2 text-paper-200">
              <BranchIcon className="size-4 shrink-0 text-gold-400" />
              이 장에서 갈라진 다른 이야기 <strong className="font-serif text-gold-200">{others.length}개</strong>
            </span>
            <ChevronDown className={`size-5 shrink-0 text-gold-400 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <ul className="mt-4 space-y-2.5">
              {others.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/chapters/${c.id}`}
                    state={turn("next")}
                    className="paper paper-aged block rounded-[3px] px-4 py-3 transition-transform hover:-translate-y-0.5"
                  >
                    <span className="flex items-center gap-2 text-sm">
                      <strong className="font-serif text-ink">
                        {c.title ?? `${chapterLabel(c.depth)}의 다른 이야기`}
                      </strong>
                      {c.isAiAssisted && <AiBadge />}
                      <span className="ml-auto shrink-0 text-xs text-ink-soft">
                        {nickname(c.authorNickname)} · ♥ {c.likeCount}
                      </span>
                    </span>
                    <span className="mt-1.5 line-clamp-2 font-serif text-[13.5px] leading-relaxed text-ink-soft">
                      {c.preview}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="text-sm text-paper-400">이 장 뒤로는 아직 한 갈래뿐이에요. 다른 전개를 상상했다면 새 갈래를 쳐 보세요.</p>
      )}
      <ContinueButton data={data} label={isEnd ? "이어 쓰기" : "여기서 새 갈래 쓰기"} chapterId={chapter.id} />
      <EndingControl data={data} />
    </section>
  );
}

/** 갈래 마무리: 소설을 시작한 작가에게만 보인다 */
function EndingControl({ data }: { data: ChapterView }) {
  const { chapter, novel, permissions } = data;
  const ending = useSetEnding(novel.id, chapter.id);
  if (!permissions.canSetEnding) return null;

  function onClick() {
    const msg = chapter.isEnding
      ? "결말을 되돌릴까요? 다시 누구나 이 장 뒤에 이어 쓸 수 있게 됩니다."
      : "이 장을 이 갈래의 결말로 정할까요? 이 뒤로는 아무도 이어 쓸 수 없게 됩니다. (나중에 되돌릴 수 있어요)";
    if (confirm(msg)) ending.mutate(!chapter.isEnding);
  }

  return (
    <div className="border-t border-gold-400/15 pt-4 text-center">
      {chapter.isEnding ? (
        <button onClick={onClick} disabled={ending.isPending} className="link-gold text-sm">
          결말 되돌리기
        </button>
      ) : (
        <>
          <button onClick={onClick} disabled={ending.isPending} className="btn btn-ghost w-full">
            ❦ 이 장으로 갈래 마무리하기
          </button>
          <p className="mt-1.5 text-xs text-paper-400">이야기를 시작한 작가만 결말을 정할 수 있어요.</p>
        </>
      )}
      {ending.error && <p className="mt-1 text-xs text-[#e39a8a]">{ending.error.message}</p>}
    </div>
  );
}

function ContinueButton({ data, label, chapterId }: { data: ChapterView; label: string; chapterId: string }) {
  const reason = data.permissions.continueBlockedReason;
  const writeUrl = `/chapters/${chapterId}/write`;
  if (reason === "LOGIN_REQUIRED") {
    return (
      <Link to={`/login?next=${encodeURIComponent(writeUrl)}`} className="btn btn-ghost w-full">
        로그인하고 {label}
      </Link>
    );
  }
  return (
    <Link to={writeUrl} className="btn btn-primary w-full">
      ✒ {label}
    </Link>
  );
}

function AuthorActions({ data }: { data: ChapterView }) {
  const { chapter, permissions, novel } = data;
  const navigate = useNavigate();
  const del = useDeleteChapter(novel.id, chapter.id);

  if (!permissions.canEdit && !permissions.canDelete) return null;
  const isRoot = chapter.parentId === null;

  async function onDelete() {
    const msg = isRoot
      ? "첫 장을 삭제하면 소설 전체가 사라집니다. 삭제할까요?"
      : "이 장을 삭제할까요? 되돌릴 수 없습니다.";
    if (!confirm(msg)) return;
    const r = await del.mutateAsync();
    navigate(r.novelDeleted ? "/" : `/chapters/${r.parentId}`, { replace: true, state: turn("prev") });
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-sm">
      <span className="mr-auto text-xs text-paper-400">누군가 이어 쓰기 전까지는 고칠 수 있어요.</span>
      <Link to={`/chapters/${chapter.id}/edit`} className="link-gold">
        수정
      </Link>
      <button onClick={onDelete} disabled={del.isPending} className="text-[#e39a8a] underline underline-offset-[3px]">
        삭제
      </button>
      {del.error && <span className="w-full text-right text-[#e39a8a]">{del.error.message}</span>}
    </div>
  );
}
