import { createApp } from "./app";
import { createDb } from "./db/client";
import { metaForPath, rewriteHtml } from "./pages";

export type { AppEnv } from "./app-env";

const app = createApp();

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return app.fetch(request, env, ctx);
    }

    // 정적 파일(확장자가 있는 경로)은 그대로
    const res = await env.ASSETS.fetch(request);
    const isHtml = res.headers.get("content-type")?.includes("text/html");
    if (!isHtml || request.method !== "GET") return res;

    // 페이지 요청: 소설·장이면 메타 태그를 그 내용으로 (실패해도 기본 페이지는 내려준다)
    let meta = null;
    try {
      meta = await metaForPath(createDb(env.DB), url.pathname);
    } catch (e) {
      console.error("page meta failed", e);
    }
    return rewriteHtml(res, url, meta);
  },
} satisfies ExportedHandler<Env>;
