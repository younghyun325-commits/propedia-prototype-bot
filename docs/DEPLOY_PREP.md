# 배포 준비 (P19, 2026-11-16)

> **이 문서는 계획이다. 실행은 영현님의 검토가 끝난 뒤 별도 지시로 한다.**
> 이번 작업에서는 `vercel` 명령, `git push`, 원격·Vercel 설정 변경, 브랜치 삭제를 하지 않았다. 아래 명령은 적기만 했다.

블로커 번호는 HUMAN_TODO.md(`H-nn`)를 따른다.

## 1. 환경 변수

코드(`api/`·`scripts/`·`vite.config.ts`·`src/`)를 검색해 실제로 읽는 이름만 적었다.

### 런타임(Vercel 서버 함수) — Vercel 프로젝트에 넣는다

| 이름 | 읽는 곳 | 공개 여부 | 값을 받는 곳 |
| --- | --- | --- | --- |
| `VWORLD_WMTS_KEY` | `api/map-config.ts`(배경 지도 키를 브라우저에 줌). 개발은 `scripts/map/mapConfig.ts` 미들웨어 | **브라우저에 전달됨**(배경 타일 URL에 들어감). 등록 주소로만 쓰이는 키라 도메인 등록이 보호 장치 | 브이월드 인증키 관리(2D 지도 API) |
| `VWORLD_API_KEY` | `api/parcel-at.ts` → `api/_lib/vworld.ts`(연속지적도·토지 3종). 개발은 `scripts/map/parcelAtDev.ts` | 비공개(서버만, 응답·로그·오류에 넣지 않음) | 브이월드 인증키 관리(데이터 API) |
| `VWORLD_DOMAIN` | 같은 곳(키에 등록한 서비스 URL을 `domain` 파라미터로) | 비공개(서버만) | 배포 주소(예: `https://….vercel.app`) |

### 빌드·수집 스크립트 전용 — Vercel에 넣지 않는다

| 이름 | 읽는 곳 | 용도 |
| --- | --- | --- |
| `ECOS_API_KEY` | `scripts/fetch-rates.ts`·`scripts/fetch-indices.ts` | 한국은행 금리·KOSPI·환율 |
| `FINLIFE_API_KEY` | `scripts/fetch-products.ts` | 금감원 상품 공시 |
| `DATA_GO_KR_API_KEY` | `scripts/fetch-trades.ts`·`fetch-complexes.ts`·`scripts/education/fetch.ts` | 실거래·단지·상가정보 |
| `SEOUL_OPEN_DATA_KEY` | `scripts/brokers/fetch.ts`·`scripts/education/fetch-seoul-academies.ts` | 중개사무소·학원 교습소 |
| `VWORLD_API_KEY` | `scripts/fetch-official-prices.ts -- --probe`(시험만) | 공시가격 API 시험 |
| `MAP_ORIGIN_DIR`·`PRETOTYPE_DIR` | `scripts/map/export-snapshot.ts`·`scripts/import-gosi.ts` | 원본 저장소 위치(키 아님) |
| `VITE_MAP_FOCUS_BLUR` | `src/features/map/flags.ts` | 진짜 흐림(운영 빌드는 늘 꺼짐, 넣지 않음) |

`npm run build`는 네트워크를 쓰지 않고 커밋된 public/data만 쓴다. **수집 키는 배포 환경에 필요 없다.**

### 키가 번들에 없는지 검사

- `check:secrets`(postbuild 자동): `.env.local`·환경 변수의 키 6종(`scripts/lib/env.ts SECRET_KEYS`) **값 문자열**을 dist 전체에서 찾고, 있으면 실패한다.
- `check:dist`: 키 **이름**(`VWORLD_API_KEY`·`VWORLD_DOMAIN`·`VWORLD_WMTS_KEY`)·브이월드 데이터 API 주소·개발 미들웨어 표식이 dist에 없어야 통과한다.
- public/data는 수집 결과만 담고 키를 쓰지 않는다(수집 스크립트가 URL에서 키를 지우고 저장, `scripts/lib/env.ts` 가림).

