import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { useSession } from "../lib/auth-client";
import { api, ApiError, safeNext } from "../lib/api";
import { NICKNAME_MAX, nicknameSchema } from "@shared/validation";
import AuthCard, { FormError } from "../components/AuthCard";

export default function NicknamePage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const { data, isPending, refetch } = useSession();
  const [nickname, setNickname] = useState(data?.user.nickname ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (isPending) return null;
  if (!data?.user) return <Navigate to={`/login?next=${encodeURIComponent("/nickname")}`} replace />;

  const isFirstTime = !data.user.nickname;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = nicknameSchema.safeParse(nickname);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "닉네임을 확인해 주세요.");
    setBusy(true);
    setError(null);
    try {
      await api("/me/nickname", { method: "PUT", json: { nickname: parsed.data } });
      await refetch();
      navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "닉네임을 저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title={isFirstTime ? "필명을 정해 주세요" : "필명 바꾸기"}
      subtitle={<>쓰신 장마다 작가 이름으로 표시돼요.<br />2~{NICKNAME_MAX}자, 한글·영문·숫자·밑줄(_)</>}
    >
      <form onSubmit={onSubmit} className="space-y-3">
        <input
          required
          autoFocus
          maxLength={NICKNAME_MAX}
          placeholder="닉네임"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          className="field text-center font-serif text-lg"
        />
        {error && <FormError>{error}</FormError>}
        <button disabled={busy} className="btn btn-primary w-full">
          {busy ? "저장 중…" : "저장"}
        </button>
      </form>
    </AuthCard>
  );
}
