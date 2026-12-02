import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AI_DIRECTION_MAX, type AiMode } from "@shared/constants";
import type { StoryContextDTO } from "@shared/api-types";
import { buildPrompt, type PromptNovel } from "@shared/ai-prompt";
import { api, ApiError } from "../lib/api";
import { ChevronDown } from "./Icons";

export type AiContext = {
  /** 이 장 뒤에 이어 쓴다. null이면 새 소설 첫 장 */
  parentId: string | null;
  /** 첫 장일 때 필요. null이면 아직 제목·장르를 안 정한 상태 */
  novel?: PromptNovel | null;
};

type Props = {
  ctx: AiContext;
  content: string;
  /** 에디터의 현재 선택 범위 */
  getSelection: () => { start: number; end: number };
  /** 초안·다듬기 프롬프트를 복사하면 "AI 도움" 표시를 켠다 */
  onAiUsed: () => void;
};

const MODES: { id: AiMode; label: string; short: string; desc: string; placeholder: string }[] = [
  {
    id: "draft",
    label: "다음 장 초안",
    short: "초안",
    desc: "앞 이야기를 담아 이 장의 초안을 부탁하는 프롬프트를 만들어요.",
    placeholder: "예: 주인공이 믿던 사람에게 배신당하는 전개로",
  },
  {
    id: "polish",
    label: "문단 다듬기",
    short: "다듬기",
    desc: "에디터에서 다듬을 부분을 선택하세요. 선택하지 않으면 쓴 글 전체를 넣어요.",
    placeholder: "예: 더 긴장감 있게, 대사를 자연스럽게",
  },
  {
    id: "ideas",
    label: "전개 아이디어 3개",
    short: "아이디어",
    desc: "이 장에서 이어질 수 있는 서로 다른 전개 세 가지를 묻는 프롬프트를 만들어요.",
    placeholder: "예: 반전이 있는 쪽으로 (비워 둬도 돼요)",
  },
];

const AI_LINKS = [
  { name: "ChatGPT", href: "https://chatgpt.com/" },
  { name: "Claude", href: "https://claude.ai/new" },
  { name: "Gemini", href: "https://gemini.google.com/app" },
];

