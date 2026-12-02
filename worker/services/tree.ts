/**
 * 장 트리에서 "기본 가지"를 고르는 순수 함수들.
 * 기본 가지 = 좋아요 합이 가장 큰 경로 → 동점이면 가장 긴 경로 → 그래도 같으면 먼저 쓰인 쪽.
 */
export type TreeNode = {
  id: string;
  parentId: string | null;
  depth: number;
  likeCount: number;
  createdAt: number; // ms
};

export function childrenIndex<T extends TreeNode>(nodes: T[]): Map<string | null, T[]> {
  const map = new Map<string | null, T[]>();
  for (const n of nodes) {
    const list = map.get(n.parentId);
    if (list) list.push(n);
    else map.set(n.parentId, [n]);
  }
  return map;
}

/** startId 아래(자신 포함)에서 기본 가지의 끝 장(leaf)을 찾는다. 반복문으로 깊은 트리에도 안전. */
export function bestLeafFrom<T extends TreeNode>(nodes: T[], startId: string): T | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const start = byId.get(startId);
  if (!start) return null;
  const children = childrenIndex(nodes);

  let best: { node: T; score: number } | null = null;
  const stack: { node: T; score: number }[] = [{ node: start, score: start.likeCount }];
  while (stack.length) {
    const cur = stack.pop()!;
    const kids = children.get(cur.node.id);
    if (!kids?.length) {
      if (!best || isBetter(cur, best)) best = cur;
      continue;
    }
    for (const k of kids) stack.push({ node: k, score: cur.score + k.likeCount });
  }
  return best?.node ?? null;
}

function isBetter<T extends TreeNode>(a: { node: T; score: number }, b: { node: T; score: number }) {
  if (a.score !== b.score) return a.score > b.score;
  if (a.node.depth !== b.node.depth) return a.node.depth > b.node.depth;
  if (a.node.createdAt !== b.node.createdAt) return a.node.createdAt < b.node.createdAt;
  return a.node.id < b.node.id;
}

/** 루트부터 leafId까지의 노드 목록 */
export function pathTo<T extends TreeNode>(nodes: T[], leafId: string): T[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const path: T[] = [];
  let cur = byId.get(leafId);
  while (cur) {
    path.push(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return path.reverse();
}

/** 소설 전체의 기본 가지 (루트 → leaf) */
export function defaultBranch<T extends TreeNode>(nodes: T[]): T[] {
  const root = nodes.find((n) => n.parentId === null);
  if (!root) return [];
  const leaf = bestLeafFrom(nodes, root.id);
  return leaf ? pathTo(nodes, leaf.id) : [root];
}

/** chapterId에서 기본 가지를 따라갈 때의 다음 장 (자식이 없으면 null) */
export function defaultNextChild<T extends TreeNode>(nodes: T[], chapterId: string): T | null {
  const leaf = bestLeafFrom(nodes, chapterId);
  if (!leaf || leaf.id === chapterId) return null;
  const path = pathTo(nodes, leaf.id);
  const idx = path.findIndex((n) => n.id === chapterId);
  return path[idx + 1] ?? null;
}
