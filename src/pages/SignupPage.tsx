import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { signUp, useSession } from "../lib/auth-client";
import { safeNext } from "../lib/api";
import GoogleButton from "../components/GoogleButton";
import AuthCard, { FormError } from "../components/AuthCard";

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
        error.status === 429
          ? "가입 시도가 너무 많아요. 1분 뒤에 다시 시도해 주세요."
          : error.code === "USER_ALREADY_EXISTS" || error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
          ? "이미 가입된 이메일입니다."
          : (error.message ?? "가입하지 못했습니다."),
      );
      return;
    }
    navigate(`/nickname?next=${encodeURIComponent(next)}`, { replace: true });
  }

  return (
    <AuthCard
      title="작가로 등록하기"
      subtitle="가입하면 이야기를 이어 쓰고 새 갈래를 칠 수 있어요."
      footer={
        <>
          이미 계정이 있나요?{" "}
          <Link to={`/login?next=${encodeURIComponent(next)}`} className="link-gold">
            로그인
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-3">
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="이메일"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="field"
        />
        <input
          type="password"
          required
          autoComplete="new-password"
          placeholder={`비밀번호 (${PASSWORD_MIN}자 이상)`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field"
        />
        <input
          type="password"
          required
          autoComplete="new-password"
          placeholder="비밀번호 확인"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="field"
        />
        {error && <FormError>{error}</FormError>}
        <button disabled={busy} className="btn btn-primary w-full">
          {busy ? "가입 중…" : "가입하기"}
        </button>
      </form>
      <GoogleButton next={next} />
    </AuthCard>
  );
}