export default function AiPanel({ ctx, content, getSelection, onAiUsed }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AiMode>("draft");
  const [direction, setDirection] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** 마지막으로 만든 프롬프트 (복사에 실패하면 직접 복사할 수 있게 보여 준다) */
  const [prompt, setPrompt] = useState<{ text: string; copied: boolean } | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  const m = MODES.find((x) => x.id === mode)!;
  const needsNovel = ctx.parentId === null && !ctx.novel;

  async function make() {
    setError(null);
    setPrompt(null);

    let passage: string | undefined;
    if (mode === "polish") {
      const { start, end } = getSelection();
      passage = end > start ? content.slice(start, end) : content;
      if (!passage.trim()) return setError("다듬을 글이 없어요. 먼저 글을 쓰거나 부분을 선택해 주세요.");
    }

    setBusy(true);
    try {
      const story: StoryContextDTO =
        ctx.parentId === null
          ? { novel: { synopsis: null, ...ctx.novel! }, chapters: [] }
          : await qc.fetchQuery({
              queryKey: ["story-context", ctx.parentId],
              queryFn: () => api<StoryContextDTO>(`/chapters/${ctx.parentId}/context`),
              staleTime: 60_000,
            });

      const text = buildPrompt({
        mode,
        novel: story.novel,
        chapters: story.chapters,
        direction,
        passage,
        currentText: mode === "ideas" ? content : undefined,
      });

      let copied = false;
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        // 클립보드 권한이 없으면 아래 상자에서 직접 복사
      }
      setPrompt({ text, copied });
      setShowPrompt(!copied);
      if (mode !== "ideas") onAiUsed();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "앞 이야기를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-md border border-gold-400/30 bg-night-900/80">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span aria-hidden className="text-gold-300">
          ✦
        </span>
        <span className="flex-1">
          <span className="font-semibold text-gold-200">AI와 함께 쓰기</span>
          <span className="ml-2 hidden text-xs text-paper-400 sm:inline">쓰시는 AI에 붙여 넣을 프롬프트를 만들어 드려요</span>
        </span>
        <ChevronDown className={`size-5 shrink-0 text-gold-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="space-y-4 border-t border-gold-400/15 px-4 pt-4 pb-5">
          <div role="tablist" aria-label="AI 프롬프트 종류" className="grid grid-cols-3 gap-1 rounded bg-night-950/60 p-1 text-[13px]">
            {MODES.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={mode === x.id}
                onClick={() => {
                  setMode(x.id);
                  setError(null);
                  setPrompt(null);
                }}
                className={`rounded px-2 py-2 transition-colors ${
                  mode === x.id ? "bg-leather-500 font-semibold text-paper-50" : "text-paper-300 hover:text-gold-200"
                }`}
              >
                <span className="sm:hidden">{x.short}</span>
                <span className="hidden sm:inline">{x.label}</span>
              </button>
            ))}
          </div>

          <p className="text-sm text-paper-300">{m.desc}</p>

          {needsNovel ? (
            <p className="rounded border border-paper-400/20 px-3 py-2 text-sm text-paper-400">
              소설 제목과 장르를 먼저 정해 주세요. 프롬프트에 함께 들어갑니다.
            </p>
          ) : (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs text-paper-400">원하는 방향 (한 줄, 선택)</span>
                <input
                  value={direction}
                  onChange={(e) => setDirection(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void make();
                    }
                  }}
                  maxLength={AI_DIRECTION_MAX}
                  placeholder={m.placeholder}
                  className="w-full rounded border border-gold-400/25 bg-night-950/60 px-3 py-2 text-sm text-paper-100 placeholder:text-paper-400/60 focus:border-gold-400 focus:outline-none"
                />
              </label>

              <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => void make()}>
                {busy ? "앞 이야기를 모으는 중…" : "✦ 프롬프트 복사하기"}
              </button>
            </>
          )}

          {error && (
            <p role="alert" className="rounded border border-danger/50 bg-danger/15 px-3 py-2 text-sm text-[#f0b4a8]">
              {error}
            </p>
          )}

          {prompt && (
            <div className="space-y-3 rounded border border-gold-400/25 bg-night-950/50 p-3" role="status">
              <p className="text-sm text-gold-200">
                {prompt.copied
                  ? `프롬프트를 복사했어요 (${prompt.text.length.toLocaleString()}자).`
                  : "아래 프롬프트를 직접 복사해 주세요."}
              </p>
              <ol className="list-decimal space-y-0.5 pl-5 text-sm text-paper-300">
                <li>
                  쓰시는 AI에 붙여 넣으세요.{" "}
                  <span className="whitespace-nowrap">
                    {AI_LINKS.map((l, i) => (
                      <span key={l.name}>
                        {i > 0 && " · "}
                        <a href={l.href} target="_blank" rel="noreferrer" className="link-gold">
                          {l.name}
                        </a>
                      </span>
                    ))}
                  </span>
                </li>
                {mode === "ideas" ? (
                  <li>마음에 드는 아이디어를 골라 직접 쓰거나, '다음 장 초안'의 방향에 적어 보세요.</li>
                ) : (
                  <li>
                    나온 글을 에디터에 붙여 넣고 고쳐 쓴 뒤 등록하세요.
                    {mode === "polish" && " (선택했던 부분을 바꿔 넣으면 돼요)"}
                  </li>
                )}
              </ol>
              <button type="button" className="link-gold text-xs" onClick={() => setShowPrompt((v) => !v)}>
                {showPrompt ? "프롬프트 접기" : "프롬프트 보기"}
              </button>
              {showPrompt && (
                <textarea
                  readOnly
                  value={prompt.text}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="만든 프롬프트"
                  className="h-48 w-full resize-y rounded border border-gold-400/20 bg-night-950 p-2 font-mono text-xs leading-relaxed text-paper-200 focus:outline-none"
                />
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