## 2. 브이월드 키 등록 (H-07)

- [ ] 두 키(배경 WMTS 키, 데이터 API 키)의 서비스 URL에 지금 등록된 주소(**localhost:3000 기준**)에 미리보기 `localhost:4180`과 **배포 주소**를 더한다.
- [ ] **등록 전에는 배포본 S13 배경 지도가 뜨지 않고**(타일 요청이 거부되어 빈 화면), 필지 조회가 "잠시 뒤 다시"·오류로 끝난다.
- [ ] `VWORLD_DOMAIN`은 데이터 API 키에 등록한 서비스 URL과 같은 값.
- [ ] (P51R) 공식 참고 WMS 3종은 서버 함수 `/api/wms`가 배경 WMTS 키(`VWORLD_WMTS_KEY`)와 운영 주소(`getPublicOrigin('link')`)로 브이월드 WMS를 부른다 —
      **배경 WMTS 키의 서비스 URL에 운영 주소 `https://propedia-prototype-mcp.vercel.app`이 있어야** 그림이 온다(WMTS 타일은 도메인을 안 봐도 WMS는 본다).
      등록 전에는 레이어 탭 세 줄이 '준비 중'이고, 등록 뒤에는 다시 배포 없이 다음 세션부터 켜진다(D157). 확인: `npm run basemap:check -- <운영 주소>` WMS 단계.
- [ ] 일일 호출 한도 확인(필지 1번 = 연속지적도 1 + 토지 3~5회).
- [ ] `index.html` referrer는 `same-origin`이라 타일 요청에 Referer가 안 간다. 키 확인이 Referer를 보면 S13만 예외를 둘지 정한다.

## 3. 서버 함수와 요청 제한의 한계 (H-09)

| 함수 | 하는 일 | 제한 |
| --- | --- | --- |
| `api/map-config.ts` | 배경 지도 키를 JSON으로 돌려줌(no-store) | 제한 없음 |
| `api/parcel-at.ts` | PNU 또는 좌표 하나로 브이월드 연속지적도 1회 + 토지 3종. 강남구 밖 좌표는 외부 호출 없이 outside | 같은 IP 1초 1회·1분 30회(429 "잠시 뒤 다시 눌러 주세요"), 메모리 캐시 10분·최대 500건, 전체 8초(요청 4초·재시도 1회) |

- **한계**: 요청 제한과 캐시는 함수 인스턴스 메모리 기준이다(`api/_lib/parcelAt.ts`의 `RateLimiter`·`TtlCache`). 서버리스에서는 인스턴스가 여럿 뜨고 자주 새로 시작해 **제한이 인스턴스마다 따로 세지는 약한 제한**이다.
- 대안(한 줄): 공유 저장소(Vercel KV·Upstash 등)로 IP별 카운터를 옮기거나, 호스팅의 요청 제한 기능(Vercel Firewall rate limiting)을 `/api/parcel-at`에 건다.

## 4. 정적 설정 초안

루트에 `vercel.json`이 **이미 있다**(SPA rewrite만):

```json
{ "rewrites": [{ "source": "/((?!data/|assets/|api/).*)", "destination": "/index.html" }] }
```

모자란 것(헤더·캐시·noindex)을 더한 초안을 [docs/vercel.json.draft](vercel.json.draft)에 두었다(**루트에 두지 않음**, 반영은 H-12에서 결정).

**P26 반영(2026-11-16)**: 루트 `vercel.json`에 초안에서 다음만 옮겼다 — 모든 경로 `X-Robots-Tag: noindex, nofollow`·`X-Content-Type-Options: nosniff`·`Referrer-Policy: strict-origin-when-cross-origin`(지시 값, 문서 안 `index.html` meta `same-origin`이 문서 요청에는 우선한다),
`/data/(.*)` 캐시(초안 값 그대로). **CSP는 옮기지 않았다** — 지도 타일·브이월드 요청이 막힐 위험이 있어 초안에만 두고 P27에서 실제 요청을 보고 정한다. `/assets/*` 1년 캐시·`index.html` no-cache도 이번에는 옮기지 않았다(지시 범위 밖).
rewrite는 그대로라 `/api/*`·`/data/*`·`/assets/*`는 index.html로 가지 않는다(tests/p26.test.ts). `check:release -- --preview`의 noindex 검사는 이제 **루트 vercel.json만** 본다.

