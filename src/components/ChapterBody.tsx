/** 본문: 줄바꿈 기준 단락, 빈 줄은 단락 사이 여백. 첫 줄 들여쓰기. */
export default function ChapterBody({ content }: { content: string }) {
  const paragraphs = content.split("\n");
  return (
    <div className="chapter-body">
      {paragraphs.map((p, i) => (p.trim() ? <p key={i}>{p}</p> : <br key={i} />))}
    </div>
  );
}
