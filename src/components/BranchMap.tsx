import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import type { NovelTree, TreeNodeDTO } from "@shared/api-types";
import { layoutTree, pathIds, type LayoutNode } from "@shared/tree-layout";
import { chapterLabel, nickname } from "../lib/format";

/** 칸 간격 */
const DX = 78;
const DY = 46;
const PAD_X = 30;
const PAD_TOP = 40;
const PAD_BOTTOM = 26;

const COLOR = {
  branch: "#8b5a2b",
  trunk: "#a8861d",
  focus: "#c9a227",
  node: "#f3e9d7",
  leaf: "#6f6a2c",
};

type Node = LayoutNode<TreeNodeDTO>;

const px = (n: Node) => PAD_X + n.col * DX;
const py = (n: Node) => PAD_TOP + n.row * DY;
/** 아래 끝 장이 많을수록 굵은 가지 */
const strokeFor = (n: Node) => Math.min(7.5, 1.6 + 1.5 * Math.log2(n.leaves + 0.5));

function edgePath(p: Node, c: Node) {
  const [x1, y1, x2, y2] = [px(p), py(p), px(c), py(c)];
  if (y1 === y2) return `M${x1},${y1} L${x2},${y2}`;
  // 줄기에서 휘어져 내려가는 가지
  return `M${x1},${y1} C${x1 + DX * 0.55},${y1} ${x2 - DX * 0.65},${y2} ${x2},${y2}`;
}

/** 끝 장에 달린 잎 (오른쪽으로) */
const LEAF = "M0,0 C5,-7 14,-7 18,-1 C13,5 5,6 0,0 Z";
/** 결말로 정해진 장에 달린 꽃 (다섯 꽃잎) */
const BLOSSOM = Array.from({ length: 5 }, (_, i) => {
  const a = (i * 72 - 90) * (Math.PI / 180);
  const [x, y] = [Math.cos(a) * 4.2, Math.sin(a) * 4.2];
  return `M${x.toFixed(2)},${y.toFixed(2)} m-3.2,0 a3.2,3.2 0 1,0 6.4,0 a3.2,3.2 0 1,0 -6.4,0`;
}).join(" ");
const ENDING_COLOR = "#d98c6a";

