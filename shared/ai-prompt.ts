/**
 * 각자 쓰는 AI(ChatGPT·Claude·Gemini 등)에 붙여 넣을 프롬프트를 만든다. 순수 함수.
 * 서비스는 AI를 직접 호출하지 않는다.
 */
import { CHAPTER_MAX_LENGTH, CHAPTER_MIN_LENGTH, GENRE_LABELS, type AiMode, type Genre } from "./constants";

export type PromptNovel = { title: string; genre: Genre; synopsis?: string | null };
export type PromptChapter = { depth: number; title: string | null; authorNickname?: string | null; content: string };

/** 최근 몇 장은 항상 원문 그대로 */
export const RECENT_FULL = 3;
/** 그보다 앞 장들의 원문 총량이 이보다 많으면 앞부분 발췌로 줄인다 (채팅 AI 입력 한도 고려) */
export const EARLIER_BUDGET = 30_000;
export const EXCERPT_LENGTH = 400;

export type PromptInput = {
  mode: AiMode;
  novel: PromptNovel;
  /** 루트 → 새 장의 부모까지. 새 소설 첫 장이면 빈 배열 */
  chapters: PromptChapter[];
  direction?: string;
  /** 다듬기: 다듬을 부분 */
  passage?: string;
  /** 아이디어: 지금까지 쓴 초고 */
  currentText?: string;
};

const chapterHeading = (c: PromptChapter) => `[제${c.depth + 1}장${c.title ? ` 「${c.title}」` : ""}]`;

/** 앞 장들: 분량이 많으면 각 장의 앞부분만 발췌 */
export function arrangeChapters(chapters: PromptChapter[]) {
  const cut = Math.max(0, chapters.length - RECENT_FULL);
  const earlier = chapters.slice(0, cut);
  const recent = chapters.slice(cut);
  const earlierTotal = earlier.reduce((n, c) => n + c.content.length, 0);
  const excerpted = earlierTotal > EARLIER_BUDGET;
  return { earlier, recent, excerpted };
}

function storySection(novel: PromptNovel, chapters: PromptChapter[]) {
  const lines = [
    "## 소설 정보",
    `- 제목: ${novel.title}`,
    `- 장르: ${GENRE_LABELS[novel.genre]}`,
    ...(novel.synopsis ? [`- 한 줄 소개: ${novel.synopsis}`] : []),
  ];
  if (chapters.length === 0) return lines.join("\n");

  const { earlier, recent, excerpted } = arrangeChapters(chapters);
  if (earlier.length) {
    lines.push(
      "",
      excerpted
        ? `## 앞부분 (제1장~제${earlier.length}장, 분량이 많아 각 장의 첫 부분만 발췌)`
        : `## 앞부분 (제1장~제${earlier.length}장)`,
    );
    for (const c of earlier) {
      const body = excerpted ? `${c.content.slice(0, EXCERPT_LENGTH).trim()} …(중략)` : c.content;
      lines.push("", chapterHeading(c), body);
    }
  }
  lines.push("", `## 최근 장 (원문)`);
  for (const c of recent) lines.push("", chapterHeading(c), c.content);
  return lines.join("\n");
}

const RULES = `## 지켜 주세요
- 앞 장들의 인물 이름·성격·관계, 설정, 시점(1인칭/3인칭), 시제, 문체와 어조를 그대로 유지합니다.
- 앞에서 일어난 일과 모순되지 않게, 이미 일어난 일을 다시 요약하지 말고 이야기를 앞으로 진행합니다.
- 결과물만 출력합니다. 인사말, 설명, 제목, 마크다운 기호를 붙이지 않습니다.`;

export function buildPrompt(input: PromptInput): string {
  const { mode, novel, chapters, direction, passage, currentText } = input;
  const nextNo = chapters.length + 1;
  const dir = direction?.trim();
  const intro =
    "여러 작가가 한 장씩 이어 쓰는 한국어 릴레이 소설입니다. 아래 소설 자료를 읽고 요청에 답해 주세요.";

  let task: string;
  if (mode === "draft") {
    task = [
      "## 요청",
      chapters.length === 0
        ? "이 소설의 첫 장(제1장) 본문을 써 주세요. 다른 작가들이 이어 쓰고 싶어지도록 인물과 상황을 세우고, 다음 장으로 이어질 여지를 남겨 주세요."
        : `위 이야기에 바로 이어지는 제${nextNo}장 본문을 써 주세요. 직전 장이 끝난 지점에서 시작합니다.`,
      ...(dir ? [`- 원하는 방향: ${dir}`] : []),
      `- 분량: 공백 포함 1,800~2,500자 (반드시 ${CHAPTER_MIN_LENGTH.toLocaleString()}자 이상 ${CHAPTER_MAX_LENGTH.toLocaleString()}자 이하)`,
      "- 단락은 빈 줄로 나누고, 장 제목 없이 본문만 써 주세요.",
    ].join("\n");
  } else if (mode === "polish") {
    task = [
      "## 다듬을 글",
      `제${nextNo}장으로 쓰고 있는 글의 일부입니다.`,
      "",
      "\"\"\"",
      (passage ?? "").trim(),
      "\"\"\"",
      "",
      "## 요청",
      "위 글의 사건·내용·의미는 그대로 두고 문장만 다듬어 주세요: 어색한 표현, 맞춤법과 띄어쓰기, 문장의 리듬, 묘사의 구체성.",
      ...(dir ? [`- 다듬는 방향: ${dir}`] : []),
      "- 분량은 원문과 비슷하게, 단락 구분은 원문을 따라 주세요. 다듬은 글만 출력해 주세요.",
    ].join("\n");
  } else {
    task = [
      ...(currentText?.trim()
        ? ["## 지금까지 쓴 초고", `제${nextNo}장으로 쓰던 글입니다.`, "", "\"\"\"", currentText.trim(), "\"\"\"", ""]
        : []),
      "## 요청",
      `제${nextNo}장에서 이어질 수 있는, 서로 확연히 다른 전개 아이디어 3가지를 제안해 주세요.`,
      ...(dir ? [`- 참고할 방향: ${dir}`] : []),
      "- 각 아이디어는 '1) ', '2) ', '3) '으로 시작하는 한 단락으로, 첫 문장은 전개의 핵심을 한 줄로, 이어서 1~2문장으로 어떤 장면이 펼쳐지는지 적어 주세요.",
    ].join("\n");
  }

  const rules = mode === "ideas" ? RULES.split("\n").slice(0, 3).join("\n") : RULES;
  return [intro, storySection(novel, chapters), rules, task].join("\n\n");
}
