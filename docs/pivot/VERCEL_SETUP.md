# Vercel 새 프로젝트 준비 (A13p — 배포는 영현 님이 Vercel 화면에서)

이 저장소는 배포 명령을 막아 둔다(`npm run deploy:guard`, H-63 전). 아래는 영현 님이 Vercel 화면에서 직접 따라 할 순서다.
이름 목록은 `npm run env:check -- --target vercel`이 같은 목록(scripts/env-check.mjs `VERCEL_NAMES`)으로 `.env.local`에 있는지 ✅/❌만 보여 준다(값 없음).

## 1. 환경 변수 표 (코드 스캔 2026-12-02)

`api/`·`src/server/`·`src/mcp/`의 `process.env`/`env.<이름>`, `src/`의 `import.meta.env.<이름>`을 모두 찾아 정리했다.

### 넣는 것 — 필수

| 이름 | 읽는 파일 | 종류 | 처음 값 권장 | 비고 |
|---|---|---|---|---|
| `VITE_SUPABASE_URL` | src/lib/supabase/client.ts | 브라우저 | `https://<프로젝트>.supabase.co` | 뒤에 `/rest/v1` 붙이지 않음 |
| `VITE_SUPABASE_ANON_KEY` | src/lib/supabase/client.ts | 브라우저 | 공개 키(`sb_publishable_…`) | RLS로 자기 행만 |
| `SUPABASE_URL` | src/server/supabaseAdmin.ts | 서버 | 위와 같은 주소 | |
| `SUPABASE_SERVICE_ROLE_KEY` | src/server/supabaseAdmin.ts | 서버 | 비밀 키(`sb_secret_…`) | **Sensitive** 체크 |
| `SERVER_ENABLED` | src/server/supabaseAdmin.ts | 서버 | `true` | 아니면 서버 API 모두 503 |
| `VITE_SERVER_ENABLED` | src/app/check/submitCheck.ts · src/features/auth/MeRequestPage.tsx | 브라우저 | `true` | 확인 요청 보내기·결제 버튼 |
| `PAYMENT_PROVIDER` | src/server/pay/provider.ts | 서버 | `fake` | `toss`는 `test_` 키일 때만(아니면 LIVE_KEY_BLOCKED) |

### 넣는 것 — 기능을 켤 때만(선택)

| 이름 | 읽는 파일 | 종류 | 언제 |
|---|---|---|---|
| `PUBLIC_SITE_URL` | api/_lib/origin.ts | 서버 | 조건 링크·MCP 기준 주소(없으면 Vercel 주소 변수) |
| `VITE_PUBLIC_SITE_URL` | src/config/site.ts · src/config/publicOrigin.ts · src/lib/hostMeta.ts | 브라우저 | 위와 같은 주소 |
| `VITE_PUBLIC_ORIGIN` | src/lib/mcpUrl.ts | 브라우저 | 설정 화면 MCP 주소(없으면 창 주소) |
| `VWORLD_WMTS_KEY` · `VWORLD_API_KEY` · `VWORLD_DOMAIN` | api/map-config.ts · api/wms.ts · api/parcel-at.ts · api/_lib/vworldDomain.ts | 서버 | `/pro` 지도(배경·필지·WMS). 브이월드 허용 도메인에 새 주소도 등록 |
| `CALL_ALLOWLIST` | src/server/entry.ts | 서버 | 통화 허용 번호(쉼표). 비우면 테스트 사무소 번호만 |
| `TOSS_SECRET_KEY` · `TOSS_CLIENT_KEY` | src/server/pay/provider.ts | 서버 · (화면 지금 미사용) | H-73 — `test_`로 시작하는 키만. **Sensitive** |
| `UPSTASH_REDIS_REST_URL` · `UPSTASH_REDIS_REST_TOKEN` | api/_lib/connectStore.ts · src/server/rateLimit/index.ts | 서버 | **선택.** 6자리 연결 코드(없으면 탭이 안 보임) + 속도 제한(확인 요청 5·주문 10·의견 20 /시간, A13d-2). 없거나 Upstash가 실패하면 DB 행 수 세기로 동작 |
| `TEST_EVENTS_UNTIL` | src/server/entry.ts | 서버 | **선택.** 팀원 테스트 화면 단계 기록을 받는 마지막 날(`YYYY-MM-DD`). 기본 2027-01-10보다 **앞당기기만** 된다(A13d-3a) |
| `ALLOWED_ORIGINS` | src/mcp/entry.ts · src/mcp/connect.ts | 서버 | MCP 링크·연결 코드 허용 주소 |

