import { Link, useNavigate, useParams } from "react-router";
import { useChapter, useUpdateChapter } from "../lib/queries";
import { ApiError } from "../lib/api";
import ChapterEditor from "../components/ChapterEditor";
import { ErrorView, Loading } from "../components/Status";

export default function EditChapterPage() {
  const { chapterId = "" } = useParams();
  const { data, isPending, error } = useChapter(chapterId);
  const navigate = useNavigate();
  const update = useUpdateChapter(data?.novel.id ?? "", chapterId);

  if (isPending) return <Loading />;
  if (error) return <ErrorView error={error} />;

  const back = `/chapters/${chapterId}`;
  if (!data.permissions.canEdit) {
    return (
      <div className="space-y-4 py-24 text-center">
        <p className="font-serif text-lg text-paper-200">
          {data.chapter.childCount > 0
            ? "이미 다른 작가가 이어 쓴 장은 고칠 수 없어요."
            : "본인이 쓴 장만 고칠 수 있어요."}
        </p>
        <Link to={back} className="btn btn-ghost">
          장으로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[42rem] space-y-6 pt-6">
      <header className="space-y-1">
        <Link to={back} className="text-sm text-paper-400 hover:text-gold-200">
          ← 《{data.novel.title}》
        </Link>
        <h1 className="font-serif text-2xl font-bold text-paper-50">고쳐 쓰기</h1>
      </header>
      <ChapterEditor
        draftKey={`edit:${chapterId}`}
        initial={{
          title: data.chapter.title ?? "",
          content: data.chapter.content,
          aiAssisted: data.chapter.isAiAssisted,
        }}
        ai={{
          parentId: data.chapter.parentId,
          novel: data.chapter.parentId === null ? { ...data.novel } : undefined,
        }}
        draftNotBefore={data.chapter.updatedAt}
        heading={`제 ${data.chapter.depth + 1} 장`}
        submitLabel="저장하기"
        busy={update.isPending}
        error={update.error instanceof ApiError ? update.error.message : update.error ? "저장하지 못했어요." : null}
        onCancel={() => navigate(back)}
        onSubmit={async ({ title, content, isAiAssisted }) => {
          try {
            await update.mutateAsync({ title, content, isAiAssisted });
            navigate(back);
            return true;
          } catch {
            return false;
          }
        }}
      />
    </div>
  );
}
