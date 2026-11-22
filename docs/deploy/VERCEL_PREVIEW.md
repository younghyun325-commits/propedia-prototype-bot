# Vercel 미리보기 연결 (영현님이 웹에서 할 일, P26 2026-11-16)

이 문서의 값은 저장소 코드에서 확인한 것만 적었다. Vercel 화면의 메뉴 이름이 다르게 보이면 Vercel 문서를 기준으로 한다.
Claude는 `vercel` 명령을 쓰지 않았고 Vercel·브이월드 설정을 바꾸지 않았다.

**먼저 확인**: GitHub 비공개 저장소 `younghyun325-commits/propedia-prototype-front`에 `main`이 올라가 있어야 한다.
P26에서는 push 전 이력 검사의 멈춤 조건(`.env.example`이 추적된 적 있음)에 걸려 **push하지 않았다** — 영현님 답을 받은 뒤 `git push -u origin main`부터 한다.

## 1. GitHub 저장소 가져오기(Import)

Vercel → 새 프로젝트 → GitHub 저장소 `younghyun325-commits/propedia-prototype-front` 가져오기. 설정 값:

| 항목 | 값 | 근거 |
| --- | --- | --- |
| Framework Preset | **Vite** | `vite.config.ts`, package.json `vite` |
| Root Directory | 저장소 루트(비워 둠) | `package.json`·`vercel.json`·`api/`가 루트에 있음 |
| Build Command | `npm run build` | package.json `build` = `tsc && tsc -p tsconfig.map-tests.json && vite build` (prebuild `build:rules`·`build:pnu-overrides`, postbuild `check:secrets`가 npm이 자동으로 붙임) |
| Output Directory | `dist` | Vite 기본값, check:dist·check:release가 보는 폴더 |
| Install Command | 기본값(`npm install`) | `package-lock.json` 있음 |
| Node.js Version | **20.x 이상** | package.json `engines.node` = `>=20`. 로컬 개발은 Node 24.15.0. 프로젝트 설정의 Node 버전에서 20 이상을 고른다 |

- 빌드는 네트워크를 쓰지 않는다(커밋된 `public/data`만 씀). 수집 키가 없어도 빌드된다.
- 서버 함수는 `api/map-config.ts`·`api/parcel-at.ts` 두 개이고 둘 다 `runtime: 'nodejs'`다. 따로 설정할 것은 없다.
  (P27) 두 함수는 `export function GET`(웹 표준 형식)으로 내보내고 상대 import에 `.js`를 붙인다(package.json `"type": "module"`). `tests/p27-api-functions.test.ts`가 파일마다 ESM으로 바꿔 node로 불러 본다.
- 루트 `vercel.json`이 SPA rewrite(`/data/`·`/assets/`·`/api/` 밖 → `index.html`)와 헤더(모든 경로 `X-Robots-Tag: noindex, nofollow`·`X-Content-Type-Options: nosniff`·`Referrer-Policy`, `/data/*` 캐시)를 준다. CSP는 아직 없다(P27).
- 이번 배포에서 꺼 둔 것: S13 공식 참고 레이어 2종(H-06, `FEATURES.refLayers=false`, dist에 파일 없음).

## 2. 환경 변수

서버 함수가 실제로 읽는 이름만(`api/` 코드 검색: `process.env.*`).

| 이름 | 쓰는 파일 | 값 출처 | 넣을 환경 |
| --- | --- | --- | --- |
| `VWORLD_WMTS_KEY` | `api/map-config.ts`(배경 지도 키를 브라우저에 돌려줌) | `.env.local`의 같은 이름 값(브이월드 인증키 관리, 배경 WMTS 키) | Preview(정식 공개 때 Production도) |
| `VWORLD_API_KEY` | `api/parcel-at.ts` → `api/_lib/vworld.ts`(연속지적도·토지 3종) | `.env.local`의 같은 이름 값(브이월드 데이터 API 키) | Preview(정식 공개 때 Production도) |
| `VWORLD_DOMAIN` | `api/parcel-at.ts`(브이월드 요청의 `domain` 파라미터) | 데이터 API 키에 서비스 URL로 등록한 주소와 **같은 값** | Preview(정식 공개 때 Production도) |

