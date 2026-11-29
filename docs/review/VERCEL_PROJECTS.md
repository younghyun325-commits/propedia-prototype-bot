# 이 저장소에 연결된 Vercel 프로젝트(P63-2 §4-5, H-12 판단 자료)

## 삭제할 프로젝트(P63-2d 영현 결정 2026-11-30 — 공개 뒤 영현이 직접, Claude는 지우지 않음)

> [!CAUTION]
> **`propedia-prototype-mcp`는 운영이므로 절대 삭제 금지.**

| 지울 프로젝트 | 주소 | 까닭 |
|---|---|---|
| **`propedia-prototype-front`** | propedia-prototype-front.vercel.app | 옛 주소 ① — 같은 앱이 다른 브이월드 키로 열려 있음 |
| **`younghyun325-commits-propedia-prototype-front`** | younghyun325-commits-propedia-proto.vercel.app | 옛 주소 ② — 같은 앱 |
| **`map-origin`** | map-origin-klowyh.vercel.app(404) | push마다 빌드 실패(`vendor/map-origin`에 tsconfig 없음) |

참고: `map-origin-3m5p`(원격 `mcp` 저장소 연결, 2026-11-22 뒤 배포 없음)도 같은 시도의 사본이라 지워도 운영에 영향 없다 — 지울지는 영현 판단(이번 결정 목록 밖).
`propedia-prototype`·`propedia-prototype-revised`(원본 지도, 다른 저장소)·`home-shopper-*`는 이 일과 무관 — 건드리지 않는다.

**삭제 순서(프로젝트마다, Vercel 대시보드 — 팀 `klowyh`)**

1. vercel.com → 팀 `klowyh` → 지울 프로젝트를 연다(이름이 위 표의 **굵은 이름**과 같은지, `propedia-prototype-mcp`가 아닌지 확인).
2. **Settings → General** → 맨 아래 **Delete Project**.
3. 확인 창에 프로젝트 이름을 그대로 입력(그리고 Vercel이 요구하면 확인 문구) → Delete.
4. 세 프로젝트를 다 지운 뒤 Claude에게 알리면 확인: 운영 `npm run basemap:check -- https://propedia-prototype-mcp.vercel.app`·`npm run mcp:check-remote -- https://propedia-prototype-mcp.vercel.app` 통과, 옛 주소 두 곳 404. 그 뒤 옛 주소 판정 코드(+652 B, `LEGACY_HOSTS`)를 빼는 일은 P64-3.

삭제하면 되돌릴 수 없다(배포·환경 변수·주소가 사라짐). 옛 주소로 MCP를 연결한 사람은 연결이 끊긴다(새 주소로 다시 연결 — 위 "영현 결정 선택지" ①).

조사 2026-11-29. Vercel CLI가 없고 Vercel에 로그인하지 않아, **GitHub 커밋 상태 기록**(Vercel이 커밋마다 남기는 `Vercel – <프로젝트>` 상태, `gh api repos/…/commits/<커밋>/statuses`)과
공개 주소에 대한 읽기 요청(`curl`)으로 알 수 있는 데까지 적었다. **아무것도 바꾸지 않았다.**

지시는 "프로젝트 3개"였지만 상태 기록에는 **4개**가 있다.

| 프로젝트 | 쓰임(추정 근거) | 배포되는 브랜치 | 마지막 배포(c20a05a, 2026-11-28 16:4x UTC) | 기본 주소 `<이름>.vercel.app` |
|---|---|---|---|---|
| `propedia-prototype-mcp` | **운영**(CLAUDE.md 6-1 P42h D88). 운영 주소 | `main` → 운영, 그 밖 브랜치(`v3-mcp`)는 미리보기 | 성공(두 번 — main·v3-mcp) | 200, `x-propedia-build: c20a05a`, `X-Robots-Tag: noindex, nofollow`, 함수 icn1 |
| `propedia-prototype-front` | 저장소 이름과 같은 첫 프로젝트로 보임. **같은 앱이 공개 주소로 열려 있음** | 같은 커밋이 배포됨(main) | 성공 | 200, `x-propedia-build: c20a05a`, noindex. `/api/map-config`가 **운영과 다른 브이월드 키**를 주고 `vworld_domain_matches_origin: false`(이 주소가 그 키의 도메인 값과 다름 — 키 값은 적지 않음) |
| `younghyun325-commits-propedia-prototype-front` | 계정 이름이 붙은 자동 이름 — 저장소를 한 번 더 가져올 때 생긴 것으로 보임 | 같은 커밋들 | 성공 | 404(기본 주소가 다르거나 도메인이 없음 — 확인 못 함) |
| `map-origin` | 이름으로는 원본 지도(vendor/map-origin, P13 비교용 사본)를 배포하려던 프로젝트로 보임 | 같은 커밋들 | **실패**(조사한 커밋 8c9e374 · 0fcfb89 · 0cf5970 · 11a3b43 · c20a05a 모두 실패) | 404 |

