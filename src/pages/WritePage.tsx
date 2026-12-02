import { Link, Navigate, useNavigate, useParams } from "react-router";
import { useChapter, useCreateChapter } from "../lib/queries";
import { chapterLabel } from "../lib/format";
import { ApiError } from "../lib/api";
import ChapterEditor from "../components/ChapterEditor";
import WriteContext from "../components/WriteContext";
import { turn } from "../components/Layout";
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

  if (data.permissions.continueBlockedReason === "ENDED") {
    return (
      <div className="mx-auto max-w-md space-y-4 pt-20 text-center">
        <p className="font-serif text-xl text-paper-100">이 갈래는 결말을 맺었어요</p>
        <p className="text-sm text-paper-400">결말로 정해진 장 뒤에는 이어 쓸 수 없어요. 앞 장에서 새 갈래를 쳐 보세요.</p>
        <Link to={`/chapters/${parentId}`} className="btn btn-outline">
          ← 결말 장으로
        </Link>
      </div>
    );
  }

  const isBranch = data.chapter.childCount > 0;

  return (
    <div className="space-y-6 pt-6">
      <header className="space-y-1">
        <Link to={`/chapters/${parentId}`} className="text-sm text-paper-400 hover:text-gold-200">
          ← 《{data.novel.title}》 {chapterLabel(data.chapter.depth)}으로
        </Link>
        <h1 className="font-serif text-2xl font-bold text-paper-50">
          {isBranch ? "새 갈래 쓰기" : "이어 쓰기"}
        </h1>
        {isBranch && (
          <p className="text-sm text-paper-400">
            이 장 뒤에는 이미 {data.chapter.childCount}개의 이야기가 있어요. 새 갈래로 다른 전개를 시작합니다.
          </p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <WriteContext data={data} />
        <ChapterEditor
          draftKey={`continue:${parentId}`}
          heading={`제 ${data.chapter.depth + 2} 장`}
          submitLabel="이 장 등록하기"
          ai={{ parentId }}
          busy={create.isPending}
          error={
            create.error instanceof ApiError
              ? create.error.message
              : create.error
                ? "등록하지 못했어요."
                : null
          }
          onSubmit={async ({ title, content, isAiAssisted }) => {
            try {
              const r = await create.mutateAsync({ parentId, title, content, isAiAssisted });
              navigate(`/chapters/${r.chapterId}`, { state: turn("next") });
              return true;
            } catch {
              return false;
            }
          }}
        />
      </div>
    </div>
  );
}