export default function BranchMap({ tree, focusId }: { tree: NovelTree; focusId?: string | null }) {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);

  const { nodes, rows, cols } = useMemo(() => layoutTree(tree.nodes, tree.defaultBranchIds), [tree]);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const focusPath = useMemo(() => pathIds(tree.nodes, focusId ?? null), [tree.nodes, focusId]);

  const width = PAD_X * 2 + Math.max(0, cols - 1) * DX + 24;
  const height = PAD_TOP + Math.max(0, rows - 1) * DY + PAD_BOTTOM;

  // 강조할 장이 있으면 그 위치로 스크롤
  useEffect(() => {
    const el = scrollRef.current;
    const n = focusId ? byId.get(focusId) : undefined;
    if (!el || !n) return;
    el.scrollTo({ left: px(n) - el.clientWidth / 2, top: py(n) - el.clientHeight / 2 });
  }, [focusId, byId]);

  const hover = hoverId ? byId.get(hoverId) : undefined;
  const svgOffset = Math.max(0, ((scrollRef.current?.clientWidth ?? width) - width) / 2);
  const go = (id: string) => navigate(`/chapters/${id}`);

  // 굵은 가지가 아래에 깔리도록 그리는 순서: 일반 → 기본 가지 → 강조 경로
  const edges = nodes
    .filter((n) => n.parentId && byId.has(n.parentId))
    .map((n) => ({ child: n, parent: byId.get(n.parentId!)! }))
    .sort((a, b) => rank(a.child) - rank(b.child));
  function rank(n: Node) {
    return focusPath.has(n.id) ? 2 : n.onDefault ? 1 : 0;
  }

  // 열 머리글: 장이 많으면 5장마다
  const step = cols > 24 ? 5 : 1;
  const colLabels = Array.from({ length: cols }, (_, i) => i).filter((i) => i % step === 0 || i === cols - 1);

  return (
    <div className="space-y-3">
      <div
        ref={scrollRef}
        className="relative max-h-[70vh] overflow-auto overscroll-contain rounded-[3px]"
        onMouseLeave={() => setHoverId(null)}
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="tree"
          aria-label="가지 지도: 장을 고르면 그 장으로 이동합니다"
          className="mx-auto block"
        >
          {colLabels.map((i) => (
            <text
              key={i}
              x={PAD_X + i * DX}
              y={16}
              textAnchor="middle"
              className="fill-ink-faint font-serif text-[11px]"
            >
              {chapterLabel(i)}
            </text>
          ))}

          {edges.map(({ child, parent }) => {
            const inFocus = focusPath.has(child.id);
            return (
              <path
                key={child.id}
                d={edgePath(parent, child)}
                fill="none"
                stroke={inFocus ? COLOR.focus : child.onDefault ? COLOR.trunk : COLOR.branch}
                strokeOpacity={inFocus || child.onDefault ? 1 : 0.78}
                strokeWidth={strokeFor(child) + (inFocus ? 1.2 : 0)}
                strokeLinecap="round"
              />
            );
          })}

          {nodes.map((n) => {
            const x = px(n);
            const y = py(n);
            const inFocus = focusPath.has(n.id);
            const active = hoverId === n.id || focusId === n.id;
            const label = `${chapterLabel(n.depth)}${n.title ? ` ${n.title}` : ""}, ${nickname(n.authorNickname)}, 좋아요 ${n.likeCount}${n.isEnding ? ", 결말" : ""}`;
            return (
              <g
                key={n.id}
                role="treeitem"
                tabIndex={0}
                aria-label={label}
                aria-current={focusId === n.id ? "page" : undefined}
                className="cursor-pointer outline-none"
                onMouseEnter={() => setHoverId(n.id)}
                onFocus={() => setHoverId(n.id)}
                onBlur={() => setHoverId((h) => (h === n.id ? null : h))}
                onClick={() => go(n.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    go(n.id);
                  }
                }}
              >
                {/* 누르기 쉬운 투명 영역 */}
                <circle cx={x} cy={y} r={16} fill="transparent" />
                {n.isEnding && (
                  <g transform={`translate(${x + 17},${y - 3})`}>
                    <path d={BLOSSOM} fill={ENDING_COLOR} fillOpacity={0.9} />
                    <circle r={2.4} fill={COLOR.focus} />
                  </g>
                )}
                {n.isLeaf && !n.isEnding && (
                  <path
                    d={LEAF}
                    transform={`translate(${x + 5},${y}) rotate(${n.row % 2 ? 18 : -22})`}
                    fill={inFocus ? COLOR.focus : COLOR.leaf}
                    fillOpacity={0.85}
                  />
                )}
                {active && <circle cx={x} cy={y} r={11} fill="none" stroke={COLOR.focus} strokeWidth={2} />}
                <circle
                  cx={x}
                  cy={y}
                  r={n.parentId === null ? 8 : 6}
                  fill={inFocus ? COLOR.focus : n.onDefault ? COLOR.trunk : COLOR.node}
                  stroke={n.onDefault || inFocus ? "#6b5212" : COLOR.branch}
                  strokeWidth={1.5}
                />
              </g>
            );
          })}
        </svg>

        {hover && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-10 w-56 rounded border border-gold-400/40 bg-night-900/95 px-3 py-2 text-left shadow-lg"
            style={{
              // svg가 가운데 정렬될 수 있으므로 svg 기준 좌표에 svg의 위치를 더한다
              left: svgOffset + Math.min(px(hover) + 14, width - 230),
              top: py(hover) + 14,
            }}
          >
            <p className="font-serif text-sm font-bold text-paper-50">
              {chapterLabel(hover.depth)}
              {hover.title && <span className="font-normal text-paper-200"> · {hover.title}</span>}
            </p>
            <p className="mt-0.5 text-xs text-paper-400">
              {nickname(hover.authorNickname)} · ♥ {hover.likeCount}
              {hover.isAiAssisted && " · ✦ AI 도움"}
              {hover.isEnding ? " · ✿ 결말" : hover.isLeaf && " · 이 갈래의 끝"}
            </p>
          </div>
        )}
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft" aria-label="범례">
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-1 w-6 rounded" style={{ background: COLOR.trunk }} /> 대표 이야기
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-6 rounded" style={{ background: COLOR.branch }} /> 갈라진 이야기
        </li>
        {focusId && (
          <li className="flex items-center gap-1.5">
            <span className="inline-block h-1 w-6 rounded" style={{ background: COLOR.focus }} /> 읽던 장까지
          </li>
        )}
        <li className="flex items-center gap-1.5">
          <svg viewBox="-1 -8 20 16" className="h-3 w-4" aria-hidden>
            <path d={LEAF} fill={COLOR.leaf} />
          </svg>
          이야기의 끝 (이어 쓸 수 있어요)
        </li>
        {tree.nodes.some((n) => n.isEnding) && (
          <li className="flex items-center gap-1.5">
            <svg viewBox="-9 -9 18 18" className="h-3.5 w-3.5" aria-hidden>
              <path d={BLOSSOM} fill={ENDING_COLOR} />
              <circle r={2.4} fill={COLOR.focus} />
            </svg>
            결말
          </li>
        )}
      </ul>
    </div>
  );
}
