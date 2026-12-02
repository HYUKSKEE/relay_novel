import { Link, useNavigate, useSearchParams } from "react-router";
import type { NotificationItem } from "@shared/api-types";
import { useSession } from "../lib/auth-client";
import { useMarkRead, useMyChapters, useMyNovels, useNotifications } from "../lib/queries";
import { chapterLabel, nickname, timeAgo } from "../lib/format";
import AiBadge from "../components/AiBadge";
import Paper from "../components/Paper";
import { Loading } from "../components/Status";

const TABS = [
  ["notifications", "알림"],
  ["novels", "내가 시작한 소설"],
  ["chapters", "내가 쓴 장"],
] as const;
type Tab = (typeof TABS)[number][0];

export default function MyPage() {
  const [params, setParams] = useSearchParams();
  const { data: session } = useSession();
  const tab: Tab = (TABS.map((t) => t[0]) as readonly string[]).includes(params.get("tab") ?? "")
    ? (params.get("tab") as Tab)
    : "notifications";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const go = (patch: { tab?: Tab; page?: number }) => {
    const next = new URLSearchParams();
    const t = patch.tab ?? tab;
    if (t !== "notifications") next.set("tab", t);
    if (patch.page && patch.page > 1) next.set("page", String(patch.page));
    setParams(next);
  };

  return (
    <div className="mx-auto max-w-[42rem] space-y-6 pt-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-paper-50">{session?.user.nickname}의 서재</h1>
          <p className="mt-0.5 text-sm text-paper-400">{session?.user.email}</p>
        </div>
        <Link to="/nickname?next=/me" className="link-gold text-sm">
          필명 바꾸기
        </Link>
      </header>

      <div role="tablist" aria-label="마이페이지" className="flex gap-5 border-b border-gold-400/15 text-sm">
        {TABS.map(([t, label]) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => go({ tab: t })}
            className={`-mb-px border-b-2 pb-2 transition-colors ${
              tab === t ? "border-gold-400 font-semibold text-gold-200" : "border-transparent text-paper-400 hover:text-paper-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "notifications" && <Notifications page={page} onPage={(p) => go({ page: p })} />}
      {tab === "novels" && <MyNovels page={page} onPage={(p) => go({ page: p })} />}
      {tab === "chapters" && <MyChapters page={page} onPage={(p) => go({ page: p })} />}
    </div>
  );
}

function Notifications({ page, onPage }: { page: number; onPage: (p: number) => void }) {
  const { data, isPending } = useNotifications(page);
  const markRead = useMarkRead();
  const navigate = useNavigate();
  if (isPending) return <Loading />;
  if (!data?.items.length) return <Empty text="아직 알림이 없어요. 내 장 뒤로 누군가 이어 쓰면 여기에 알려 드려요." />;

  const hasUnread = data.items.some((n) => !n.isRead);
  const open = (n: NotificationItem) => {
    if (!n.isRead) markRead.mutate([n.id]);
    navigate(`/chapters/${n.chapterId}`);
  };

  return (
    <section className="space-y-3">
      {hasUnread && (
        <div className="text-right">
          <button className="link-gold text-sm" onClick={() => markRead.mutate(undefined)} disabled={markRead.isPending}>
            모두 읽음으로
          </button>
        </div>
      )}
      <ul className="space-y-2">
        {data.items.map((n) => (
          <li key={n.id}>
            <button
              onClick={() => open(n)}
              className={`w-full rounded-[3px] px-4 py-3 text-left transition-transform hover:-translate-y-0.5 ${
                n.isRead ? "border border-paper-400/15 text-paper-300" : "paper"
              }`}
            >
              <span className="flex items-start gap-2.5">
                {!n.isRead && <span aria-label="안 읽음" className="mt-1.5 size-2 shrink-0 rounded-full bg-leather-500" />}
                <span className="min-w-0 flex-1">
                  <span className={`block text-[14.5px] leading-relaxed ${n.isRead ? "" : "text-ink"}`}>
                    <strong>{nickname(n.actorNickname)}</strong>님이 《{n.novelTitle}》{" "}
                    {chapterLabel(n.chapterDepth - 1)}
                    {n.parentTitle ? ` 「${n.parentTitle}」` : ""} 뒤에{" "}
                    {n.type === "continued" ? "이야기를 이어 썼어요." : "새 갈래를 쳤어요."}
                  </span>
                  <span className={`mt-0.5 block text-xs ${n.isRead ? "text-paper-400" : "text-ink-faint"}`}>
                    {chapterLabel(n.chapterDepth)}
                    {n.chapterTitle ? ` · ${n.chapterTitle}` : ""} · {timeAgo(n.createdAt)}
                  </span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Pager page={data.page} totalPages={data.totalPages} onPage={onPage} />
    </section>
  );
}

function MyNovels({ page, onPage }: { page: number; onPage: (p: number) => void }) {
  const { data, isPending } = useMyNovels(page);
  if (isPending) return <Loading />;
  if (!data?.items.length)
    return (
      <Empty text="아직 시작한 소설이 없어요.">
        <Link to="/novels/new" className="btn btn-ghost mt-4">
          새 소설 시작하기
        </Link>
      </Empty>
    );
  return (
    <section className="space-y-3">
      <Paper as="ul" className="divide-y divide-leather-500/15 py-2 sm:py-3">
        {data.items.map((n) => (
          <li key={n.id}>
            <Link to={`/novels/${n.id}`} className="block rounded px-1 py-3 hover:bg-leather-500/[0.05]">
              <span className="block font-serif font-bold text-ink">{n.title}</span>
              <span className="mt-0.5 block text-xs text-ink-faint">
                {n.chapterCount}장 · ♥ {n.likeCount} · {timeAgo(n.lastChapterAt)} 이어짐
              </span>
            </Link>
          </li>
        ))}
      </Paper>
      <Pager page={data.page} totalPages={data.totalPages} onPage={onPage} />
    </section>
  );
}

function MyChapters({ page, onPage }: { page: number; onPage: (p: number) => void }) {
  const { data, isPending } = useMyChapters(page);
  if (isPending) return <Loading />;
  if (!data?.items.length) return <Empty text="아직 쓴 장이 없어요. 서재에서 마음에 드는 이야기를 골라 이어 써 보세요." />;
  return (
    <section className="space-y-3">
      <Paper as="ul" className="divide-y divide-leather-500/15 py-2 sm:py-3">
        {data.items.map((c) => (
          <li key={c.id}>
            <Link to={`/chapters/${c.id}`} className="flex items-center gap-3 rounded px-1 py-3 hover:bg-leather-500/[0.05]">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs text-ink-faint">《{c.novelTitle}》</span>
                <span className="flex items-center gap-2 font-serif text-ink">
                  <span className="truncate">
                    {chapterLabel(c.depth)}
                    {c.title ? ` · ${c.title}` : ""}
                  </span>
                  {c.isAiAssisted && <AiBadge />}
                </span>
              </span>
              <span className="shrink-0 text-right text-xs text-ink-soft">
                ♥ {c.likeCount}
                <br />
                {c.childCount > 0 ? `이어진 이야기 ${c.childCount}` : "아직 끝"}
              </span>
            </Link>
          </li>
        ))}
      </Paper>
      <Pager page={data.page} totalPages={data.totalPages} onPage={onPage} />
    </section>
  );
}

function Empty({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="py-16 text-center">
      <p className="font-serif text-paper-300">{text}</p>
      {children}
    </div>
  );
}

function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="flex items-center justify-center gap-4 font-serif text-sm text-paper-300" aria-label="페이지">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="hover:text-gold-200 disabled:opacity-30">
        ‹ 이전
      </button>
      <span>
        {page} / {totalPages}
      </span>
      <button disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="hover:text-gold-200 disabled:opacity-30">
        다음 ›
      </button>
    </nav>
  );
}
