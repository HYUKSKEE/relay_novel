import type { Genre } from "@shared/constants";

/** 장르별 가죽 표지 색 */
export const COVER_COLORS: Record<Genre, string> = {
  fantasy: "#3d2b4d",
  romance: "#6e2a31",
  mystery: "#20303c",
  sf: "#1d3b3d",
  martial: "#54401c",
  horror: "#2b1c1c",
  "slice-of-life": "#3c4a2c",
  etc: "#5a3716",
};
