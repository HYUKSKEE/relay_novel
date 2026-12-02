import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <div className="space-y-4 py-24 text-center">
      <p aria-hidden className="font-serif text-3xl text-gold-500/60">
        ❦
      </p>
      <p className="font-serif text-lg text-paper-200">이 서가에는 아무것도 꽂혀 있지 않아요.</p>
      <Link to="/" className="btn btn-ghost">
        서재로 돌아가기
      </Link>
    </div>
  );
}
