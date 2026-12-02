export const chapterLabel = (depth: number) => `${depth + 1}장`;

/** "3장 · 제목" 또는 제목이 없으면 "3장" */
export const chapterName = (c: { depth: number; title: string | null }) =>
  c.title ? `${chapterLabel(c.depth)} · ${c.title}` : chapterLabel(c.depth);

const rtf = new Intl.RelativeTimeFormat("ko", { numeric: "auto" });
export function timeAgo(ms: number): string {
  const diff = (ms - Date.now()) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, sec] of units) {
    if (Math.abs(diff) >= sec) return rtf.format(Math.round(diff / sec), unit);
  }
  return "방금 전";
}

export const nickname = (n: string | null | undefined) => n ?? "이름 없는 작가";
