import { z } from "zod";

/** 닉네임: 2~12자, 한글/영문/숫자/밑줄 */
export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 12;
export const nicknameSchema = z
  .string()
  .trim()
  .min(NICKNAME_MIN, `닉네임은 ${NICKNAME_MIN}자 이상이어야 합니다.`)
  .max(NICKNAME_MAX, `닉네임은 ${NICKNAME_MAX}자 이하여야 합니다.`)
  .regex(/^[가-힣a-zA-Z0-9_]+$/, "닉네임은 한글, 영문, 숫자, 밑줄(_)만 쓸 수 있습니다.");

export const setNicknameBody = z.object({ nickname: nicknameSchema });
