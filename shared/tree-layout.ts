/**
 * 가지 지도 배치 (순수 함수).
 * - 열(col) = 장 번호(depth), 행(row) = 끝 장(leaf)마다 한 줄
 * - 형제 순서: 기본 가지 → 좋아요 많은 순 → 먼저 쓴 순
 * - 부모는 첫째 자식과 같은 행 → 기본 가지가 곧은 "줄기"가 되고, 다른 가지는 아래로 갈라진다
 */
export type LayoutInput = {
  id: string;
  parentId: string | null;
  depth: number;
  likeCount: number;
  createdAt: number;
};

export type LayoutNode<T extends LayoutInput> = T & {
  col: number;
  row: number;
  /** 이 장 아래의 끝 장 수 (가지 굵기) */
  leaves: number;
  onDefault: boolean;
  isLeaf: boolean;
};

export function layoutTree<T extends LayoutInput>(
  nodes: T[],
  defaultIds: string[],
): { nodes: LayoutNode<T>[]; rows: number; cols: number } {
  const onDefault = new Set(defaultIds);
  const children = new Map<string, T[]>();
  let root: T | undefined;
  for (const n of nodes) {
    if (n.parentId === null) root = n;
    else {
      const list = children.get(n.parentId);
      if (list) list.push(n);
      else children.set(n.parentId, [n]);
    }
  }
  if (!root) return { nodes: [], rows: 0, cols: 0 };

  const order = (a: T, b: T) =>
    Number(onDefault.has(b.id)) - Number(onDefault.has(a.id)) ||
    b.likeCount - a.likeCount ||
    a.createdAt - b.createdAt ||
    (a.id < b.id ? -1 : 1);
  for (const list of children.values()) list.sort(order);

  // 전위 순회로 끝 장에 행 번호를 매긴다 (반복문: 깊은 트리 안전)
  const pre: T[] = [];
  const stack: T[] = [root];
  while (stack.length) {
    const n = stack.pop()!;
    pre.push(n);
    const kids = children.get(n.id);
    if (kids) for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  }

  const row = new Map<string, number>();
  const leaves = new Map<string, number>();
  let nextRow = 0;
  for (const n of pre) if (!children.has(n.id)) row.set(n.id, nextRow++);
  // 역순(자식이 부모보다 먼저)으로 부모 행·끝 장 수 계산
  for (let i = pre.length - 1; i >= 0; i--) {
    const n = pre[i];
    const kids = children.get(n.id);
    if (!kids) {
      leaves.set(n.id, 1);
      continue;
    }
    row.set(n.id, row.get(kids[0].id)!);
    leaves.set(n.id, kids.reduce((s, k) => s + leaves.get(k.id)!, 0));
  }

  const out = pre.map((n) => ({
    ...n,
    col: n.depth,
    row: row.get(n.id)!,
    leaves: leaves.get(n.id)!,
    onDefault: onDefault.has(n.id),
    isLeaf: !children.has(n.id),
  }));
  return { nodes: out, rows: nextRow, cols: Math.max(...out.map((n) => n.col)) + 1 };
}

/** 루트 → id 경로의 id 집합 */
export function pathIds<T extends { id: string; parentId: string | null }>(nodes: T[], id: string | null): Set<string> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = new Set<string>();
  let cur = id ? byId.get(id) : undefined;
  while (cur) {
    out.add(cur.id);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return out;
}
