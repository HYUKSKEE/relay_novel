import { Link, Navigate, useNavigate, useParams } from "react-router";
import { useChapter, useCreateChapter } from "../lib/queries";
import { chapterLabel } from "../lib/format";
import { ApiError } from "../lib/api";
import ChapterEditor from "../components/ChapterEditor";
import WriteContext from "../components/WriteContext";
import { ErrorView, Loading } from "../components/Status";

/** /chapters/:chapterId/write — 이 장 뒤에 이어쓰기 (자식이 있으면 가지치기) */
export default function WritePage() {
  const { chapterId: parentId = "" } = useParams();
  const { data, isPending, error } = useChapter(parentId);
  const navigate = useNavigate();
  const create = useCreateChapter(data?.novel.id ?? "");

  if (isPending) return <Loading />;
  if (error) return <ErrorView error={error} />;
  if (data.permissions.continueBlockedReason === "LOGIN_REQUIRED") {
    return <Navigate to={`/login?next=${encodeURIComponent(`/chapters/${parentId}/write`)}`} replace />;
  }

  const isBranch = data.chapter.childCount > 0;
  const blocked = data.permissions.continueBlockedReason === "CONSECUTIVE_AUTHOR";

  return (
    <div className="space-y-4 py-4">
      <header>
        <Link to={`/chapters/${parentId}`} className="text-sm text-neutral-500 hover:underline">
          ← 《{data.novel.title}》 {chapterLabel(data.chapter.depth)}으로 돌아가기
        </Link>
        <h1 className="mt-1 text-xl font-bold">
          {chapterLabel(data.chapter.depth + 1)} {isBranch ? "새 갈래 쓰기" : "이어 쓰기"}
        </h1>
        {isBranch && (
          <p className="text-sm text-neutral-600">
            이 장 뒤에는 이미 {data.chapter.childCount}개의 이야기가 있어요. 새 갈래로 다른 전개를 시작합니다.
          </p>
        )}
      </header>

      {blocked ? (
        <p className="rounded bg-neutral-100 p-4 text-center">
          내가 쓴 장 바로 뒤는 다른 작가가 이어 쓸 차례예요.
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
          <WriteContext data={data} />
          <ChapterEditor
            draftKey={`continue:${parentId}`}
            submitLabel="등록하기"
            busy={create.isPending}
            error={create.error instanceof ApiError ? create.error.message : create.error ? "등록하지 못했어요." : null}
            onSubmit={async ({ title, content }) => {
              try {
                const r = await create.mutateAsync({ parentId, title, content, isAiAssisted: false });
                navigate(`/chapters/${r.chapterId}`);
                return true;
              } catch {
                return false;
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
