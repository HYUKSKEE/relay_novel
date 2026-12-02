import type { ChapterView } from "@shared/api-types";
import { chapterName, nickname } from "../lib/format";
import ChapterBody from "./ChapterBody";

/**
 * 쓰기 화면 옆에 띄우는 앞 이야기.
 * - 지금까지의 흐름: 경로상의 장 목록 (6단계에서 AI 요약으로 대체 예정)
 * - 직전 장 원문
 */
export default function WriteContext({ data }: { data: ChapterView }) {
  const earlier = data.path.slice(0, -1);
  const inner = (
    <div className="space-y-5">
      {earlier.length > 0 && (
        <section>
          <h3 className="mb-1 text-sm font-semibold">지금까지의 흐름</h3>
          <ol className="space-y-0.5 text-sm text-neutral-600">
            {earlier.map((p) => (
              <li key={p.id}>
                {chapterName(p)} <span className="text-neutral-400">— {nickname(p.authorNickname)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section>
        <h3 className="mb-2 text-sm font-semibold">
          직전 장 · {chapterName(data.chapter)}{" "}
          <span className="font-normal text-neutral-500">— {nickname(data.chapter.author.nickname)}</span>
        </h3>
        <div className="text-[15px]">
          <ChapterBody content={data.chapter.content} />
        </div>
      </section>
    </div>
  );

  return (
    <>
      {/* 모바일: 접이식 */}
      <details className="rounded border p-3 lg:hidden">
        <summary className="cursor-pointer text-sm font-semibold">앞 이야기 보기</summary>
        <div className="mt-3 max-h-[60vh] overflow-y-auto">{inner}</div>
      </details>
      {/* 데스크톱: 옆에 고정 */}
      <aside className="hidden lg:sticky lg:top-4 lg:block lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:rounded lg:border lg:p-4">
        {inner}
      </aside>
    </>
  );
}
