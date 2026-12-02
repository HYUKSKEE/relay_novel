import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { useSession } from "../lib/auth-client";
import { api, ApiError, safeNext } from "../lib/api";
import { NICKNAME_MAX, nicknameSchema } from "@shared/validation";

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
    <section className="mx-auto max-w-sm space-y-4 py-8">
      <h1 className="text-xl font-bold">{isFirstTime ? "필명을 정해 주세요" : "닉네임 변경"}</h1>
      <p className="text-sm text-neutral-600">
        쓰신 장마다 작가 이름으로 표시됩니다. 2~{NICKNAME_MAX}자, 한글·영문·숫자·밑줄(_).
      </p>
      <form onSubmit={onSubmit} className="space-y-3">
        <input
          required
          autoFocus
          maxLength={NICKNAME_MAX}
          placeholder="닉네임"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          className="w-full rounded border px-3 py-2"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="w-full rounded bg-black px-4 py-2 text-white disabled:opacity-50">
          {busy ? "저장 중…" : "저장"}
        </button>
      </form>
    </section>
  );
}
