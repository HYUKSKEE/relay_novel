import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

export type AppConfig = { googleEnabled: boolean };

/** 서버 기능 설정 (구글 로그인 사용 가능 여부) */
export function useAppConfig() {
  return useQuery({
    queryKey: ["config"],
    queryFn: () => api<AppConfig>("/config"),
    staleTime: Infinity,
  });
}