- SPA 라우팅: `/data/`·`/assets/`·`/api/` 밖은 모두 `index.html`(지금과 같음).
- 헤더: `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`(index.html meta와 같음), CSP 초안.
- CSP 허용 목록(코드에서 뽑음): 외부로 나가는 것은 배경 타일 `https://api.vworld.kr`(img·connect, `src/features/map/map/basemaps.ts`)뿐. 지도 라이브러리는 웹 워커를 `blob:`로 만들어 `worker-src blob:` 필요.
  화면은 React 인라인 style을 써서 `style-src 'unsafe-inline'`이 필요. 글꼴은 번들(`'self'`), 외부 폰트·분석 도구 없음.
- 캐시: `/assets/*`(파일 이름에 해시) 1년 immutable, `/data/**` 1시간 + stale-while-revalidate 1일(데이터 갱신 주기 월 1회 기준 제안), `index.html`은 no-cache.
- 미리보기 배포 noindex: `X-Robots-Tag: noindex, nofollow` — 정식 공개 전 모든 경로에 둔다(공개할 때 지움).

## 5. 배포 전에 막는 항목(블로커)

HUMAN_TODO "1. 배포 전 필수"에서 뽑았다.

**P26(2026-11-16 영현님 결정 블록)**: H-08 확인(confirmed). 미리보기 한정 보류(`waived_preview`) 9건: H-01·H-02·H-04·H-05·H-06(레이어 꺼서 배포하지 않음)·H-09·H-10·H-14·H-51 — 정식 공개 전에는 모두 다시 필요하다.
H-13 (a) 그대로 push + 백업 bundle(P26에서 실행). H-12 GitHub push 뒤 Vercel 연결 대기, H-07은 배포 주소가 생긴 뒤.

- [ ] **H-01** (미리보기 보류) 숫자를 내는 미검증 규칙 원문 대조(LTV·DSR·가격 구간·스트레스·이자소득세율 등 10개 + P23 D5로 확인 전으로 되돌린 가정 5개·현실화율 3개 = 18개).
- [ ] **H-02** (미리보기 보류) 미검증 규칙의 "확인 전" 표시 점검 — P20에서 S10 세후 금리 줄을 포함해 빠졌던 곳에 표시를 더했고 tests/rule-badges.test.tsx가 강제한다. 사람 눈 확인만 남음.
- [x] **H-03** 중개사무소 대표자 성명 표시 범위 — **끝남(P24, D7-a 표시하지 않음, confirmed 2026-11-16)**. `npm run build:brokers`는 이 결정이면 늘 대표자 필드를 뺀다(S15는 모든 사무소에 "등록 정보 확인" 링크).

### 배포 직전 마지막 확인 명령

```
npm run build
npm run check:release
```

