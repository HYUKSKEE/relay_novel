import { useEffect, useState } from "react";

// 1단계 확인용 화면: API ↔ D1 연결 상태만 보여준다. 4단계에서 교체.
export default function App() {
  const [health, setHealth] = useState<string>("확인 중…");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setHealth(JSON.stringify(d, null, 2)))
      .catch((e) => setHealth(String(e)));
  }, []);

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">이어쓰기</h1>
      <pre className="mt-4 rounded bg-neutral-100 p-4 text-sm">{health}</pre>
    </main>
  );
}