`map-origin` 실패 까닭: 상태 글은 "Deployment has failed — run this Vercel CLI command: npx vercel inspect dpl_… --logs"뿐이고, 빌드 로그는 Vercel 로그인이 있어야 보여 **확인하지 못했다**.
추정(확인 아님): 이 저장소 루트는 이 앱(Vite)이고 원본 지도 앱이 아니라, 원본 지도용 설정(루트 디렉터리·빌드 명령)이 맞지 않을 가능성. 영현이 Vercel → `map-origin` → Deployments → 실패한 배포 → Build Logs에서 볼 수 있다.

## 정리 선택지(영현 결정 — Claude는 바꾸지 않음)

| 선택 | 하는 일(영현이 Vercel에서) | 영향 |
|---|---|---|
| ① 그대로 | 아무것도 안 함 | push마다 4개 프로젝트가 빌드된다(빌드 시간·실패 알림 계속). `propedia-prototype-front.vercel.app`에 같은 앱이 **다른 키로** 계속 공개 — 공개 뒤 운영 주소가 둘처럼 보이고, 그 키의 사용량·도메인 문제가 따로 생길 수 있음 |
| ② `map-origin`(과 쓰지 않는 프로젝트) 저장소 연결 끊기 | 프로젝트 → Settings → Git → Disconnect | 그 프로젝트는 더 빌드되지 않고 남은 배포·설정은 그대로(나중에 다시 연결 가능). 운영(`propedia-prototype-mcp`)에는 영향 없음 |
| ③ 삭제 | 프로젝트 → Settings → Delete Project | 되돌릴 수 없음. 그 프로젝트의 배포·환경 변수·주소가 사라짐. 운영에는 영향 없음. `propedia-prototype-front`를 지우면 그 공개 주소도 사라짐 |

판단에 도움이 되는 사실: 운영은 `propedia-prototype-mcp` 하나이고(mcp:check-remote·basemap:check 모두 이 주소), 저장소 PRIVATE·기본 브랜치 `main`. `propedia-prototype-front` 주소는 공개 문서·링크 어디에도 쓰지 않는다(소스의 기준 주소는 `getPublicOrigin` 하나 — P42f).

## P63-2b 다시 확인(2026-11-29) — 옛 주소 두 곳

Vercel CLI: `npx vercel whoami` → "Logged out", 저장소에 `.vercel/` 연결 없음 → **Vercel 로그인 없음**. 로그인은 대신 하지 않았고 `ls`·`inspect`·`logs`·미리보기 배포·CSP 미리보기 시험(P63-2b §2)은 하지 못했다.
그래서 위 표의 "마지막 배포"·`map-origin` 실패 까닭·환경 변수 이름은 P63-2 조사 그대로다. 아래는 공개 주소에 읽기 요청만 보내 알아낸 것(각 주소 페이지 1번·`/api/map-config` 1번·`/api/mcp` initialize·tools/list·get_condition_form 1번씩, 키 값은 적지 않음).

| 주소 | 내보내는 커밋(`x-propedia-build`) | 화면 | `/api/map-config` 상태(참·거짓만) | MCP |
|---|---|---|---|---|
| `propedia-prototype-mcp.vercel.app`(운영) | b004f02 | 이 앱 | (P63-1에서 모두 참) | 살아 있음, bundleVersion e31d2cb79e10 |
| `propedia-prototype-front.vercel.app` | **b004f02** | 같은 앱(제목 "Propedia · 투자 분석"), noindex 헤더 | 키 있음, 도메인 값 있음, **도메인 값 ≠ 이 주소**, 도메인에 https:// 없음, 두 키 같음, PUBLIC_ORIGIN 없음(링크 기준 = 이 주소, VERCEL_PROJECT_PRODUCTION_URL) | **살아 있음**, 도구 5개, bundleVersion e31d2cb79e10, `websiteUrl` = 이 주소 |
| `younghyun325-commits-propedia-proto.vercel.app` | **b004f02** | 같은 앱, noindex 헤더 | 키 있음(운영·위 주소와 **다른 키**), 도메인 값 있음, **도메인 값 ≠ 이 주소**, 도메인에 https:// 있음, 두 키 같음, PUBLIC_ORIGIN 없음 | **살아 있음**, 도구 5개, bundleVersion e31d2cb79e10, `websiteUrl` = 이 주소 |