`check:release`(scripts/check-release.ts)는 data-src/release-gates.yaml의 관문(H-01~H-14·H-51)을 표로 보이고 **열린 관문이 하나라도 있으면 실패(종료 코드 1)** 한다.
관문과 상관없이 늘 dist의 /dev 화면·프리셋·vendor, dist·public/data의 키 값, "H-03이 열려 있거나 결정이 '표시하지 않음'인데 dist에 대표자 이름이 있음"(막힘)을 본다.
열린 관문이 있으면 늘 실패하므로 일반 `npm test`·CI에는 넣지 않았다. 관문을 닫는 것은 영현님이 yaml에서 `status: confirmed`·`confirmed_on`·`confirmed_by`를 채우는 방식이다.
- [ ] **H-04** (미리보기 보류) 한국은행 ECOS 이용 조건(KOSPI·금리·환율).
- [ ] **H-05** (미리보기 보류) 학교·학구도·상가정보·도서관·학원 교습소 자료 이용 조건 원문 확인.
- [ ] **H-06** (미리보기 보류 — 레이어 꺼서 배포하지 않음, `FEATURES.refLayers=false`) 참고 레이어(서울플랜+·의제처리구역) 공공누리 4유형 — 빼거나 허락.
- [ ] **H-07** 브이월드 키 도메인 등록 + Vercel 환경 변수 3종.
- [x] **H-08** 원칙 1 예외(배경 타일·필지 조회 서버 함수) 승인 — **끝남(P26, 2026-11-16, 서버 함수 2개 PNU·경위도만 브이월드로, confirmed)**.
- [ ] **H-09** (미리보기 보류 — 비공개 링크, 인스턴스 메모리 제한 유지) 서버 함수 요청 제한 방식 결정(위 3).
- [ ] **H-10** (미리보기 보류) 골드셋 53개 검토(eval:matching).
- [x] **H-11** REVIEW_CHECKLIST.md 검토 완료 — **끝남(P25, 2026-11-16, 이슈 없음, confirmed)**.
- [ ] **H-12** 저장소·Vercel 프로젝트 연결과 vercel.json 반영 결정 — P26: 루트 vercel.json 반영(4절), GitHub 비공개 저장소 push, Vercel 연결 대기([deploy/VERCEL_PREVIEW.md](deploy/VERCEL_PREVIEW.md)).
- [x] **H-13** 첫 push 전 백업 브랜치 삭제 — **끝남(P26, 결정 (a) 그대로 push + 백업 bundle, confirmed)**(6절).
- [ ] **H-14** (미리보기 보류) 금융회사 로고(상표) 표시 범위 확인 — 확인 전 배포라면 `bankLogos=false`도 선택지.
- [ ] **H-51** (미리보기 보류) 서울 열린데이터 OA-23037 이용 조건 원문 확인(P24에서 H-03과 나눔, brokers.json·brokers-detail.json).
- [ ] **H-52** (P29, 보류 가능·아직 open) 쉬운 설명 원고 검토 — 용어 사전 58개, docs/review/GLOSSARY_REVIEW.md. 설명 창마다 "쉬운 설명(검토 전)" 표시.
- [ ] **H-53** (P30, 보류 가능·아직 open) 규제 정보 원문 대조 — data-src/regulations.yaml 3건, 2026년 12월 정부 결정 직후 갱신. 규제 문구마다 "확인 전" 표시.
- [x] **H-54** (P34 → P42h-2 confirmed 2026-11-23, 영현 결정 "전부 허용") 건축물대장·GIS건물통합정보 이용 조건, 대표 사용승인일·높이 추정 기준, 동별 건물 파일 배포 — 건물 파일을 저장소·배포에 넣고 `FEATURES.buildingFiles` true(3D 켜짐).
- [ ] **H-55** (P36, open·미리보기 조건부 통과) 조감도·이미지 권리 — `public/renderings/`에 이미지가 0개면 미리보기를 막지 않음(`check:release -- --preview`가 확인).
- [ ] **H-56** (P36, open·미리보기 조건부 통과) 미래 건물 검토 — 결과 파일 모든 사업·도형에 검토 상태가 있으면 미리보기를 막지 않음. 정식 공개 전 모두 검토 끝.
- [ ] **H-57** (P52 문서 등록, 미리보기 막음 — `check:release` 동작은 P53) 목적별 규칙 확인 — 규칙마다 원문 링크·`verified`·`checked_on`. 계획서 v5.2의 "H-55".
- [ ] **H-60** (P58, 미리보기 막음 — `data-src/land-price/SOURCE.json` verified 전까지) 공시지가 데이터 확인(원칙 5 예외 — OA-1180 수동 1회 수집) — 예외 범위·이용 조건 표기·표본 3단지 원문 대조.
- [ ] **H-61** (P60, 미리보기 막음 — 모든 계획 모형 기록이 `confirmed: true`가 될 때까지) 계획 모형(동별 3D 추정 모형) 확인 — 출처 권리·겹쳐 보기·층수 출처·고시 대조·배치도 버전.
- [ ] **H-62** (A01, 미리보기에서도 보류 불가) 원칙 1 개정 승인 — A08(서버) 시작 전. 승인 전에는 서버 저장 코드를 만들지 않는다.
- [ ] **H-63** (A01, 미리보기 보류 가능·운영 공개 막음) 새 배포 환경 준비 — 새 GitHub 비공개 저장소·새 Vercel 프로젝트·`PUBLIC_SITE_URL`·브이월드 새 주소 등록·Upstash 키. 확인 전에는 배포 스크립트가 멈춘다.
- [ ] **H-64** (A02, 미리보기 보류 가능·운영 공개 전 필요) 통근 목적지 확정 — data-src/commute-hubs.yaml 초안 20곳(A03부터 20곳 모두 좌표 있음 — 역사마스터 OA-21232).
- [ ] **H-65** (A03, 미리보기 보류 가능) 공공데이터포털 공동주택 관리비 활용 신청·키 넣기 — 승인 전 관리비 사실은 unknown.
- [ ] **H-66** (A03, 미리보기 보류 가능) 경로 API 이용 조건 확인·키 발급 — 확인 전 통근 시간 사실은 unknown(직선거리로 짐작하지 않음).
- [ ] **H-67** (A03, 미리보기 보류 가능) 브이월드 공동주택가격 결과 저장 허용 확인 — 확인 전 공시가격 사실은 unknown(카드 '준비 중').
- [ ] **H-68** (A04, 미리보기 보류 가능 · 유료 베타 A13 전 필요) 리스트업 기대 결과 사람 확인 — docs/review/LISTUP_PRESETS.md를 보고 tests/listup/expected/*.json `human_checked`에 날짜.
- [ ] **H-69** (A05, 미리보기 보류 가능 · 유료 베타 A13 전 필요) 리스트 화면 사용 테스트 — 미리보기(H-63) 뒤 팀원 5명이 `/list`의 순서·빠진 이유를 설명할 수 있는지.
- [ ] **H-70** (A09a, 미리보기 보류 가능 · 유료 베타 A13 전 필요) 확인 요청 동의 문구 법률 검토 — data-src/consent-texts.yaml 초안, 검토 전에는 `/check/new` 보내기 비활성.
- [ ] **H-71** (A11a-1, 미리보기 보류 가능 · 실제 통화 A11 전 필요) 공휴일 수동 목록 확인 — data-src/holidays-manual.yaml, 확인 전에는 canPlaceCall이 HOLIDAY_DATA_MISSING으로 모든 통화를 막음.
- [x] **H-72** (A10, 위임 확인 2026-12-02) 확인 요청 결제 가격 — 프로토타입 임시값 4,900원·최대 5건, data-src/pricing.yaml.
- [ ] **H-73** (A10, 미리보기 보류 가능 · 유료 베타 A13 전 필요) 토스페이먼츠 결제 연동 — 테스트 키·위젯 화면, 실결제는 통신판매업 신고·H-62b 뒤.
- [ ] **H-74** (A13d, 미리보기 보류 가능 · 비공개 베타 전 필요) 베타 전 메일 발송(외부 SMTP) 연결 — 팀원 테스트는 카카오 로그인 기본(D379), 목표 2027-01-25.

> A01부터 이 문서의 운영 배포 절차(원본 `propedia-prototype-mcp` 프로젝트 대상)는 이 저장소(`propedia-prototype-bot`)에 적용하지 않는다(CLAUDE.md 0).

## 6. 배포 직전 정리 (명령은 적기만, 실행하지 않음)

결정(P26, 2026-11-16 영현님 결정 블록): **D6 (a) 그대로 push(main만), 백업 브랜치는 저장소 밖 git bundle로 보관 후 삭제.** (P23까지는 보류였다.)

P26 실행 기록:
- 백업: `git bundle create ../propedia-backups/before-coord-purge-20261116.bundle backup/before-coord-purge` → `git bundle verify` 통과(ref 1개 `refs/heads/backup/before-coord-purge` = 781ea2d, 완전한 이력), 15,912,071바이트(약 15.9MB).
  그 뒤 `git branch -D backup/before-coord-purge`(원격에는 없었음).
- **복원 방법**: `git clone ../propedia-backups/before-coord-purge-20261116.bundle propedia-backup-restore`(저장소 밖 아무 폴더). 브이월드 지오코더 좌표(저장 금지 조건)가 들어 있으니 원격에 올리지 않는다.
- push 전 이력 검사(`main` 커밋 43개, 값은 메모리에서만 비교): `.env.local` 키 값 일치 없음(`VWORLD_DOMAIN` 값은 `http://localhost:3000`이라 문서·테스트에 나오지만 비밀 값 아님),
  키 형태 패턴은 localStorage 키 상수·ORIGIN.md sha256뿐, 지운 지오코더 좌표 파일(`data-src/derived/geocode*.json`) 없음·좌표 숫자 908개 일치 0, 스크립트 `scripts/geocode-complexes.ts`만 옛 커밋에 있음(좌표 없음).
  **멈춤**: `.env.example`이 3개 커밋(139dec5·dc08003·b74b5ba)에서 추적됨(키 값 칸은 모두 비어 있고 `VITE_DASHBOARD_URL` 공개 주소 하나) → 지시의 멈춤 조건이라 push하지 않았다.
- 원격 확인(읽기만): `gh auth status` 로그인됨, `younghyun325-commits/propedia-prototype-front`는 PRIVATE·비어 있음. `origin`은 이미 이 주소.

- [ ] 백업 브랜치 `backup/before-coord-purge` 삭제 여부(H-13) — 브이월드 지오코더 좌표가 남아 있다.
  ```
  git branch -a                                   # backup/before-coord-purge 확인
  git branch -D backup/before-coord-purge         # (실행은 지시 후)
  ```
- [ ] **이력 정리 여부(영현님 결정)** — P19 커밋 b7a2f26에 검토 스크린샷 PNG 83장(약 26MB)이 들어 있다. P20부터는 추적하지 않지만(.gitignore) 이력에는 남아 있고, `.git`은 약 52MB다.
  - 선택지 ① **그대로 push**: 이력은 손대지 않는다. 원격 저장소가 처음부터 약 52MB.
    ```
    git push -u origin main          # (실행은 지시 후, H-12·H-13 뒤)
    ```
  - 선택지 ② **새 저장소에 정리된 이력으로 올리기**: 지금 트리를 첫 커밋 하나로 새 저장소에 올린다(기존 저장소·이력은 로컬에 그대로 둠).
    ```
    git worktree add ../propedia-clean main           # 지금 main 트리를 다른 폴더로
    cd ../propedia-clean && git checkout --orphan clean && git commit -m "Propedia Front 첫 공개 커밋"
    git push <새 원격> clean:main                      # (실행은 지시 후)
    ```
    이력(P0~P20 커밋)은 원격에 올라가지 않는다. 백업 브랜치·지오코더 좌표가 든 옛 커밋도 함께 빠진다.
- [ ] 커밋 기록에 좌표 원본·키가 없는지 확인
  ```
  git log --all --oneline -- data-src/derived/geocode-cache.json data-src/derived/geocode.json   # main만 남기면 결과 없음이어야 함
  git log -p --all -S "geocode" -- public/data | head                                          # 지오코더 흔적
  git grep -n -I -E "(ECOS|FINLIFE|DATA_GO_KR|VWORLD|SEOUL_OPEN_DATA)[A-Z_]*=" $(git rev-list --all) -- . ':!*.md' | head   # 키 값 대입
  git log --all --format=%H | while read c; do git ls-tree -r --name-only $c | grep -E "\.env(\.|$)"; done | sort -u         # .env 파일이 커밋된 적 있는지(bash)
  ```
- [ ] `vendor/map-origin/`이 빌드에 안 들어가는지: `npm run build && npm run check:dist -- --strict`(vendor 표식·경로 검사, tsconfig·eslint·vitest 제외 설정).
- [ ] `.env*`가 `.gitignore`에 있는지: `.gitignore`의 `*.local`이 `.env.local`을 막는다. `git check-ignore -v .env.local`로 확인. `.env`(접미사 없음)를 쓰지 않는다.
- [ ] 개발 전용 화면(`/dev/*`)·프리셋·데이터 현황이 dist에 없는지: `npm run check:dist -- --strict`(`/dev/preset`·`/dev/status`·프리셋 표식·`data-status.json` 포함).

## 7. 배포 후 확인 목록

- [ ] 직접 주소 진입: `https://…/analyze/map`(S13), `https://…/analyze/call-prep`(S16), `https://…/sources`가 새로고침해도 열린다(SPA rewrite).
- [ ] 지도 바탕: S13 배경 타일이 뜬다(안 뜨면 H-07 도메인 등록).
- [ ] 서버 함수 응답: `/api/map-config`가 `{"key": …}`, S13에서 필지를 누르면 `/api/parcel-at?pnu=…` 200과 토지 정보.
- [ ] 요청 제한: 같은 필지를 1초 안에 연달아 누르면 429와 "잠시 뒤 다시 눌러 주세요"(인스턴스가 여럿이면 안 걸릴 수 있음 — 3의 한계).
- [ ] 모바일 폭: 앱은 최소 폭 900px라 휴대폰에서는 가로 스크롤이 생긴다. 안내 문구가 필요한지 본다.
- [ ] 개발자 도구 네트워크: REVIEW_CHECKLIST 4장 허용 요청 표 밖의 요청이 없는지.
- [ ] `X-Robots-Tag: noindex`(미리보기 배포)가 응답 헤더에 있는지.

## 8. 미리보기 배포 → 정식 공개 두 단계

(P25) 배포는 두 단계로 나눈다. 관문별 판단과 영현님 답 칸은 [docs/review/GATES.md](review/GATES.md). 이번 작업에서는 어떤 관문도 보류(`waived_preview`)로 바꾸지 않았다.

### 1단계: 미리보기 배포(링크를 아는 사람만, 검색 제외)

- 관문 기준: 모든 관문이 `confirmed`이거나, `preview_waivable: true`인 관문은 `status: waived_preview`(+ `waived_on`·`waived_by`·`reason`)여도 된다.
  `preview_waivable: false`인 H-07·H-08·H-12·H-13은 미리보기에도 `confirmed`가 필요하다.
- 미리보기 필수 설정: 응답에 `X-Robots-Tag: noindex`. 검사는 `docs/vercel.json.draft` 또는 루트 `vercel.json`에 있으면 통과하지만, **실제 헤더는 루트 vercel.json만** 실린다(H-12에서 반영 결정).
- 돌릴 명령과 통과 조건:
  ```
  npm run verify                       # 통과(lint·test·build·check:dist --strict·check:secrets·review:expected --check)
  npm run build
  npm run check:release -- --preview   # 종료 코드 0: 미리보기에서 막는 관문 0, 추가 검사(dist /dev·프리셋·vendor, 키 값, H-03 대표자, noindex) 문제 없음
  ```
- 올린 뒤: 7장 확인 목록 + 응답 헤더에 `X-Robots-Tag: noindex`.

### 2단계: 정식 공개

- 관문 기준: **모든 관문 `confirmed`**(`waived_preview`는 정식에서 열린 관문으로 센다). 보류했던 관문을 모두 확인해 닫는다.
- 공개 전에 `X-Robots-Tag: noindex`를 지운다(4장). H-09 요청 제한 방식을 정한 대로 적용한다.
- 돌릴 명령과 통과 조건:
  ```
  npm run verify                       # 통과
  npm run build
  npm run check:release                # 종료 코드 0: 열린 관문 0, 추가 검사 문제 없음
  ```
