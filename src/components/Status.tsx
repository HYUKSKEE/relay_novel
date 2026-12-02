import { Link } from "react-router";
import { ApiError } from "../lib/api";

export function Loading() {
  return <p className="py-16 text-center text-neutral-500">불러오는 중…</p>;
}

export function ErrorView({ error }: { error: unknown }) {
  const notFound = error instanceof ApiError && error.status === 404;
  return (
    <div className="space-y-3 py-16 text-center">
      <p>{notFound ? "찾으시는 이야기가 없어요." : "이야기를 불러오지 못했어요."}</p>
      {!notFound && error instanceof Error && <p className="text-sm text-neutral-500">{error.message}</p>}
      <Link to="/" className="underline">
        서재로 돌아가기
      </Link>
    </div>
  );
}
