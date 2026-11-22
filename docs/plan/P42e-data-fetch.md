# P42e 배포된 MCP가 자료(/data)를 못 받던 문제

2026-11-22. 영현님이 배포 뒤 `npm run mcp:check-remote`를 돌린 결과, 자료가 필요 없는 단계(initialize·tools/list·get_condition_form·
build_condition_link·connect/status)는 통과하고 **자료가 필요한 `count_matching`·`get_complex`만 "자료를 받지 못했어요"**였다.
링크 앞부분이 `https://propedia-prototype.vercel.app`이라 `PUBLIC_ORIGIN`은 비어 있었다.

## 1. 원인: (가) 기본 주소가 다른 배포

P42까지 서버 함수는 자료 16개를 `PUBLIC_ORIGIN`(없으면 운영 주소 `DEFAULT_PUBLIC_ORIGIN`)의 `/data/…`에서 **HTTP로만** 받았다.
그 기본 주소 `https://propedia-prototype.vercel.app`은 **이 앱의 배포가 아니라 원본 지도 대시보드(Python FastAPI) 배포**다.

이 저장소에서 직접 받아 본 결과(2026-11-22, curl):

| 주소 | 상태 | Content-Type | 크기 | 본문 |
|---|---|---|---|---|
| `/` | 307 → `/map/` | text/plain | – | 원본 지도 화면으로 넘어감 |
| `/data/<16개 모두>` | **404** | application/json | 22B | `{"detail":"Not Found"}`(FastAPI 모양) |
| `/api/mcp`(OPTIONS) | 404 | – | – | 이 앱 함수가 없음 |
| `/api/connect/status` | 404 | application/json | – | `{"detail":"Not Found"}` |

함수가 받으려던 주소 16개(모두 `https://propedia-prototype.vercel.app/data/` 아래):
`rules.json` · `rates.json` · `products/mortgage.json` · `products/credit.json` · `indices.json` · `regulations.json` ·
`gangnam/complexes.json` · `gangnam/estimates.json` · `gangnam/rent-compare.json` · `gangnam/index.json` · `gangnam/gosi.json` ·
`gangnam/complex-education.json` · `gangnam/officetels-complexes.json` · `gangnam/officetel-estimates.json` ·
`gangnam/officetel-rent-compare.json` · `gangnam/complex-buildings.json` — 모두 404, 앞 200바이트는 HTML 아님(JSON 404).

다른 원인 확인:
- (나) 배포 보호: 위 주소는 401/로그인 HTML이 아니라 404 — 해당 없음(이 배포 주소의 보호 설정은 Vercel 쪽이라 확인 못 함, 고친 방법이 함께 없앰).
- (다) 배포에 파일 없음: 16개 모두 `git ls-files`에 있다(`.gitignore` 제외 아님), 빌드가 지우는 파일도 아님(`dropRefLayers`는 참고 레이어 2종만). H-54 건물 파일(`gangnam/buildings/`)은 서버가 읽지 않는다 — 해당 없음.
- (라) 모양 검사: 자료를 받지 못해 검사까지 가지 않았다 — 해당 없음.

## 2. 재현(로컬, Vercel 방식 = 묶음 `api/_lib/mcpBundle.js`의 `handleRequestFromEnv`)

자료 폴더가 없는 빈 작업 폴더에서(= 파일을 함수에 넣지 않은 배포) 진단을 켜고(`PROPEDIA_DIAG=1`, `GET /api/mcp?diag=1`) 부름:

| 흉내 | PUBLIC_ORIGIN | 진단(16개) | get_complex |
|---|---|---|---|
| (가) 다른 배포 | 로컬 가짜 서버, 404 JSON | http · 404 · not_found × 16 | 자료를 받지 못했어요 |
| (나) 배포 보호 | 로컬 가짜 서버, 401 로그인 HTML | http · 401 · protected · HTML × 16 | 자료를 받지 못했어요 |
| 실제 기본 주소 | 없음(→ propedia-prototype.vercel.app) | http · 404 · not_found × 16 | 자료를 받지 못했어요 |

같은 세 경우를 저장소 폴더(= `public/data`가 함수에 들어 있음)에서 부르면 16개 모두 `file · ok`, get_complex = 은마.

## 3. 고친 방법: 자료를 HTTP로 받지 않고 함수 안 파일을 읽는다

1. `vercel.json`에 `functions["api/mcp.ts"].includeFiles`. 다른 설정은 그대로.
   처음(8077154)에는 16개 파일 목록(383자)이었으나 Vercel 스키마 검사가 256자 넘는 값을 막아 빌드 실패 →
   **P42e-fix: `public/data/{*.json,products/*.json,gangnam/*.json}`(51자)**. 한 단계 아래 .json만 들어가 16개를 모두 덮고,
   `gangnam/buildings/`(H-54, 로컬 9.6MB — git 제외라 배포에도 없음)와 `map/`(원본 지도 스냅샷)은 안 들어간다. 들어가는 git 파일 33개·7.07MB.
   `public/data/gangnam/**`는 16개 중 6개(rules·rates·indices·regulations·products 2개)를 빼서 쓰지 않았다.
2. 서버 자료 읽기는 **파일이 먼저**(`src/mcp/dataFile.ts publicDataReader` → `process.cwd()/public/data/…`), 파일이 없을 때만 HTTP(`src/mcp/data.ts makeDataLoader`).
3. HTTP로 넘어갈 때 주소: `PUBLIC_ORIGIN` → `VERCEL_URL`(https:// 붙임, 이 배포) → 운영 주소(`server.ts dataOriginOf`).
4. 진단: 파일마다 방법(file·http)·주소·상태·Content-Type·크기·HTML 여부·까닭(ok·not_found·protected·html·http_error·timeout·network·not_json·shape).
   - 도구 결과에는 늘 "자료를 받지 못했어요…" 한 줄(까닭·주소 없음).
   - `GET /api/mcp?diag=1`은 환경 변수 `PROPEDIA_DIAG=1`일 때만 있다(아니면 405 그대로). 조건 값·요청 본문·키는 없다.
   - 함수 로그는 실패한 파일만 `mcp data file=<파일> via=<file|http> status=<n|-> reason=<까닭>`.
   - 하나가 먼저 실패해도 16개를 끝까지 읽어 진단이 모두 남는다.
5. `mcp:check-remote`: `count_matching`·`get_complex`가 자료 때문에 실패하면 "자료 진단" 줄을 더 찍는다 — 서버 진단이 켜져 있으면 그것, 꺼져 있으면
   확인기가 이 배포와 운영 기본 주소의 `/data/` 16개를 직접 받아 본다. 마지막 줄에 원인 (가)~(라).

## 4. 함수 크기(자료 포함)

| 들어가는 것 | 크기 |
|---|---|
| 자료(P42e-fix 패턴, git 파일 33개 — 서버가 읽는 16개 4.47MB 포함) | 7.07MB |
| `api/_lib/mcpBundle.js` | 약 192KB |
| `@modelcontextprotocol/sdk`·`zod`(node_modules 폴더 전체, 실제로 넣는 것은 Vercel이 쓰는 파일만) | 7.9MB · 7.7MB 이하 |

합계 약 20MB 이하 — Vercel 함수 한도(압축 풀어 250MB) 안.
