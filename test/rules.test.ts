import { describe, expect, it } from "vitest";
import {
  assertCanModify,
  assertNotConsecutive,
  assertParentInNovel,
  nextDepth,
  notificationTypeFor,
  validateContent,
} from "../worker/services/rules";
import { ServiceError } from "../worker/services/errors";
import { countChars } from "../shared/text";
import { text } from "./helpers";

function codeOf(fn: () => unknown) {
  try {
    fn();
  } catch (e) {
    if (e instanceof ServiceError) return `${e.status} ${e.code}`;
    throw e;
  }
  return "ok";
}

describe("규칙 1: 분량 1,000~3,000자 (공백 포함)", () => {
  it.each([
    [999, "400 CONTENT_LENGTH"],
    [1000, "ok"],
    [3000, "ok"],
    [3001, "400 CONTENT_LENGTH"],
  ])("%i자 → %s", (n, expected) => {
    expect(codeOf(() => validateContent(text(n)))).toBe(expected);
  });

  it("공백도 글자 수에 포함한다", () => {
    const s = "가 ".repeat(500); // 1000자 (끝 공백은 trim되어 999자)
    expect(countChars(s)).toBe(999);
    expect(countChars("가 ".repeat(500) + "가")).toBe(1001);
  });

  it("앞뒤 공백·빈 줄만으로 분량을 채울 수 없다", () => {
    const s = "\n".repeat(500) + text(999) + " ".repeat(500);
    expect(codeOf(() => validateContent(s))).toBe("400 CONTENT_LENGTH");
  });

  it("CRLF는 LF로 통일해서 센다", () => {
    const s = text(998) + "\r\n" + "가";
    expect(validateContent(s)).toBe(text(998) + "\n가");
    expect(countChars(s)).toBe(1000);
  });

  it("이모지는 1글자로 센다", () => {
    expect(countChars("😀".repeat(1000))).toBe(1000);
    expect(codeOf(() => validateContent("😀".repeat(1000)))).toBe("ok");
  });
});

describe("부모 장 검증", () => {
  const parent = { id: "p", novelId: "n1", authorId: "a", depth: 3 };

  it("부모 장이 없으면 404", () => {
    expect(codeOf(() => assertParentInNovel(null, "n1"))).toBe("404 PARENT_NOT_FOUND");
  });
  it("부모가 다른 소설의 장이면 400", () => {
    expect(codeOf(() => assertParentInNovel(parent, "n2"))).toBe("400 PARENT_NOVEL_MISMATCH");
  });
  it("같은 소설이면 통과", () => {
    expect(codeOf(() => assertParentInNovel(parent, "n1"))).toBe("ok");
  });
  it("depth = 부모.depth + 1", () => {
    expect(nextDepth(parent)).toBe(4);
    expect(nextDepth({ depth: 0 })).toBe(1);
  });
});

describe("규칙 2: 연속 작성 금지", () => {
  it("부모 작가와 같은 사람이면 403", () => {
    expect(codeOf(() => assertNotConsecutive({ authorId: "a" }, "a"))).toBe("403 CONSECUTIVE_AUTHOR");
  });
  it("다른 사람이면 통과", () => {
    expect(codeOf(() => assertNotConsecutive({ authorId: "a" }, "b"))).toBe("ok");
  });
});

describe("규칙 5: 자식이 없을 때만 본인이 수정·삭제", () => {
  it("남의 글이면 403", () => {
    expect(codeOf(() => assertCanModify({ authorId: "a" }, "b", 0))).toBe("403 NOT_AUTHOR");
  });
  it("남의 글이면 자식 유무와 상관없이 403 (자식 정보 노출 안 함)", () => {
    expect(codeOf(() => assertCanModify({ authorId: "a" }, "b", 2))).toBe("403 NOT_AUTHOR");
  });
  it("자식이 있으면 409 (고정)", () => {
    expect(codeOf(() => assertCanModify({ authorId: "a" }, "a", 1))).toBe("409 CHAPTER_LOCKED");
  });
  it("본인 글 + 자식 없음이면 통과", () => {
    expect(codeOf(() => assertCanModify({ authorId: "a" }, "a", 0))).toBe("ok");
  });
});

describe("알림 종류", () => {
  it("부모에 첫 자식이면 continued, 이미 자식이 있었으면 branched", () => {
    expect(notificationTypeFor(0)).toBe("continued");
    expect(notificationTypeFor(1)).toBe("branched");
  });
});
