import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "@fontsource-variable/noto-serif-kr";
import "./index.css";
import { ApiError } from "./lib/api";
import Layout from "./components/Layout";
import RequireAuth from "./components/RequireAuth";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import NicknamePage from "./pages/NicknamePage";
import NovelPage from "./pages/NovelPage";
import NewNovelPage from "./pages/NewNovelPage";
import ChapterPage from "./pages/ChapterPage";
import WritePage from "./pages/WritePage";
import EditChapterPage from "./pages/EditChapterPage";
import NotFoundPage from "./pages/NotFoundPage";
import MyPage from "./pages/MyPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // 4xx는 다시 시도해도 같으므로 재시도하지 않는다
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="signup" element={<SignupPage />} />
            <Route path="nickname" element={<NicknamePage />} />
            <Route path="novels/new" element={<RequireAuth><NewNovelPage /></RequireAuth>} />
            <Route path="novels/:novelId" element={<NovelPage />} />
            <Route path="chapters/:chapterId" element={<ChapterPage />} />
            <Route path="chapters/:chapterId/write" element={<RequireAuth><WritePage /></RequireAuth>} />
            <Route path="chapters/:chapterId/edit" element={<RequireAuth><EditChapterPage /></RequireAuth>} />
            <Route path="me" element={<RequireAuth><MyPage /></RequireAuth>} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
