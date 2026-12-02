import { Link } from "react-router";
import { useSession } from "../lib/auth-client";

// 4단계에서 서재(소설 목록)로 교체
export default function HomePage() {
  const { data } = useSession();
  return (
    <section className="space-y-2 py-8">
      <h1 className="text-2xl font-bold">서재</h1>
      {data?.user ? (
        <p>
          {data.user.nickname}님, 환영합니다.{" "}
          <Link to="/nickname" className="underline">
            닉네임 변경
          </Link>
        </p>
      ) : (
        <p>로그인하면 이야기를 이어 쓸 수 있어요.</p>
      )}
    </section>
  );
}
