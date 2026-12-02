import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { signIn } from "../lib/auth-client";

/** 서버에 구글 키가 설정된 경우에만 보인다 */
export default function GoogleButton({ next }: { next: string }) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    api<{ googleEnabled: boolean }>("/config")
      .then((c) => setEnabled(c.googleEnabled))
      .catch(() => setEnabled(false));
  }, []);

  if (!enabled) return null;
  return (
    <button
      type="button"
      className="w-full rounded border px-4 py-2"
      onClick={() => signIn.social({ provider: "google", callbackURL: next })}
    >
      구글로 계속하기
    </button>
  );
}