### 넣지 않는 것

| 이름 | 까닭 |
|---|---|
| `SUPABASE_DB_URL` | 내 컴퓨터에서 표를 만들 때만(`db:migrate`·`db:verify`) |
| `VERCEL_OIDC_TOKEN` | Vercel CLI가 만든 임시 토큰 |
| `ODSAY_API_KEY` | IP 제한 서버 키, 데이터 스크립트용(약관상 결과 저장 금지 — H-66) |
| `DATA_GO_KR_API_KEY` · `ECOS_API_KEY` · `FINLIFE_API_KEY` · `SEOUL_OPEN_DATA_KEY` | 수집 스크립트용(서버·브라우저 코드가 읽지 않음) |
| `VITE_LEGACY_HOME` · `VITE_MAP_FOCUS_BLUR` · `VITE_FUTURE_FIXTURE` · `VITE_WMS_REVIEW` · `PROPEDIA_DIAG` | 개발·화면 검사 전용 |
| `VERCEL_URL` · `VERCEL_PROJECT_PRODUCTION_URL` · `VERCEL_GIT_COMMIT_SHA` · `VERCEL_REGION` | Vercel이 스스로 넣음 |

## 2. 순서

1. Vercel → **Add New → Project** → GitHub `propedia-prototype-bot`(비공개) **Import**.
2. Framework Preset은 Vite(자동), Build Command `npm run build`, Output `dist` 그대로.
3. **Environment Variables**에 위 "필수" 7개 입력 — Production·Preview 모두 체크, `SUPABASE_SERVICE_ROLE_KEY`는 **Sensitive**. 처음 값: `SERVER_ENABLED=true`, `VITE_SERVER_ENABLED=true`, `PAYMENT_PROVIDER=fake`.
4. `VITE_` 값이 들어간 **뒤에** Deploy(브라우저 값은 빌드 때 들어감 — 먼저 배포했으면 값 넣고 Redeploy). 이 지시문에서는 Claude가 배포하지 않는다.
5. 주소가 생기면:
   - (a) Supabase → Authentication → URL Configuration → Redirect URLs에 `https://<주소>/**` 추가
   - (b) 카카오는 Supabase 콜백 주소(`https://<프로젝트>.supabase.co/auth/v1/callback`)만 쓰므로 바꿀 것 없음
   - (c) 지도(`/pro`)를 쓸 때만 브이월드 허용 도메인에 새 주소 추가

## 3. 배포 뒤 점검

- **한 줄로**: 주소를 `docs/pivot/DEPLOY_URL.txt`에 한 줄로 적고 `npm run check:deploy`(또는 `npm run check:deploy -- --url https://<주소>`). GET만 보내고(쓰기 0회) 아래를 모두 본다 —
  health·묶음 버전 · `/` 헤더(CSP 보고 전용·noindex) · `/list`·`/complex/<표본>`·`/login`·`/me`·`/ops`·`/pro` · 정적 자료 · `.env`·`all.sql`·`USER_TODO.md`가 공개되지 않는지 · 첫 화면 JS에 서버 키 모양이 없는지.
  실패하면 줄마다 "고치는 곳"(Vercel 환경 변수 이름 / Supabase URL Configuration / 브이월드 도메인)이 나온다. `npm run report:gate-p0` 12번도 같은 점검.
- 검색 노출: 모든 경로 `X-Robots-Tag: noindex, nofollow` + `/robots.txt` `Disallow: /`(D381 — 옛 `/pro`도 함께 막힘).
- `https://<주소>/api/health` → `{ "ok": true, "serverEnabled": true, "provider": "fake", "bundleVersion": "<12자리>" }`
  - `serverEnabled: false`면 `SERVER_ENABLED`·Supabase 두 값 확인, `provider: "blocked"`면 `PAYMENT_PROVIDER`·토스 키 확인(`test_`만).
- `/login` → 카카오·이메일(docs/pivot/FIRST_LOGIN_CHECKLIST.md, 로컬 주소 대신 새 주소).
- 결제는 가짜(`fake`)라 실제 돈은 나가지 않는다.
