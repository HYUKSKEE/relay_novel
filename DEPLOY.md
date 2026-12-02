# 배포 (Cloudflare Workers + D1)

정적 파일(React SPA)과 API(Hono)가 Worker 하나로 배포됩니다.

- 서비스 주소: https://relay-novel.gin280833.workers.dev
- 프로덕션 D1: `relay-novel-db` (APAC, `936977d4-d226-429f-b0fb-1d424576bdb7`)
- 비밀값: `BETTER_AUTH_SECRET` (등록됨). 구글 로그인은 아직 꺼져 있음

## 처음 한 번

```bash
# 1. Cloudflare 로그인 (브라우저가 열림)
npx wrangler login

# 2. 프로덕션 D1 만들기 → 출력된 database_id를 wrangler.jsonc에 넣는다
npx wrangler d1 create relay-novel-db

# 3. 스키마 적용
pnpm db:migrate:remote

# 4. 비밀값
openssl rand -base64 32 | npx wrangler secret put BETTER_AUTH_SECRET
# (구글 로그인을 쓸 때만)
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

`BETTER_AUTH_URL`은 비밀값이 아니라 `wrangler.jsonc`의 `vars`에 있습니다.
서비스 주소(커스텀 도메인 또는 `*.workers.dev`)와 정확히 같아야 로그인이 됩니다.

구글 로그인: Google Cloud Console → OAuth 클라이언트의 승인된 리디렉션 URI에
`https://<서비스 주소>/api/auth/callback/google` 를 추가합니다.

## 배포할 때마다

```bash
pnpm test                 # 서버 테스트
pnpm db:migrate:remote    # 새 마이그레이션이 있을 때만
pnpm run deploy           # 빌드 + wrangler deploy (`pnpm deploy`는 pnpm 자체 명령이라 run 필요)
```

## 스키마를 바꿀 때

```bash
# worker/db/schema.ts 수정 후
pnpm db:generate          # migrations/ 에 SQL 생성 (직접 검토할 것)
pnpm db:migrate:local     # 로컬 확인
pnpm db:migrate:remote    # 프로덕션 적용 (배포 전에)
```

## 남용 방지

| 대상 | 한도 | 방식 |
|---|---|---|
| 이메일 로그인·가입 | IP당 1분에 5번 | Better Auth 요청 제한, D1 `rate_limit` 테이블 (정확) — `worker/auth.ts` |
| 인증 요청 전반 | IP당 1분에 10번 | Cloudflare Rate Limiting `AUTH_LIMITER` (보조) |
| 소설·장 등록 | 사용자당 1분에 10번 | Cloudflare Rate Limiting `WRITE_LIMITER` |

Cloudflare Rate Limiting 바인딩은 서버마다 따로 세기 때문에 실제로는 한도보다 꽤 많이 통과합니다
(프로덕션에서 52번 중 1번만 막힘). 그래서 로그인 무차별 대입은 D1 기반 제한으로 막고,
바인딩은 도배를 줄이는 보조 장치로만 씁니다.

## 주의

- `pnpm deploy`는 pnpm 자체 명령입니다. 반드시 `pnpm run deploy`.
- `wrangler.jsonc`에 `preview_database_id`를 넣지 마세요. Vite 플러그인이 빌드할 때 그 값을
  프로덕션 바인딩에 써 버립니다 (실제로 한 번 잘못 배포됐다가 바로 고침).

## 참고

- AI 글쓰기는 서버에서 LLM을 호출하지 않습니다(각자 쓰는 AI에 프롬프트 복사). LLM API 키는 필요 없습니다.
- 로그: `npx wrangler tail` 또는 Cloudflare 대시보드 → Workers → relay-novel → Logs (observability 켜져 있음)
- D1 백업: `npx wrangler d1 time-travel info relay-novel-db` (30일 내 시점 복구 가능)
