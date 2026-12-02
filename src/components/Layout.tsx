import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { signOut, useSession } from "../lib/auth-client";

/** 닉네임 없이 다닐 수 있는 경로 */
const NICKNAME_EXEMPT = ["/nickname", "/login", "/signup"];

export type PageTurn = "next" | "prev";

/** Link state로 넘기면 장 넘김 방향대로 애니메이션 */
export const turn = (dir: PageTurn) => ({ turn: dir });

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

  const dir = (location.state as { turn?: PageTurn } | null)?.turn;
  const animation =
    dir === "next" ? "animate-turn-next" : dir === "prev" ? "animate-turn-prev" : "animate-page-in";

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-gold-400/15 bg-night-950/70 backdrop-blur-sm">
        <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="group flex items-baseline gap-1.5 font-serif text-lg font-bold text-gold-300">
            <span aria-hidden className="text-gold-500 transition-transform group-hover:-rotate-12">
              ❦
            </span>
            이어쓰기
          </Link>
          <div className="flex items-center gap-4 text-sm text-paper-300">
            {isPending ? null : user ? (
              <>
                <Link to="/nickname" className="max-w-[9rem] truncate hover:text-gold-200" title="닉네임 변경">
                  {user.nickname ?? user.email}
                </Link>
                <button
                  className="text-paper-400 hover:text-gold-200"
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
                <Link to="/login" className="hover:text-gold-200">
                  로그인
                </Link>
                <Link to="/signup" className="btn btn-ghost min-h-0 px-3 py-1.5 text-sm">
                  회원가입
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16">
        {/* 경로가 바뀔 때마다 다시 마운트되어 진입 애니메이션이 재생된다 */}
        <div key={location.pathname} className={animation}>
          <Outlet />
        </div>
      </main>
      <footer className="py-6 text-center font-serif text-xs text-paper-400/50">
        한 장씩, 함께 쓰는 이야기
      </footer>
    </div>
  );
}
