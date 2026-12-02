import { useEffect, useRef, useState } from "react";

export type Draft = { title: string; content: string; aiAssisted?: boolean; savedAt: number };

const PREFIX = "draft:";

function read(key: string): Draft | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

/**
 * localStorage 임시저장. 입력이 멈추고 0.5초 뒤 저장.
 * 처음 열 때 저장본이 있으면 그것으로 시작한다 (initial보다 우선, 단 notBefore 이후 저장본만).
 */
export function useDraft(
  key: string,
  initial: { title: string; content: string; aiAssisted?: boolean },
  notBefore = 0,
) {
  const [restored] = useState(() => {
    const d = read(key);
    return d && d.savedAt > notBefore && (d.content || d.title) ? d : null;
  });
  const [title, setTitle] = useState(restored?.title ?? initial.title);
  const [content, setContent] = useState(restored?.content ?? initial.content);
  /** AI 결과를 에디터에 넣은 적이 있는지 (등록 시 is_ai_assisted) */
  const [aiAssisted, setAiAssisted] = useState(restored?.aiAssisted ?? initial.aiAssisted ?? false);
  const [savedAt, setSavedAt] = useState<number | null>(restored?.savedAt ?? null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      if (!title && !content) {
        localStorage.removeItem(PREFIX + key);
        setSavedAt(null);
        return;
      }
      const now = Date.now();
      localStorage.setItem(PREFIX + key, JSON.stringify({ title, content, aiAssisted, savedAt: now }));
      setSavedAt(now);
    }, 500);
    return () => clearTimeout(t);
  }, [key, title, content, aiAssisted]);

  return {
    title,
    setTitle,
    content,
    setContent,
    aiAssisted,
    setAiAssisted,
    savedAt,
    restored: Boolean(restored),
    /** 등록 성공 후 호출 */
    clear: () => localStorage.removeItem(PREFIX + key),
    /** 저장본 버리고 처음 상태로 */
    reset: () => {
      localStorage.removeItem(PREFIX + key);
      setTitle(initial.title);
      setContent(initial.content);
      setAiAssisted(initial.aiAssisted ?? false);
      setSavedAt(null);
    },
  };
}
