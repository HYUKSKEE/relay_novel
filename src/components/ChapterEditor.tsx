import { useEffect, type FormEvent, type ReactNode } from "react";
import { CHAPTER_MAX_LENGTH, CHAPTER_MIN_LENGTH } from "@shared/constants";
import { CHAPTER_TITLE_MAX } from "@shared/validation";
import { countChars } from "@shared/text";
import { useDraft } from "../lib/draft";

type Props = {
  draftKey: string;
  initial?: { title: string; content: string };
  /** 이 시각 이전에 저장된 임시본은 무시 (수정 화면: 서버 updatedAt) */
  draftNotBefore?: number;
  submitLabel: string;
  busy?: boolean;
  error?: string | null;
  /** 제목/본문 위에 추가로 넣을 입력 (새 소설 정보 등) */
  header?: ReactNode;
  /** 추가 입력이 유효한지 */
  extraValid?: boolean;
  onSubmit: (v: { title: string | null; content: string }) => Promise<boolean>;
  onCancel?: () => void;
};

export default function ChapterEditor({
  draftKey,
  initial = { title: "", content: "" },
  draftNotBefore,
  submitLabel,
  busy,
  error,
  header,
  extraValid = true,
  onSubmit,
  onCancel,
}: Props) {
  const draft = useDraft(draftKey, initial, draftNotBefore);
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
    const ok = await onSubmit({ title: draft.title.trim() || null, content: draft.content });
    if (ok) draft.clear();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {header}
      {draft.restored && (
        <p className="flex items-center justify-between rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
          임시저장된 글을 불러왔어요.
          <button type="button" className="underline" onClick={draft.reset}>
            처음부터 쓰기
          </button>
        </p>
      )}
      <input
        value={draft.title}
        onChange={(e) => draft.setTitle(e.target.value)}
        maxLength={CHAPTER_TITLE_MAX}
        placeholder="장 제목 (선택)"
        className="w-full rounded border px-3 py-2"
      />
      <textarea
        value={draft.content}
        onChange={(e) => draft.setContent(e.target.value)}
        placeholder={`이야기를 이어 써 주세요. 공백 포함 ${CHAPTER_MIN_LENGTH.toLocaleString()}~${CHAPTER_MAX_LENGTH.toLocaleString()}자.`}
        className="min-h-[60vh] w-full resize-y rounded border px-3 py-3 font-serif text-[17px] leading-8"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className={tooShort || tooLong ? "text-red-600" : "text-green-700"} aria-live="polite">
          {n.toLocaleString()}자
          <span className="text-neutral-500">
            {" "}
            / {CHAPTER_MIN_LENGTH.toLocaleString()}~{CHAPTER_MAX_LENGTH.toLocaleString()}자
          </span>
          {tooShort && ` · ${(CHAPTER_MIN_LENGTH - n).toLocaleString()}자 더 필요해요`}
          {tooLong && ` · ${(n - CHAPTER_MAX_LENGTH).toLocaleString()}자 넘었어요`}
        </span>
        <span className="text-neutral-500">
          {draft.savedAt ? `임시저장됨 ${new Date(draft.savedAt).toLocaleTimeString("ko")}` : ""}
        </span>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded border px-4 py-2">
            취소
          </button>
        )}
        <button
          disabled={!valid || busy}
          className="flex-1 rounded bg-black px-4 py-2 text-white disabled:opacity-40"
        >
          {busy ? "등록 중…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
