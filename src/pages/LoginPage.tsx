import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { signIn, useSession } from "../lib/auth-client";
import { safeNext } from "../lib/api";
import GoogleButton from "../components/GoogleButton";
import AuthCard, { FormError } from "../components/AuthCard";

export default function LoginPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const { data } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (data?.user) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await signIn.email({ email, password });
    setBusy(false);
    if (error) {
      setError(
        error.status === 429
          ? "로그인 시도가 너무 많아요. 1분 뒤에 다시 시도해 주세요."
          : error.code === "INVALID_EMAIL_OR_PASSWORD"
            ? "이메일 또는 비밀번호가 올바르지 않습니다."
            : (error.message ?? "로그인하지 못했습니다."),
      );
      return;
    }
    navigate(next, { replace: true });
  }

  return (
    <AuthCard
      title="다시 서재로"
      subtitle="읽던 이야기를 이어 가세요."
      footer={
        <>
          처음이신가요?{" "}
          <Link to={`/signup?next=${encodeURIComponent(next)}`} className="link-gold">
            회원가입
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
          autoComplete="current-password"
          placeholder="비밀번호"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field"
        />
        {error && <FormError>{error}</FormError>}
        <button disabled={busy} className="btn btn-primary w-full">
          {busy ? "로그인 중…" : "로그인"}
        </button>
      </form>
      <GoogleButton next={next} />
    </AuthCard>
  );
}
