import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { CHAPTER_MAX_LENGTH, CHAPTER_MIN_LENGTH } from "@shared/constants";
import { CHAPTER_TITLE_MAX } from "@shared/validation";
import { countChars } from "@shared/text";
import { useDraft } from "../lib/draft";
import Paper from "./Paper";
import AiBadge from "./AiBadge";
import AiPanel, { type AiContext } from "./AiPanel";

type Props = {
  draftKey: string;
  initial?: { title: string; content: string; aiAssisted?: boolean };
  /** 이 시각 이전에 저장된 임시본은 무시 (수정 화면: 서버 updatedAt) */
  draftNotBefore?: number;
  /** 원고지 위쪽에 표시할 장 번호 등 */
  heading?: ReactNode;
  submitLabel: string;
  busy?: boolean;
  error?: string | null;
  /** 제목/본문 위에 추가로 넣을 입력 (새 소설 정보 등) */
  header?: ReactNode;
  /** 추가 입력이 유효한지 */
  extraValid?: boolean;
  /** AI 프롬프트 만들기 (없으면 패널을 숨김) */
  ai?: AiContext;
  onSubmit: (v: { title: string | null; content: string; isAiAssisted: boolean }) => Promise<boolean>;
  onCancel?: () => void;
};

export default function ChapterEditor({
  draftKey,
  initial = { title: "", content: "" },
  draftNotBefore,
  heading,
  submitLabel,
  busy,
  error,
  header,
  extraValid = true,
  ai,
  onSubmit,
  onCancel,
}: Props) {
  const draft = useDraft(draftKey, initial, draftNotBefore);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  /** 다듬기 범위: 실행 시점에 textarea의 선택 영역을 직접 읽는다 (포커스를 잃어도 유지됨) */
  const getSelection = () => {
    const el = textareaRef.current;
    return el ? { start: el.selectionStart, end: el.selectionEnd } : { start: 0, end: 0 };
  };
  const n = countChars(draft.content);
  const tooShort = n < CHAPTER_MIN_LENGTH;
  const tooLong = n > CHAPTER_MAX_LENGTH;
  const valid = !tooShort && !tooLong && extraValid;
  const dirty = draft.content !== initial.content || draft.title !== initial.title;

  // 저장 안 된 변경이 있으면 창 닫기 전에 확인 (임시저장은 되지만 실수 방지)
  useEffect(() => {
    if (!dirty || busy) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, busy]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    const ok = await onSubmit({
      title: draft.title.trim() || null,
      content: draft.content,
      isAiAssisted: draft.aiAssisted,
    });
    if (ok) draft.clear();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {draft.restored && (
        <p className="flex items-center justify-between gap-3 rounded border border-gold-400/30 bg-gold-400/10 px-3 py-2 text-sm text-gold-200">
          임시저장된 글을 불러왔어요.
          <button type="button" className="link-gold shrink-0" onClick={draft.reset}>
            처음부터 쓰기
          </button>
        </p>
      )}

      {ai && (
        <AiPanel
          ctx={ai}
          content={draft.content}
          getSelection={getSelection}
          onAiUsed={() => draft.setAiAssisted(true)}
        />
      )}

      <Paper className="space-y-5">
        {header}
        {heading && <p className="text-center font-serif text-sm tracking-[0.2em] text-ink-faint">{heading}</p>}
        <input
          value={draft.title}
          onChange={(e) => draft.setTitle(e.target.value)}
          maxLength={CHAPTER_TITLE_MAX}
          placeholder="장 제목 (선택)"
          aria-label="장 제목"
          className="w-full border-0 border-b border-leather-500/25 bg-transparent pb-2 text-center font-serif text-xl font-bold text-ink placeholder:font-normal placeholder:text-ink-faint/70 focus:border-gold-500 focus:outline-none focus-visible:outline-none"
        />
        <div className="ornament" aria-hidden>
          ❦
        </div>
        <textarea
          value={draft.content}
          onChange={(e) => draft.setContent(e.target.value)}
          ref={textareaRef}
          aria-label="본문"
          placeholder={`이야기를 이어 써 주세요.\n공백 포함 ${CHAPTER_MIN_LENGTH.toLocaleString()}~${CHAPTER_MAX_LENGTH.toLocaleString()}자, 빈 줄로 단락을 나눌 수 있어요.`}
          className="chapter-body block min-h-[60vh] w-full resize-y border-0 bg-transparent p-0 text-left placeholder:text-ink-faint/70 focus:outline-none focus-visible:outline-none"
        />
      </Paper>

      <LengthMeter n={n} />
      <div className="flex items-center justify-end text-xs text-paper-400/80">
        {draft.savedAt ? `임시저장됨 · ${new Date(draft.savedAt).toLocaleTimeString("ko")}` : "입력하면 이 기기에 임시저장돼요"}
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 rounded border border-gold-400/15 px-3 py-2.5 text-sm text-paper-200">
        <input
          type="checkbox"
          checked={draft.aiAssisted}
          onChange={(e) => draft.setAiAssisted(e.target.checked)}
          className="mt-0.5 size-4 accent-[#c9a227]"
        />
        <span className="flex-1">
          AI 도움을 받아 쓴 장이에요
          <span className="mt-0.5 block text-xs text-paper-400">
            AI가 쓴 초안이나 다듬은 문장을 썼다면 체크해 주세요. 본문 옆에 <AiBadge onDark /> 표시가 붙어요.
          </span>
        </span>
      </label>

      {error && (
        <p role="alert" className="rounded border border-danger/50 bg-danger/15 px-3 py-2 text-sm text-[#f0b4a8]">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-ghost">
            취소
          </button>
        )}
        <button disabled={!valid || busy} className="btn btn-primary flex-1">
          {busy ? "등록하는 중…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

/** 글자 수 + 분량 막대 (최소선 표시) */
function LengthMeter({ n }: { n: number }) {
  const tooShort = n < CHAPTER_MIN_LENGTH;
  const tooLong = n > CHAPTER_MAX_LENGTH;
  const pct = Math.min(100, (n / CHAPTER_MAX_LENGTH) * 100);
  const minPct = (CHAPTER_MIN_LENGTH / CHAPTER_MAX_LENGTH) * 100;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-sm" aria-live="polite">
        <span className={tooLong ? "text-[#f0a090]" : tooShort ? "text-paper-300" : "text-gold-300"}>
          <strong className="font-serif text-base">{n.toLocaleString()}</strong>자
          {tooShort && <span className="text-paper-400"> · {(CHAPTER_MIN_LENGTH - n).toLocaleString()}자 더 필요해요</span>}
          {tooLong && <span> · {(n - CHAPTER_MAX_LENGTH).toLocaleString()}자 넘었어요</span>}
          {!tooShort && !tooLong && <span className="text-paper-400"> · 등록할 수 있어요</span>}
        </span>
        <span className="text-xs text-paper-400/80">
          {CHAPTER_MIN_LENGTH.toLocaleString()}~{CHAPTER_MAX_LENGTH.toLocaleString()}자
        </span>
      </div>
      <div className="relative h-1 rounded-full bg-night-700" aria-hidden>
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${
            tooLong ? "bg-[#c0533f]" : tooShort ? "bg-paper-400/60" : "bg-gold-400"
          }`}
          style={{ width: `${tooLong ? 100 : pct}%` }}
        />
        <div className="absolute -top-1 h-3 w-px bg-gold-300/70" style={{ left: `${minPct}%` }} />
      </div>
    </div>
  );
}
