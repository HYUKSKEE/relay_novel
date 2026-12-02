import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <div className="space-y-3 py-16 text-center">
      <p>없는 페이지예요.</p>
      <Link to="/" className="underline">
        서재로 돌아가기
      </Link>
    </div>
  );
}
