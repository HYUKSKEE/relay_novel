import type { ChapterView } from "@shared/api-types";
import { chapterLabel, chapterName, nickname } from "../lib/format";
import ChapterBody from "./ChapterBody";
import { ChevronDown } from "./Icons";

/**
 * 쓰기 화면 옆에 띄우는 앞 이야기.
 * - 지금까지의 흐름: 경로상의 장 목록 (앞 장 원문은 각 장을 눌러 읽을 수 있음)
 * - 직전 장 원문
 */
export default function WriteContext({ data }: { data: ChapterView }) {
  const earlier = data.path.slice(0, -1);

  const inner = (
    <div className="space-y-6">
      {earlier.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold tracking-[0.2em] text-leather-500">지금까지의 흐름</h3>
          <ol className="space-y-1 font-serif text-sm text-ink-soft">
            {earlier.map((p) => (
              <li key={p.id}>
                <a
                  href={`/chapters/${p.id}`}
                  target="_blank"
                  rel="noreferrer"
                  title="새 탭에서 이 장 읽기"
                  className="flex gap-2 rounded hover:bg-leather-500/[0.06]"
                >
                  <span className="w-9 shrink-0 text-ink-faint">{chapterLabel(p.depth)}</span>
                  <span className="min-w-0 truncate">{p.title ?? "제목 없음"}</span>
                  <span className="ml-auto shrink-0 font-sans text-xs text-ink-faint">{nickname(p.authorNickname)}</span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section>
        <h3 className="mb-1 text-xs font-semibold tracking-[0.2em] text-leather-500">직전 장</h3>
        <p className="mb-3 font-serif font-bold text-ink">
          {chapterName(data.chapter)}{" "}
          <span className="font-sans text-xs font-normal text-ink-faint">— {nickname(data.chapter.author.nickname)}</span>
        </p>
        <div className="[&_.chapter-body]:text-[15.5px] [&_.chapter-body]:leading-[1.85]">
          <ChapterBody content={data.chapter.content} />
        </div>
      </section>
    </div>
  );

  return (
    <>
      {/* 모바일: 접이식 */}
      <details className="paper paper-aged group -mx-4 px-5 py-4 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between font-serif font-bold text-ink">
          앞 이야기 보기
          <ChevronDown className="size-5 text-leather-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-4 max-h-[55vh] overflow-y-auto pr-1">{inner}</div>
      </details>
      {/* 데스크톱: 옆에 고정 */}
      <aside className="paper paper-aged hidden rounded-[3px] p-6 lg:sticky lg:top-6 lg:block lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
        {inner}
      </aside>
    </>
  );
}
