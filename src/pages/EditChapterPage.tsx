import { Link, useNavigate, useParams } from "react-router";
import { useChapter, useUpdateChapter } from "../lib/queries";
import { chapterLabel } from "../lib/format";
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
      <div className="space-y-3 py-16 text-center">
        <p>
          {data.chapter.childCount > 0
            ? "이미 다른 작가가 이어 쓴 장은 고칠 수 없어요."
            : "본인이 쓴 장만 고칠 수 있어요."}
        </p>
        <Link to={back} className="underline">
          장으로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-4">
      <h1 className="text-xl font-bold">
        《{data.novel.title}》 {chapterLabel(data.chapter.depth)} 고치기
      </h1>
      <ChapterEditor
        draftKey={`edit:${chapterId}`}
        initial={{ title: data.chapter.title ?? "", content: data.chapter.content }}
        draftNotBefore={data.chapter.updatedAt}
        submitLabel="저장하기"
        busy={update.isPending}
        error={update.error instanceof ApiError ? update.error.message : update.error ? "저장하지 못했어요." : null}
        onCancel={() => navigate(back)}
        onSubmit={async ({ title, content }) => {
          try {
            await update.mutateAsync({ title, content });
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
