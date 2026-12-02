/** 줄바꿈을 \n으로 통일하고 앞뒤 공백 제거. 저장 전 반드시 거친다. */
export function normalizeContent(content: string): string {
  return content.replace(/\r\n?/g, "\n").trim();
}

/**
 * 공백 포함 글자 수. 이모지/결합문자도 사람이 보는 1글자로 세기 위해
 * UTF-16 길이(string.length) 대신 코드 포인트 단위로 센다.
 */
export function countChars(content: string): number {
  let n = 0;
  for (const _ of normalizeContent(content)) n++;
  return n;
}
