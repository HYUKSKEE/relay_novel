import { Link } from "react-router";
import { ApiError } from "../lib/api";

export function Loading() {
  return (
    <p role="status" className="animate-pulse py-24 text-center font-serif text-paper-400">
      책장을 넘기는 중…
    </p>
  );
}

export function ErrorView({ error }: { error: unknown }) {
  const notFound = error instanceof ApiError && error.status === 404;
  return (
    <div className="space-y-4 py-24 text-center">
      <p aria-hidden className="font-serif text-3xl text-gold-500/60">
        ❦
      </p>
      <p className="font-serif text-lg text-paper-200">
        {notFound ? "찾으시는 이야기가 서재에 없어요." : "이야기를 불러오지 못했어요."}
      </p>
      {!notFound && error instanceof Error && <p className="text-sm text-paper-400">{error.message}</p>}
      <Link to="/" className="btn btn-ghost">
        서재로 돌아가기
      </Link>
    </div>
  );
}
