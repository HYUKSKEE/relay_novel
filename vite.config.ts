import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  // 다른 프로젝트와 겹치지 않도록 고정 포트 (BETTER_AUTH_URL과 일치해야 함)
  server: { port: 8787, strictPort: true },
  preview: { port: 8787, strictPort: true },
  resolve: {
    alias: { "@shared": new URL("./shared", import.meta.url).pathname },
  },
});
