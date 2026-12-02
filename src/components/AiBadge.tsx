/** AI 도움을 받아 쓴 장 표시. 도장처럼 작게. */
export default function AiBadge({ onDark = false }: { onDark?: boolean }) {
  return (
    <span
      title="AI의 도움을 받아 쓴 장입니다"
      className={`inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-[3px] font-sans text-[10.5px] leading-none font-semibold tracking-wide ${
        onDark ? "border-gold-400/50 text-gold-300" : "border-leather-500/50 text-leather-600"
      }`}
    >
      <span aria-hidden>✦</span>AI 도움
    </span>
  );
}
