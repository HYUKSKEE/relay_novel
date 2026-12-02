import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { signUp, useSession } from "../lib/auth-client";
import { safeNext } from "../lib/api";
import GoogleButton from "../components/GoogleButton";

const PASSWORD_MIN = 8;

export default function SignupPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const { data } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (data?.user) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < PASSWORD_MIN) return setError(`비밀번호는 ${PASSWORD_MIN}자 이상이어야 합니다.`);
    if (password !== confirm) return setError("비밀번호가 서로 다릅니다.");
    setBusy(true);
    setError(null);
    // name은 Better Auth 필수값이라 임시로 이메일 앞부분을 넣고, 닉네임 설정 시 덮어쓴다
    const { error } = await signUp.email({ email, password, name: email.split("@")[0] });
    setBusy(false);
    if (error) {
      setError(
        error.code === "USER_ALREADY_EXISTS" || error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
          ? "이미 가입된 이메일입니다."
          : (error.message ?? "가입하지 못했습니다."),
      );
      return;
    }
    navigate(`/nickname?next=${encodeURIComponent(next)}`, { replace: true });
  }

  return (
    <section className="mx-auto max-w-sm space-y-4 py-8">
      <h1 className="text-xl font-bold">회원가입</h1>
      <form onSubmit={onSubmit} className="space-y-3">
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="이메일"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded border px-3 py-2"
        />
        <input
          type="password"
          required
          autoComplete="new-password"
          placeholder={`비밀번호 (${PASSWORD_MIN}자 이상)`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded border px-3 py-2"
        />
        <input
          type="password"
          required
          autoComplete="new-password"
          placeholder="비밀번호 확인"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="w-full rounded border px-3 py-2"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="w-full rounded bg-black px-4 py-2 text-white disabled:opacity-50">
          {busy ? "가입 중…" : "가입하기"}
        </button>
      </form>
      <GoogleButton next={next} />
      <p className="text-sm">
        이미 계정이 있나요?{" "}
        <Link to={`/login?next=${encodeURIComponent(next)}`} className="underline">
          로그인
        </Link>
      </p>
    </section>
  );
}
