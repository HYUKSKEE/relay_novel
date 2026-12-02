import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { signOut, useSession } from "../lib/auth-client";

/** 닉네임 없이 다닐 수 있는 경로 */
const NICKNAME_EXEMPT = ["/nickname", "/login", "/signup"];

export default function Layout() {
  const { data, isPending } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const user = data?.user;

  // 로그인했지만 닉네임이 없으면 닉네임 설정으로 보낸다 (구글 첫 로그인 포함)
  if (user && !user.nickname && !NICKNAME_EXEMPT.includes(location.pathname)) {
    const next = location.pathname + location.search;
    return <Navigate to={`/nickname?next=${encodeURIComponent(next)}`} replace />;
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b">
        <nav className="mx-auto flex max-w-5xl items-center justify-between p-4">
          <Link to="/" className="text-lg font-bold">
            이어쓰기
          </Link>
          <div className="flex items-center gap-3 text-sm">
            {isPending ? null : user ? (
              <>
                <span>{user.nickname ?? user.email}</span>
                <button
                  className="underline"
                  onClick={async () => {
                    await signOut();
                    navigate("/");
                  }}
                >
                  로그아웃
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="underline">
                  로그인
                </Link>
                <Link to="/signup" className="underline">
                  회원가입
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl p-4">
        <Outlet />
      </main>
    </div>
  );
}
