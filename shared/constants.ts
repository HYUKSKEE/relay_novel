// 클라이언트와 서버가 함께 쓰는 규칙 상수

/** 한 장의 분량 (공백 포함 글자 수) */
export const CHAPTER_MIN_LENGTH = 1000;
export const CHAPTER_MAX_LENGTH = 3000;

/** AI에게 주는 한 줄 방향 */
export const AI_DIRECTION_MAX = 200;

export const AI_MODES = ["draft", "polish", "ideas"] as const;
export type AiMode = (typeof AI_MODES)[number];

export const GENRES = [
  "fantasy",
  "romance",
  "mystery",
  "sf",
  "martial",
  "horror",
  "slice-of-life",
  "etc",
] as const;
export type Genre = (typeof GENRES)[number];

export const GENRE_LABELS: Record<Genre, string> = {
  fantasy: "판타지",
  romance: "로맨스",
  mystery: "미스터리",
  sf: "SF",
  martial: "무협",
  horror: "호러",
  "slice-of-life": "일상",
  etc: "기타",
};

export const NOTIFICATION_TYPES = [
  "continued", // 내 장 뒤에 누군가 이어 씀
  "branched", // 내 장에서 새 가지가 갈라짐 (내 장에 이미 자식이 있었던 경우)
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
