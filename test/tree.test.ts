import { describe, expect, it } from "vitest";
import { defaultBranch, defaultNextChild, pathTo, type TreeNode } from "../worker/services/tree";

/** "id<parent" 형식으로 간단히 트리 만들기. likes/createdAt은 개별 지정 */
function tree(spec: Record<string, { parent: string | null; likes?: number; at?: number }>): TreeNode[] {
  const depthOf = (id: string): number => (spec[id].parent ? depthOf(spec[id].parent!) + 1 : 0);
  return Object.entries(spec).map(([id, s], i) => ({
    id,
    parentId: s.parent,
    depth: depthOf(id),
    likeCount: s.likes ?? 0,
    createdAt: s.at ?? i,
  }));
}
const ids = (ns: TreeNode[]) => ns.map((n) => n.id);

//        r
//      /   \
//     a     b
//     |     |
//     a1    b1
//     |
//     a2
const base = {
  r: { parent: null },
  a: { parent: "r" },
  b: { parent: "r" },
  a1: { parent: "a" },
  b1: { parent: "b" },
  a2: { parent: "a1" },
};

describe("기본 가지 선택", () => {
  it("좋아요가 없으면 가장 긴 경로", () => {
    expect(ids(defaultBranch(tree(base)))).toEqual(["r", "a", "a1", "a2"]);
  });

  it("좋아요 합이 큰 경로가 길이보다 우선", () => {
    const t = tree({ ...base, b1: { parent: "b", likes: 1 } });
    expect(ids(defaultBranch(t))).toEqual(["r", "b", "b1"]);
  });

  it("경로 중간 장의 좋아요도 합산", () => {
    const t = tree({ ...base, b: { parent: "r", likes: 2 }, a2: { parent: "a1", likes: 1 } });
    expect(ids(defaultBranch(t))).toEqual(["r", "b", "b1"]);
  });

  it("좋아요·길이가 같으면 먼저 쓰인 쪽", () => {
    const t = tree({
      r: { parent: null, at: 0 },
      late: { parent: "r", at: 20 },
      early: { parent: "r", at: 10 },
    });
    expect(ids(defaultBranch(t))).toEqual(["r", "early"]);
  });

  it("장이 루트 하나뿐이면 루트만", () => {
    expect(ids(defaultBranch(tree({ r: { parent: null } })))).toEqual(["r"]);
  });

  it("깊은 트리(5,000장)에서도 스택 오버플로 없음", () => {
    const nodes: TreeNode[] = Array.from({ length: 5000 }, (_, i) => ({
      id: `c${i}`,
      parentId: i === 0 ? null : `c${i - 1}`,
      depth: i,
      likeCount: 0,
      createdAt: i,
    }));
    expect(defaultBranch(nodes)).toHaveLength(5000);
  });
});

describe("다음 장 / 경로", () => {
  it("중간 장에서 다음 장은 그 아래 기본 가지를 따른다", () => {
    const t = tree({ ...base, b1: { parent: "b", likes: 5 } });
    expect(defaultNextChild(t, "r")?.id).toBe("b");
    expect(defaultNextChild(t, "a")?.id).toBe("a1"); // a 아래에서는 a1뿐
  });

  it("마지막 장이면 다음 장 없음", () => {
    expect(defaultNextChild(tree(base), "a2")).toBeNull();
  });

  it("pathTo는 루트부터 순서대로", () => {
    expect(ids(pathTo(tree(base), "a2"))).toEqual(["r", "a", "a1", "a2"]);
  });
});