- 두 번째 주소는 표의 `younghyun325-commits-propedia-prototype-front` 프로젝트의 운영 주소로 보인다(Vercel이 긴 이름을 줄인 기본 주소, 이름 대조로 추정).
- 세 주소 모두 **같은 저장소의 같은 커밋(main)**을 내보낸다 → 이번 커밋 ①(canonical·noindex·안내 줄)은 다음 main push 때 옛 주소 두 곳에도 같이 반영된다(P63-2b §3-3-4의 조건 충족).
- 옛 주소의 MCP가 만드는 조건 링크·`websiteUrl`은 **그 옛 주소**를 가리킨다(PUBLIC_ORIGIN이 없어 VERCEL_PROJECT_PRODUCTION_URL을 씀). 옛 주소로 MCP를 연결한 사람은 옛 주소 앱으로 돌아온다.

### 코드로 넣은 것(커밋 ①, 결정 A — Vercel 설정은 건드리지 않음)

- 모든 페이지 `<link rel="canonical">` = 운영 주소 + 지금 경로(src/lib/hostMeta.ts, 화면을 옮길 때마다 고침).
- 알려진 옛 주소(`LEGACY_HOSTS` 두 개)에서만: `<meta name="robots" content="noindex">` + 맨 위 한 줄 "이 주소는 예전 주소예요. 새 주소에서 최신 정보를 보세요." [새 주소로 가기](같은 경로·쿼리·해시).
- **자동 이동은 하지 않는다.** 미리보기(`*-git-*` 등)·localhost에는 안내·noindex 없음.

### 영현 결정 선택지(옛 주소 두 곳)

| 선택 | 하는 일(영현이 Vercel에서) | 옛 주소 MCP 사용자 | 브이월드 키 사용량 |
|---|---|---|---|
| ① 옛 주소 프로젝트 삭제 | Settings → Delete Project(두 프로젝트) | 연결이 **끊긴다**(주소가 사라짐). 새 주소로 다시 연결해야 함 | 그 프로젝트들의 키(운영과 다른 키)로 가던 요청이 **0**이 됨. 운영 키 사용량은 그대로(사람이 새 주소로 옮기면 그만큼 늘 수 있음) |
| ② 저장소 연결만 끊고 마지막 배포 유지 | Settings → Git → Disconnect | 계속 됨. 다만 그 뒤로 **고쳐지지 않는 옛 버전**이 남음(이번 안내 줄은 끊기 전에 한 번 배포돼야 남음) | 옛 키 요청이 계속 생김(그 키가 만료·정지되면 옛 주소 지도만 회색) |
| ③ 남겨 두고 안내 줄 + 자동 이동(308) | 지금 상태 + 영현이 정하면 vercel.json 또는 Vercel 도메인 리디렉션 추가(코드 작업 필요) | 화면은 새 주소로 넘어가지만 **`/api/mcp`까지 308이면 MCP 클라이언트가 따라가지 않을 수 있음** — 화면 경로만 옮기고 `/api/*`는 남기는 방식이 필요 | 화면(배경 타일)은 운영 키로 옮겨짐, 옛 주소 MCP 서버의 자료 받기는 그대로 |

판단 자료: 옛 주소 두 곳 모두 `vworld_domain_matches_origin: false`라 그 키의 도메인 값이 그 주소와 다르다(배경 지도가 브이월드 쪽에서 막힐 수 있음 — 화면은 확인하지 않음). 이번 지시 범위에서는 아무것도 바꾸지 않았다.

관문 연결: [gates/H-12-H-53-H-52.md](gates/H-12-H-53-H-52.md) · [GATES.md H-12](GATES.md).

## P63-2c Vercel CLI로 다시 확인(2026-11-29) — 읽기만

영현이 `npx vercel login`·`npx vercel link`를 해 두었다(계정 `younghyun325-6842`, 팀 `klowyh`, 이 폴더 연결 = **`propedia-prototype-mcp`** — `.vercel/repo.json`).
쓴 명령은 `whoami`·`project ls`·`ls`·`ls -m githubCommitSha=…`·`inspect`(`--logs`)·`env ls`(이름만)와 미리보기 배포 1번(아래 CSP 시험)뿐이다. **설정·도메인·환경 변수·배포 승격은 하나도 바꾸지 않았다.**
영현 결정 블록의 "옛 주소 두 곳"은 대괄호 그대로라 **결정 안 함**으로 보고 삭제 대상 표시는 하지 않았다(아래 표는 사실만).