- `VWORLD_DOMAIN` 형식: **`https://`를 포함한 주소**로 넣는다(예: `https://<Vercel이 준 이름>.vercel.app`, 끝에 `/` 없이).
  값을 비우면 `api/_lib/origin.ts getPublicOrigin('link')`(PUBLIC_ORIGIN → VERCEL_PROJECT_PRODUCTION_URL → VERCEL_URL → 운영 주소 `https://propedia-prototype-mcp.vercel.app`, scheme 포함, P42f)가 쓰인다.
  지금 로컬 값도 `http://localhost:3000`처럼 scheme을 포함한다. 브이월드에 등록한 주소와 맞추려면 직접 넣는 편이 확실하다.
- **넣지 않는 것**(빌드·수집 스크립트 전용): `ECOS_API_KEY`·`FINLIFE_API_KEY`·`DATA_GO_KR_API_KEY`·`SEOUL_OPEN_DATA_KEY`. `VITE_`로 시작하는 이름도 넣지 않는다.
- 미리보기 배포(Preview) 주소가 바뀌면(브랜치·커밋마다 주소가 다를 수 있음) 브이월드 등록 주소와 `VWORLD_DOMAIN`이 맞지 않게 된다. 고정 주소(프로젝트 기본 도메인)를 기준으로 등록하는 편이 단순하다 — 어떤 주소가 고정인지는 Vercel 프로젝트 화면에서 확인한다.

## 3. 첫 배포 뒤 브이월드 등록 → 다시 배포

1. 첫 배포가 끝나면 Vercel 프로젝트 화면에서 배포 주소(도메인)를 확인한다.
2. https://www.vworld.kr 인증키 관리에서 **두 키**(배경 WMTS 키, 데이터 API 키)의 서비스 URL에 그 도메인을 더한다(지금 등록: localhost:3000 기준).
3. Vercel 환경 변수 `VWORLD_DOMAIN`을 그 주소로 맞춘다(2절 형식).
4. Vercel에서 다시 배포(Redeploy) — 환경 변수는 새 배포부터 적용된다.
5. 등록 전에는 S13 배경 지도가 비고, 필지 조회가 실패한다(오류 안내). 이것은 정상이다.

## 4. 배포 보호

- Vercel 프로젝트 설정의 **Deployment Protection**(배포 보호) 항목을 확인한다. 미리보기 주소를 로그인한 사람만 보게 하는 설정이 있는지, 요금제에 따라 무엇이 되는지는 **Vercel 문서 확인**.
- 보호를 켜지 않아도 응답 헤더 `X-Robots-Tag: noindex, nofollow`로 검색 엔진 색인은 막는다. 다만 주소를 아는 사람은 열 수 있다(H-09 보류 근거가 "비공개 링크").

## 5. 끝나면 Claude에게 보낼 것

1. 배포 주소
2. 첫 화면(`/analyze/conditions`)이 떴는지
3. S13 동네 지도(`/analyze/map`) 바탕 지도가 떴는지(브이월드 등록·다시 배포 뒤)

이걸 받으면 H-07·H-12를 confirmed로 옮기고, 응답 헤더(noindex 등)를 실제 주소로 확인한다.

## 6. `/api/map-config`가 404일 때 (P27)

1. 404 화면 구분: 검은 바탕 **"404: NOT_FOUND"·`Code: NOT_FOUND`·`ID: …`** 이면 Vercel이 함수를 못 찾은 것, **"페이지를 찾을 수 없어요"** 이면 앱 화면이 받은 것(rewrite 문제 또는 옛 배포).
2. 배포 상세 → **Deployment Summary**(또는 Functions 탭)에 `api/map-config`·`api/parcel-at` 두 함수가 보이는지. 없으면 아래 3을 본다.
3. Settings → Build and Deployment(Build & Development Settings): **Root Directory** 비어 있음(저장소 루트), **Framework Preset** `Vite`, **Output Directory** `dist`(직접 바꿨다면 기본값으로).
4. 배포한 커밋이 P27 수정(함수 형식·`.js` import) 이후인지 배포 상세의 커밋 번호로 확인한다. 이전 커밋이면 함수가 있어도 응답이 나가지 않는다(500·시간 초과).
5. 함수가 보이는데 500이면 Functions 탭의 Logs에서 `ERR_MODULE_NOT_FOUND`가 있는지 본다.