계정에는 프로젝트 **9개**가 있다(앞의 "4개"는 이 저장소에 연결된 것만 센 수).

| 프로젝트 | 주소(기본 도메인) | 연결 저장소·브랜치(빌드 로그 `Cloning`) | 마지막 배포 | 용도 |
|---|---|---|---|---|
| **`propedia-prototype-mcp`(운영 — 지우거나 끊지 않음)** | propedia-prototype-mcp.vercel.app | `propedia-prototype-front` · `main` → Production, 그 밖 브랜치 → Preview | 2f35cdd Production Ready(`propedia-prototype-h1zvo0euv-klowyh.vercel.app`) | 운영 |
| `propedia-prototype-front` | propedia-prototype-front.vercel.app(200) | 같은 저장소 · `main` | 2f35cdd Production Ready | 옛 주소 ①(같은 앱, 다른 키) |
| `younghyun325-commits-propedia-prototype-front` | younghyun325-commits-propedia-proto.vercel.app(200) | 같은 저장소 · `main` | 2f35cdd Production Ready | 옛 주소 ②(같은 앱) |
| `map-origin` | map-origin-klowyh.vercel.app(404) | 같은 저장소 · `main` | 2f35cdd **Error**(push마다 Production·Preview 둘 다 실패) | 원본 지도 배포 시도로 보임 |
| `map-origin-3m5p` | map-origin-3m5p-klowyh.vercel.app(404) | **원격 `mcp` 저장소(propedia-prototype-mcp)** · `main` | ddd2300(2026-11-22) Error 3번, 그 뒤 배포 없음 | 같은 시도의 다른 사본 |
| `propedia-prototype` | propedia-prototype.vercel.app(307 → /map/) | 다른 저장소 `propedia-prototype` · `main` | 0036bec(2026-11-11) Ready | 원본 지도 대시보드(이 앱 아님) |
| `propedia-prototype-revised` | propedia-prototype-revised.vercel.app(307) | 다른 저장소 `propedia-prototype-revised` · `main` | 0036bec(2026-11-11) Ready | 원본 지도 수정판(이 앱 아님) |
| `home-shopper-main` · `home-shopper-main2` | (없음) | — | 2026-06-21 | 이 일과 무관 |

**`map-origin`(·`map-origin-3m5p`) 실패 까닭(빌드 로그로 확인)**: 루트 디렉터리가 `vendor/map-origin`(패키지 `propedia-map`, 빌드 `tsc -b && vite build …`)인데 저장소의 그 폴더에는 원본 `web/src` 사본만 있고 `tsconfig.json`이 없다 — `error TS6053: File '/vercel/path0/vendor/map-origin/tsconfig.json' not found.`(P13 vendor 사본은 비교용이라 빌드되지 않게 둔 것, 정상). 운영과는 무관하고 push마다 실패 알림만 생긴다.

**운영 프로젝트 환경 변수 이름**(`vercel env ls`, 값은 보지 않음): `PUBLIC_ORIGIN`(Config) · `VWORLD_API_KEY` · `VWORLD_WMTS_KEY` · `VWORLD_DOMAIN` · `UPSTASH_REDIS_REST_URL` · `UPSTASH_REDIS_REST_TOKEN` — **모두 Production에만** 있다. 미리보기 배포에는 브이월드 키가 없어 배경 지도·WMS·필지가 동작하지 않는다(아래 CSP 시험에 영향).

**배포 보호**: 운영 프로젝트의 배포별 주소(`propedia-prototype-…-klowyh.vercel.app`)와 브랜치 주소(`…-git-<브랜치>-klowyh.vercel.app`)는 모두 **Vercel 로그인 보호**(302 → vercel.com/sso-api)다. 공개 주소 `propedia-prototype-mcp.vercel.app`만 열린다.

**되돌리기(실행하지 않음)**: 조사 때(운영 2f35cdd) 직전 운영 배포 = 8da6ea5 `propedia-prototype-m3cgjn6ov-klowyh.vercel.app`(target production · Ready, `inspect` 확인). P63-2c push 뒤에는 운영 716b925(`propedia-prototype-6lfjhrc8c-klowyh.vercel.app`), 되돌릴 대상 2f35cdd `propedia-prototype-h1zvo0euv-klowyh.vercel.app`(Ready). 절차는 [RELEASE_REHEARSAL.md](RELEASE_REHEARSAL.md) "되돌리는 방법".
