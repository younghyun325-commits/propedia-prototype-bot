# INVENTORY — propedia-prototype-bot 현재 코드 조사 (A00)

**조사 기준:** 원본 `propedia-prototype-front - MCP` 커밋 `49a8fda`(브랜치 `v3-mcp` = `main`, P63-2d 공개 기록), 조사일 2026-11-30.
복제본 `propedia-prototype-bot`의 HEAD도 같은 `49a8fda`이고, 두 폴더의 파일(node_modules·.git 제외 9,149개)은 경로·크기가 모두 같았다.
기준점 태그 `freeze-v5.2-p51s`(로컬, 원본·복제본 모두 `49a8fda`).

> 주의 — 이름과 실제가 다르다: 태그 이름은 "P51S"지만 원본은 P51S(2026-11-26) 뒤로 **P52~P63-2d까지 커밋돼 있고 운영 배포(2026-11-30)까지 끝난 상태**다.
> 이 문서는 P51S 시점이 아니라 **지금(P63-2d) 코드**를 조사했다.

같은 폴더의 `INVENTORY-tests.tsv`에 테스트 파일별 테스트 수가 있다(12절).

---

## 1. 라우트 전체

기본 빌드는 **P38 대시보드 모드**다(`src/router.tsx` `dashboardRoutes`, `src/config/home.ts`). `VITE_LEGACY_HOME=1`로 빌드할 때만 P37 구조(S01~S17 모두 AppShell 안)로 돌아간다.

| 주소 | 화면 파일 | S 번호 | 기본 빌드에서 | 지연 로드 |
|---|---|---|---|---|
| `/` | `src/pages/dashboard/DashboardPage.tsx` (셸 `src/components/DashboardShell.tsx`) | S01·S12·S13을 흡수 | 첫 화면(지도 대시보드) | 예(`lazyScreens.tsx`) |
| `/settings` → `/settings/funding` | `src/pages/settings/SettingsPage.tsx` | S02~S11을 흡수 | 설정 화면(`?step=S0x`로 단계) | 예 |
| `/settings/:menu` | 같은 파일 | — | 메뉴 `funding`·`opportunity` 등 | 예 |
| `/analyze/conditions` | `pages/analyze/S01ConditionsPage.tsx` | S01 | `/`로 보냄(`HiddenRedirect`) | 예 |
| `/analyze/funding` | `S02FundingPage.tsx` | S02 | `/settings/funding?step=S02` | 예 |
| `/analyze/funding/common` | `S03LoanCommonPage.tsx` | S03 | 설정으로 | 예 |
| `/analyze/funding/no-loan` | `S04NoLoanPage.tsx` | S04 | 설정으로 | 예 |
| `/analyze/funding/credit` | `S05CreditPage.tsx` | S05 | 설정으로 | 예 |
| `/analyze/funding/mortgage` | `S06MortgagePage.tsx` | S06 | 설정으로 | 예 |
| `/analyze/funding/credit-products` | `S07CreditProductsPage.tsx` | S07 | 설정으로 | 예 |
| `/analyze/funding/mortgage-products` | `S08MortgageProductsPage.tsx` | S08 | 설정으로 | 예 |
| `/analyze/funding/result` | `S09FundingResultPage.tsx` | S09 | 설정으로 | 예 |
| `/analyze/opportunity` | `S10OpportunityPage.tsx` | S10 | `/settings/opportunity` | 예 |
| `/analyze/required-return` | `S11RequiredReturnPage.tsx` | S11 | `/settings/opportunity` | 예 |
| `/analyze/regions` | `S12RegionsPage.tsx` | S12 | `/`로 보냄 | 예 |
| `/analyze/map` | `S13MapPage.tsx` (안에서 `features/map/MapScreen` 지연) | S13 | `/`로 보냄 | 예 |
| `/analyze/favorites` | `S14FavoritesPage.tsx` | S14 | 그대로(AppShell) | 예 |
| `/analyze/agents` | `S15BrokersPage.tsx` | S15 | 그대로 | 예 |
| `/analyze/call-prep` | `S16CallPrepPage.tsx` | S16 | 그대로 | 예 |
| `/analyze/call-log` | `S17CallLogPage.tsx` | S17 | 그대로 | 예 |
| `/sources` | `src/pages/SourcesPage.tsx` | — | 공개 | 예 |
| `/glossary` | `src/pages/GlossaryPage.tsx` | — | 공개(P29 용어 사전) | 예 |
| `/dev/*` (rules·calc·data·complexes·goldset·estimates·gosi·map-status·map·preset·status) | `src/pages/dev/*` | — | **개발 서버에서만** | 예 |
| `*` | `src/pages/NotFoundPage.tsx` | — | 404 | 예 |

- 화면 목록 한 곳: `src/screens.ts`(id·path·step 1~7·title), 화면 컴포넌트: `src/lazyScreens.tsx`, 숨김 규칙: `src/config/home.ts` `SCREEN_HANDLING`.
- 숨긴 주소로 들어오면 한 번 안내: "화면이 지도 중심으로 바뀌었어요. 계산 기능은 설정에 있어요."
- 관심 단지 → 중개사무소 → 통화 흐름은 S14~S17 말고도 **대시보드 인스펙터 카드로 이미 들어가 있다**(P43, `src/features/interest/InterestFlow.tsx`).
- `/pro` 주소는 **없다**(새 계획에서 만들 주소).

## 2. `src/` 구조

| 폴더 | 파일 수 | 줄 수(ts·tsx·css·json) | 하는 일 |
|---|---:|---:|---|
| `src/` (루트) | 7 | 624 | App·router·screens·lazyScreens·main |
| `src/components/` (+하위 9개) | 44 (+50) | 3,741 (+5,560) | 셸(AppShell·DashboardShell·Sidebar·TopBar), 조건 칩·패널(`conditions/` 13개), 폼, 신호등 배지(`fit/`) 등 |
| `src/config/` | 28 | 2,322 | 기능 스위치, 선호 조건, 색·무늬, 문구 예산, 금지어 예외 |
| `src/data/` | 40 | 3,921 | 자료 스키마(zod)·로더 |
| `src/domain/` | 24 | 3,529 | 조건 양식·링크, 좋은 점/아쉬운 점, 목적(purpose), 동별 집계 |
| `src/engine/` (+`conditions/`) | 40 (+9) | 8,982 (+1,239) | 순수 계산(아래 표) |
| `src/features/interest/` | 5 | 665 | 관심 단지 흐름 카드(P43) |
| `src/features/map/` (+14개 하위) | 5 (+158) | 1,039 (+약 24,700) | 지도·인스펙터·좌측 패널·3D·계획 모형 |
| `src/lib/` | 88 | 9,347 | 화면 모델·문구·통화 대본(`callScript.ts`)·금지어(`wording.ts`) |
| `src/mcp/` | 7 | 1,398 | MCP 서버(7절) |
| `src/pages/` (+analyze·dashboard·dev·settings) | 3 (+43) | 316 (+15,652) | 화면 |
| `src/store/` | 12 | 2,349 | zustand(3절) |

### `src/engine/` 내보내는 함수

반환 타입 이름은 대부분 `Calc<T>`(계산 + 근거 trace, `engine/trace.ts`)이다. "테스트"는 그 파일을 직접 import하는 테스트 파일 수(간접 사용은 세지 않음).

| 파일 | 줄 | 내보내는 함수 | 테스트 |
|---|---:|---|---:|
| `finance.ts` | 165 | annualPayment, principalFromAnnualPayment, monthlyPayment, remainingBalance, amortizationSchedule, repaymentSchedule, 반올림 함수들(roundMan·floorTo100·ceilTo100 …) | 0(직접) |
| `loan.ts` | 579 | existingAnnualDebtService, **dsrHeadroom, mortgageLimit, ltvPreview**, creditLimit, fundingPlan | 1 |
| `maxPrice.ts` | 136 | **searchMaxPrice, maxAffordablePrice** | 0(직접) |
| `loanFit.ts` | 142 | loanFitLimit(파랑 판정용 대출 추정) | 1 |
| `funding.ts` | 253 | maxPriceWithDeposit, **fundsNeeded**, fundsNeededRange, depositForRow, depositRangeForRow, acqCostRateFromRules | 3 |
| `fundingMix.ts` | 533 | loanSteps, splitLoan, fundingMix, nearestRows | 1 |
| `opportunity.ts` | 433 | stockRuleKeys, breakEvenRent, requiredGrowth, loanCashflows, opportunityCost, convertedRent | 2 |
| `rentAdjust.ts` | 155 | adjustedJeonse, adjustedJeonseRange, jeonseRatio, areaMismatchAfterAdjust, indexChangeOver | 1 |
| `geoDistance.ts` | 43 | haversineM, nearestOf, countWithin | 4 |
| `brokersNear.ts` | 110 | sortNearBrokers, brokersNear | 1 |
| `regions.ts` | 1,287 | computeRegions, dongItems, sortRegions, filterRegions, coverageLine … (법정동 집계) | 9 |
| `flow.ts` | 198 | nextScreen, prevScreen, progress, buildPath … (S01~S17 단계 흐름) | 4 |
| `fit.ts` | 767 | **classifyComplex, classifyAll**, countByStatus, fitBandsOf, selectedPrefs … (신호등) | 58 |
| `fitCoverage.ts` | 228 | coverageOf, coverageList, groupByPrice, bottomReason … (충족률) | 8 |
| `preferenceJudge.ts` | 146 | judgeStation, judgeNewBuild, judgeLargeComplex, judgePref | 3 |
| `typeLens.ts` | 63 | judgeTypeLens, typeLensText(유형 칩 3개) | 6 |
| `matchCount.ts` | 129 | countMatchingComplexes, mustEduKeys | 13 |
| `education.ts` | 137 | judgeEducation, judgeEduItem, academyCount | 2 |
| `estimate.ts` | 715 | 시세 추정 빌드용(selectMethod, chooseConfig, backtestPeriods …) | 6 |
| `areaInfo.ts`·`areaBand.ts` | 265·70 | 평형 정보·평형대 | 6·8 |
| `age.ts` | 99 | classifyAge, ageSentence(건물 나이) | 6 |
| `regionFlags.ts` | 150 | jeonseRatioFlags, convRateFlags, rebuildNote | 2 |
| `rules.ts` | 80 | activeRules, getRule, requireRatio, priceBandCap, isBlocked | 0(직접) |
| `products.ts` | 95 | listProducts, representativeRate | 0(직접) |
| `stats.ts`·`trace.ts`·`ruleSpy.ts`·`placeAddress.ts`·`types.ts` | — | 통계·근거 기록·규칙 사용 기록 | 1~18 |
| `conditions/` 9개 | 1,239 | profile(emptyProfile·reconcileProfile …), merge, relax(relaxOptions), share, derive, notice, fields | 1~48 |

## 3. 저장(zustand)

| 항목 | 값 |
|---|---|
| persist 이름(localStorage 키) | `propedia-analysis-v1` (`src/store/analysis.ts` `ANALYSIS_STORAGE_KEY`) |
| 저장 버전 | **16** (`ANALYSIS_STORE_VERSION`) |
| 다른 저장 키 | `propedia-ui`(uiPrefs, 지도·패널 상태), `propedia-budget-popup-closed`(conditionUiStore) |
| 섹션(AnalysisSections) | conditions, listing, preferences, funding, loanCommon, credit, mortgage, selectedProducts, opportunity, assumptions, regions, map |
| 그 밖에 저장하는 필드 | analysisId, updatedAt, recent(최근 분석), nav, favorites, contactPlan, callPrep, callLogs, interestAsked, **conditionProfile**, **purpose**, pathTouchedByUser, **purposeAnswers** |
| 마이그레이션 | v1 버림 → v2·v3(P12 섹션) → v4(mapBjd 이동) → v5(favorites) → v6(예금 기준) → v7 → v8(연락 준비) → v9~v11·v13·v14(conditionProfile, 역 기준 섹션) → **v15(purpose, P53)** → **v16(purposeAnswers, P56)**. 함수 `migrateAnalysisState` |
| 손상 복구 | `src/store/recovery.ts` `createRecoveringStorage`: 깨진 JSON → 기본값, 알 수 없는 필드 버림, 섹션 단위 기본값, 미래 버전은 형식 맞는 부분만 살림. 원본은 `propedia-backup-손상-<시각>` 키 1개에 보관, 화면에 한 번 안내(`RecoveryNotice`) |

## 4. 데이터

### `public/data/**` (전체 42MB, git에 들어 있음)

기준일은 파일 머리의 `base_date`·`as_of`·`base_month`·`generated_at` 중 있는 값. 자세한 기준일은 `docs/DATA_ASOF.md`.

| 파일 | 크기 | 기준일 | 만드는 스크립트(CLAUDE.md 3절·npm 스크립트 기준) |
|---|---:|---|---|
| `gangnam/complexes.json` (아파트 713) | 368KB | 2026-11-14 | `build:gangnam`(fetch:complexes → fetch:trades → build:coords → match:complexes → load:official 다음) |
| `gangnam/trades.json`·`rents.json`·`presale-trades.json`·`stats.json` | 255·146·9·35KB | 2026-11-14 | `build:gangnam` |
| `gangnam/officetels.json`·`officetel-trades.json`·`officetel-rents.json` | 82·105·33KB | 2026-11-14 | `build:gangnam` |
| `gangnam/officetels-complexes.json` (오피스텔 218) | 91KB | 2026-11-15 | `build:officetels` |
| `gangnam/estimates.json` (아파트 시세 추정) | 849KB | 2026-10 | `build:estimates` |
| `gangnam/officetel-estimates.json` | 408KB | 2026-10 | `build:officetel-estimates` |
| `gangnam/index.json` (가격 지수) | 12KB | 2026-10 | `build:estimates` |
| `gangnam/rent-compare.json`·`officetel-rent-compare.json` | 614·197KB | 2026-11-15 | `build:rents` |
| `gangnam/rent-ranges.json` | 65KB | 2026-11-13 | `build:rent-ranges` |
| `gangnam/gosi.json` | 41KB | 2026-11-14 | `import:gosi`(pretotype 추출 결과) |
| `gangnam/gosi-plain.json`·`future-projects.json`·`future-buildings.geojson`·`gosi-feed-inbox.json` | 9·13·2·3KB | — | `build:gosi-plain`, `future:build` |
| `gangnam/complex-education.json`·`school-zones.geojson` | 595·48KB | 2026-11-16 | `build:education` |
| `gangnam/brokers.json`·`brokers-detail.json`·`bjd-adjacency.json` | 523·328·1KB | 2026-11-16 | `build:brokers` |
| `gangnam/complex-points.json` (단지 대표점) | 66KB | — | `build:points` |
| `gangnam/complex-station.json`·`complex-transit.json` | 84·194KB | — | `build:station` |
| `gangnam/complex-areas.json`·`complex-units.json` | 286·1KB | —·2026-11-20 | `build:areas`, `build:register` |
| `gangnam/complex-footprints.json`·`complex-buildings.json` | 530·1,216KB | —·2026-11-09 | `build:footprints` |
| `gangnam/complex-parcels.json` | 401KB | — | `build:parcels` |
| `gangnam/complex-land-price.json` | 1,941KB | — | `build:land-price` |
| `gangnam/complex-floorplans.json`·`complex-pnu-overrides.json` | 0·0KB | — | `build:floorplans`, `build:pnu-overrides` |
| `gangnam/buildings/` (동별 건물 15개) | 9,776KB | — | `build:buildings` |
| `map/**` (원본 지도 스냅샷: apartments 685·feature 685·layers 18·manifest·SNAPSHOT 등) | 약 17MB | 2026-11-16 | `map:export`(vendor/map-origin → 스냅샷) |
| `massing/` (계획 모형 2개 + index) | 33KB | — | `build:massing` |
| `pages/D1·D5·D6·D7·D9·D10` (고시 원문 쪽 이미지 22장) + manifest | 약 2.7MB | — | `import:pages` |
| `rules.json` | 31KB | 2026-11-21 | `build:rules` (← `data-src/rules.yaml`) |
| `regulations.json` | 5KB | — | `build:regulations` (← `data-src/regulations.yaml`) |
| `persona-rules.json`·`type-lenses.json` | 14·3KB | — | `build:persona-rules` (← `data/rules/*.yaml`) |
| `rates.json`·`indices.json` | 21·3KB | 2026-11-13·2026-09 | `fetch:rates`, `build:indices` |
| `products/{credit,deposit,mortgage,savings}.json` | 25·688·102·380KB | 2026-11-14 | `fetch:products` |

### `data-src/`

| 파일·폴더 | 내용 |
|---|---|
| `rules.yaml` | 규제·비율·계산 가정 **48개 규칙**. `verified: true` **0개**, `verified: false` 48개(H-01 미검증, 프로토타입 일괄 승인 범위 밖) |
| `regulations.yaml` | 규제 지정 정보(토허·조정지역 등) |
| `release-gates.yaml` | 공개 관문 23개(13절) |
| `gangnam-bjd.yaml`·`name-aliases.yaml`·`officetel-overrides.yaml`·`complex-pnu-overrides.yaml`·`brand-map.yaml`·`ecos-series.yaml`·`official-apt-layout.yaml` | 매칭·코드표 |
| `future/*.yaml` | 계획 사업(은마·도곡개포한신·압구정6-1 한양7차·일원대청 북 모아타운) |
| `land-price/` | 공시지가 받은 기록(SOURCE.json) |
| `manual/` | 사람이 넣는 원자료(gosi-inbox·gosi-plain·gosi-review·floorplans·renderings·parcel-exclude·massing 등). `brokers-raw`·`education-raw`·`gis-building`·`indices-raw`·`official-apt`·`massing/_sources`는 git 밖(15절) |
| `derived/` | 중간 결과(`rents*.json`·`gosi-text/`는 git 밖) |
| `raw/` | API 원응답(git 밖, 1,629개) |
| `logos/`·`review/` | 금융사 로고, 미매칭 CSV |
| `data/rules/persona-rules.yaml`·`type-lenses.yaml` (저장소 루트 `data/`) | P53 목적별 규칙 원본, P55 유형 칩 |

## 5. npm 스크립트

스크립트가 103개라 묶어서 적는다(전체는 `package.json`).

| 묶음 | 스크립트 | 하는 일 |
|---|---|---|
| 개발·빌드 | `dev`·`predev`, `build`·`prebuild`·`postbuild`, `preview`, `build:review` | prebuild가 rules·pnu-overrides·regulations·gosi-plain·points·station 등을 먼저 만든다. postbuild = check:secrets. build:review = 검토용 dist-review |
| 검사 | `verify`, `verify:quick`, `test`, `lint`, `typecheck`, `check:eol`, `check:dist`, `check:secrets`, `check:release`, `check:persona-rules`, `check:media`, `check:land-price`, `check:massing`, `future:check`, `review:expected:check` | 아래 verify 순서 |
| 데이터 받기 | `fetch:rates`·`fetch:products`·`fetch:all`·`fetch:complexes`·`fetch:trades`·`fetch:gangnam`·`fetch:indices`·`fetch:education`·`fetch:academies-seoul`·`fetch:brokers`·`fetch:register`·`fetch:parcels`·`fetch:land-price`·`gosi:fetch` | 공공 API·파일 → `data-src/raw`·`derived`(키 필요) |
| 데이터 만들기 | `build:rules`·`build:gangnam`·`build:coords`·`match:complexes`·`load:official`·`build:estimates`·`build:officetels`·`build:officetel-estimates`·`build:rents`·`build:rent-ranges`·`build:deposit`·`build:indices`·`build:education`·`build:brokers`·`build:register`·`build:areas`·`build:station`·`build:points`·`build:footprints`·`build:parcels`·`build:buildings`·`build:gosi-plain`·`build:regulations`·`build:pnu-overrides`·`build:persona-rules`·`build:floorplans`·`build:land-price`·`build:massing`·`import:gosi`·`import:pages`·`import:logos`·`future:build`·`future:fixture`·`map:export`·`map:summary` | `public/data/**` 생성(네트워크 없음) |
| MCP | `build:mcp`, `mcp:smoke`, `mcp:check-remote` | 서버 묶음(`api/_lib/mcpBundle.js`), 포트 없이 호출 시험, 운영 확인 |
| 검토·보고 | `review:screens`, `review:expected`, `review:feasible`, `review:terms`, `review:glossary`, `report:data`, `report:rules`, `report:colors`, `size:report`, `size:compare`, `capture:prod`, `list:my-todo`, `list:gate-sheets`, `list:media-gaps`, `list:land-price-gaps`, `release:rehearse`, `basemap:check`, `vworld:diag`, `eval:matching`, `backtest:estimates`, `confirm:official`, `diag:jeonse`, `diag:stale` | 캡처·보고서·진단 |
| 자료 추가 | `add:rendering`, `add:floorplan`, `add:massing`, `massing:overlay`, `gosi:extract` | 사람 자료 넣기 |

**`verify`(scripts/verify.ts) 실제 순서**: build:mcp --check → check:eol → lint → test → build → check:dist --strict → check:secrets → review:expected --check → future:check → check:persona-rules → check:media → check:land-price → check:massing.

## 6. 서버 함수와 환경 변수

| `api/` 함수 | 하는 일 | 쓰는 환경 변수(이름만) |
|---|---|---|
| `api/map-config.ts` | 배경 지도(WMTS) 설정 | VWORLD_WMTS_KEY, VWORLD_DOMAIN |
| `api/wms.ts` | 브이월드 WMS 그림 전달(같은 출처, 서울 `icn1`) | VWORLD_API_KEY, VWORLD_DOMAIN |
| `api/parcel-at.ts` | 필지 조회(서울 `icn1`) | VWORLD_API_KEY, VWORLD_DOMAIN |
| `api/mcp.ts` | 원격 MCP 서버(7절) | PUBLIC_ORIGIN, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL(Vercel 제공), UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, PROPEDIA_DIAG |
| `api/connect/index.ts`·`status.ts`·`take.ts` | 6자리 연결 코드(P42, 10분 보관) | UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN |
| `api/_lib/*` | 공통(origin·vworld 요청·재시도·진단 헤더 `upstreamDiag`·WMS 가드·연결 저장소·MCP 묶음) | — |

- 복제본 `.env.local` 키 이름(원본과 같음): DATA_GO_KR_API_KEY, ECOS_API_KEY, FINLIFE_API_KEY, SEOUL_OPEN_DATA_KEY, VERCEL_OIDC_TOKEN, VWORLD_API_KEY, VWORLD_DOMAIN, VWORLD_WMTS_KEY. `.gitignore`의 `.env*`로 무시된다.
- UPSTASH 키는 `.env.local`에 없다(Vercel 쪽에만 있거나 로컬은 메모리 저장소). 새 Vercel 프로젝트를 만들 때 다시 넣어야 한다.
- `.env.review`(VITE_FUTURE_FIXTURE, VITE_WMS_REVIEW)는 **git에 들어 있다**(값이 키가 아님).
- `check:secrets`가 찾는 키: ECOS_API_KEY, FINLIFE_API_KEY, DATA_GO_KR_API_KEY, VWORLD_API_KEY, VWORLD_WMTS_KEY, SEOUL_OPEN_DATA_KEY(`scripts/lib/env.ts` `SECRET_KEYS`) — dist·dist-review에서 값 문자열을 찾는다.

## 7. MCP 서버

| 항목 | 내용 |
|---|---|
| 위치 | `src/mcp/`(server·tools·data·dataFile·dataFs·connect·entry), 묶음 `scripts/mcp/bundle.ts` → `api/_lib/mcpBundle.js`(커밋됨), 진입 `api/mcp.ts` |
| 도구 5개 | `get_condition_form`(조건 양식, 자료 불필요) · `build_condition_link`(fields, purpose? → 앱 링크) · `count_matching`(fields, dong? → 조건에 맞는 단지 수) · `get_complex`(id, fields?, purpose?, answers? → 단지 사실 묶음) · `send_conditions`(6자리 코드로 조건 보내기, 10분 저장). 앞 4개 읽기 전용 |
| 입력 원칙 | 돈·대출·자산 칸은 받지 않음(`dropped`로 돌려줌, D67). 값마다 `basis: "said" \| "inferred"`(+`why`) |
| 출력 원칙 | 점수·순위·추천 목록 없음, 금지어 + '순위·인기·랭킹' 검사(`mcpForbiddenIn`), 요청 본문 상한 32KB |
| `get_complex` 최상위 키 | id, name, dong, dongCode, kind, builtYear, builtYearBasis, households, buildings, sources, **facts_for_ai**, dropped |
| `facts_for_ai` 형식 | good[] · short[] · rules[] (각 `{text, source, as_of, must?, badge?}`) · undetermined[] · plan_outlook[] · area_summary · point_basis(`map_origin`\|`gis_center`\|`gis_building`\|`none`) · note · media · land_price · plan_massing · (purpose를 주면 purpose_view) — 타입 `src/domain/linkCount.ts` `FactsForAi` |
| 조건 링크 | `<origin>/#c=2.<base64url(JSON)>` (+ `&purpose=…`). v1(`#c=<base64url>`)도 읽음. 역 기준 키 `preferences.stationM`(300·500·700·1000). `src/domain/conditionLink.ts` `conditionLinkUrl`, `LINK_VERSION = 2` |
| bundleVersion | 묶음에 들어간 원본 파일 목록과 내용의 해시 앞 12자리(`bundleVersionOf`) — 커밋 해시가 아니다. esbuild를 두 번 돌려 두 번째에 `__MCP_BUNDLE_VERSION__`으로 넣는다. 지금 값 **e31d2cb79e10**. 묶음이 오래되면 verify 첫 단계가 멈춘다 |

실제 예시(은마 `kapt:A13583507`, 조건: 실거주 · 역 가까움 꼭 · 신축 있으면 좋음, 2026-11-30 로컬 자료, 앞부분만):

```json
{
 "good": [
  { "text": "역까지 직선 362m(대치역) — 기준 500m 안(걸어서 재는 거리가 아니에요)", "source": "서울시 역사마스터 정보 (서울특별시) · 역 대표점 기준(출입구 아님) · 강남구 밖 가까운 역 포함", "as_of": "2026-11-11", "must": true },
  { "text": "고른 평형대(30평대) 최근 3년 매매 74건", "source": "국토교통부 아파트 매매 실거래가", "as_of": "2026-11" }
 ],
 "short": [ { "text": "사용승인 1979.08 — 5년 넘게 지났어요", "source": "건물 사용승인일(건물 나이 자료)", "as_of": "2026-11-09" } ],
 "rules": [ { "text": "직접 살 집으로 산다면, 사기 전에 구청 허가를 받아야 해요.", "source": "규제 지정 정보(regulations.yaml, 언론 보도 기준)", "as_of": "2026-11-20" } ],
 "undetermined": [],
 "plan_outlook": [ { "name": "은마아파트 재건축", "kind": "ready", "project_kind": "재건축", "inside": true, "distance_m": 0, "stage": "3/9단계 정비구역 지정·정비계획 결정", "numbers": [ { "text": "최고 49층", "page": 10, "source": "서울특별시고시 제2025-655호" } ] } ],
 "area_summary": "매매된 평형대 20평대·30평대",
 "point_basis": "map_origin",
 "note": "가격은 사용자 앱에서만 판정돼요"
}
```

돈 값 확인: 가격·예산 줄이 없다(`note`가 이유). 억·만 원 금액 없음. 숫자는 거리·건수·층수·세대수·용적률·면적뿐(고시 원문 숫자). `tests/p49-mcp-facts.test.ts`가 "억" 패턴·"내 돈/대출/보유 자산" 줄이 없음을 검사한다.

## 8. v5 기능 위치

| 기능 | 파일·함수 | 테스트 |
|---|---|---|
| 신호등 판정(초록·파랑·노랑·빨강·회색) | `src/engine/fit.ts` `classifyComplex`·`classifyAll`, 상태 `FitStatus`, 문구 `FIT_TEXT` | p32-fit, p46-fit-five 등 54파일 |
| 파랑 판정 조건 | 같은 파일 `classifyBand`: 빨강 → 회색(추정 없음) → 노랑 → **항목 중 `viaLoan`이 있으면 파랑**(대출을 더해서만 맞음) → 초록(대출 0으로 맞음). 대출 추정은 `engine/loanFit.ts` `loanFitLimit`, 파랑은 '대출 더해 보기'를 켰을 때만(`lib/fitStore` selectBlueOn) | p46-fit-five, p53-blue-note |
| 동별 탭 충족률 목록 | `src/engine/fitCoverage.ts` `coverageList`·`groupByPrice`·`bottomReason`, 화면 `features/map/panel/CoverageView.tsx`·`DongTab.tsx`, 동별 집계 `domain/dongCounts.ts` `selectDongCounts` | p47-coverage, p48-coverage-price-groups, p49-coverage-bottom-groups, p39-dong-counts |
| P47 조건 칩(역 가까움·신축·준신축·대단지) | 정의 `src/config/preferences.ts` `PREFERENCES`, 판정 `engine/preferenceJudge.ts`, 칩 UI `components/conditions/ConditionChipBar.tsx`·`ConditionPanel.tsx`, 양식 `domain/conditionForm.ts`. P55 유형 칩 3개(토허 밖·정비사업·오피스텔)도 같은 방식(`engine/typeLens.ts`) | p32-relax, p39-source-badge, p47-*, p55-* |
| P49 좋은 점·아쉬운 점, "알아 둘 규칙" | `src/domain/prosConsRules.ts` `prosConsOf`(규제는 '알아 둘 규칙'으로 분리, D137), 화면 `features/map/inspector/ProsConsSection.tsx`, 문구 `lib/prosConsCopy.ts`, 글자 예산 `config/textBudget.ts` | p49-pros-cons-rules, p49-pros-cons-ui, p49-words 등 12파일 |
| 2D 단지 영역 | 레이어 `features/map/areas/model.ts`(+loader·patternImages·PatternSwatch), 무늬 `config/fitPatterns.ts`, 자료 `public/data/gangnam/complex-footprints.json`·`complex-parcels.json`. 파랑 = 굵은 **가로 줄무늬**(선 2.5px·간격 10px, P51S), 회색 = 무늬 없음·옅은 채움·점선(P52) | p50-patterns, p50-area-*, p51s-blue-stripes, p52-gray-dashed |
| FitLegend | `src/features/map/panel/FitLegend.tsx`(+`fitLegendModel.ts`, 문구 `lib/fitLegendCopy.ts`) | p46-legend-panel, p50-legend-swatch 등 6파일 |
| '대출 더해 보기' | `src/components/conditions/LoanWhatIf.tsx`(FitLegend·ConditionPanel 안), 상태 `lib/fitStore.ts` | p46-legend-panel, p53-blue-note |
| '내 AI에게 물어보기' 복사 문장 | `src/domain/askAi.ts`, 버튼 `features/map/inspector/ProsConsSection.tsx`, 문구 `lib/prosConsCopy.ts`·`purposeCopy.ts`·`purposeViewCopy.ts` | p49-ask-ai, p53-ai-copy, p54-ai-copy-rules, p56-ai-copy-answers |
| 지도의 숫자만 적힌 원 | (가) 단지 묶음 원 `app-cx-cluster`(`features/map/map/fitPins.ts`, 줌 14 이하, 흰 바탕·진한 테두리, 숫자 = 그 묶음 안 **단지 수**). 색 기준이 '조건 비교'이면 P52 유리 상자(`fitPills.ts`, 초록·파랑·노랑 칸별 단지 수)로 바뀌고, '건물 나이' 기준일 때만 원이 보인다. (나) 생활 인프라 묶음 원(`features/map/infra/layers.ts`, 줌 15 미만, 숫자 = 학교·편의시설 **개수**, 숫자는 HTML 마커). 둘 다 **흰 원 + 진한 테두리**이고 "검은 원"은 코드에서 찾지 못했다 | p32-map, p35-layers, p52-fit-counts |

## 9. P51S 갈림길 결과

**C(키 문제)로 끝났다.** 근거: `CLAUDE.md` 작업 기록 "2026-11-26 · P51S"(2310~2316줄) — "**갈림길 C**: 서울에서는 브이월드가 XML 오류 INCORRECT_KEY로 답함(국외 제한은 풀림) → hint incorrect_key, 코드로 고치지 않음", 진행표 1494줄, 결정 D160~D165(`docs/review/DECISIONS.md`). 자세한 보고 `docs/screens/review/REPORT_P51S.md`는 **git 밖 파일**이다(복제본에는 탐색기 복사로 들어와 있음).
그 뒤: P52~P63에서 브이월드 키·도메인 등록(H-07)을 영현 님이 처리해 **H-07 confirmed**, P63-2d 운영 점검에서 basemap:check 실패 0.

## 10. 단지 식별자

| 항목 | 값 |
|---|---|
| 아파트 단지 id | `complex_id` = `kapt:<K-apt 코드>`(K-apt 등록 227개) 또는 `aptseq:<실거래 일련번호>`(실거래에만 있는 486개). 그 밖에 `pnu`(712/713), `kapt_code`, `apt_seqs` 필드 |
| 오피스텔 id | `officetel_id` = `OF-<법정동코드>-<해시 8자리>`(자체 id, `officetels-complexes.json`) |
| 강남구 단지 수 | 아파트 **713**(14개 동), 오피스텔 **218** |
| 좌표 없는 단지 | `complexes.json`의 lat/lon 없음 60개. 앱이 쓰는 대표점(`complex-points.json`: map_origin 628 · gis_center 234)으로 보충한 뒤에도 위치 없음 **69개 = 아파트 19 + 오피스텔 50** |
| 추정 범위 있는 단지 | 아파트 **303개**(estimates 행 742개 중 low·high 있는 460행, 등급 A 114 · B 123 · C 223 행), 오피스텔 **144개**(281행 중 223행) |
| 세대수 | 227개(K-apt 단지만, 출처 공동주택 단지 정보 data.go.kr). 실거래 전용 단지는 없음 |
| 준공 | `build_year` 713개 전부(실거래 건축년도), `approved_on`(사용승인일) 224개. 건물 나이 자료 `complex-buildings.json`(GIS건물통합정보, 2026-11-09) |
| 골드셋 53개(H-10) | `evals/goldset/complexes.yaml`(53항목, `human_checked` 모두 null — 확인 0), 확인 화면 `/dev/goldset`(`src/pages/dev/GoldsetPage.tsx`), 스키마 `src/data/goldset.ts` |

## 11. 기능 스위치 (`src/config/features.ts` `FEATURES`)

| 스위치 | 기본값 | 뜻 |
|---|---|---|
| `bankLogos` | true | 금융사 로고(H-14) |
| `refLayers` | false | 서울시 참고 레이어 2종(H-06, 공공누리 4유형 — 끈 채로 확정 D266) |
| `buildingFiles` | true | 동별 건물 파일·3D(H-54) |
| `wmsLayers` | true | 공식 WMS 3종(실행 때 시험 그림으로 준비 여부 판정) |

그 밖에 빌드 환경 변수 `VITE_LEGACY_HOME=1`(P37 구조), `VITE_FUTURE_FIXTURE`·`VITE_WMS_REVIEW`(검토용 빌드).

## 12. 테스트

verify 실행 결과(복제본, 2026-11-30): **테스트 파일 486 통과 + 1 건너뜀(487), 테스트 3,918 통과 + 1 건너뜀(3,919), 실패 0**.

파일별 수는 `docs/pivot/INVENTORY-tests.tsv`(vitest가 실제로 도는 487파일, 수는 `vitest list` 기준 합 3,399 — 반복문으로 만드는 테스트는 실행 때 늘어 3,919가 된다. `vendor/map-origin/` 테스트 13개는 실행 대상 밖이라 뺐다).

| 묶음(판별 기준) | 파일 | 테스트(`vitest list`) |
|---|---:|---:|
| 화면(S01~S17)에 묶인 테스트 — 화면을 그리면서 S 화면 컴포넌트를 쓰거나 파일 이름이 `sNN` (예: p13·p14·p17·p18·p19-screens, s06-estimate, s10-s11, s12, p41-first-visit-3q, p49-pros-cons-ui) | 29 | 180 |
| 그 밖의 화면 부품 테스트(그리기 있음, 대시보드·지도·인스펙터·조건 패널) | 133 | 761 |
| 엔진·데이터 테스트(그리기 없음, src 안 단위 테스트 + engine·domain·data·store·mcp·scripts·public/data를 읽는 테스트) | 308 | 2,385 |
| 기타(문서·도구·파일 검사) | 17 | 73 |

"화면에 묶인 테스트"를 넓게(그리기가 있는 테스트 전체) 보면 162파일·941개, 엔진·데이터·기타가 325파일·2,458개다. 판별은 import·파일 이름으로 한 자동 분류라 경계에 있는 파일이 있다.

## 13. 검사 장치

| 장치 | 위치 | 지금 내용 |
|---|---|---|
| 금지어 목록 | `src/lib/wording.ts` `FORBIDDEN_WORDS`(적정가·감정가·평가액·추천·저평가·고평가·유망·유리·불리·사세요·사야·보장·확실·호재·수혜·살 만한·갭투자·효율적 …), MCP는 + 순위·인기·랭킹(`src/mcp/tools.ts`) | 앱 화면 글·MCP 결과 |
| `wordingAllowlist` | `src/config/wordingAllowlist.ts` | 금지어를 포함하지만 허용하는 문장 예외 13개 |
| `check:dist` | `scripts/check-dist.ts` | dist에 /dev 화면·evals·data-src/manual·검수 파일·vendor 코드·키 이름·원문 쪽 이미지·배경 키 미들웨어 없음 + **첫 화면 JS gzip 상한 200KB**(지금 113.7KB) |
| `check:secrets` | `scripts/check-dist-secrets.ts` | 6절의 키 6개 값 문자열을 dist·dist-review에서 찾음 |
| `review:screens` | `scripts/review/screens.ts` | 폭 **1440 · 1280 · 900**(S13은 1440만). P63에서 좁은 창(390) 캡처 단계가 추가됨(`capture:prod`, D261) |
| `release-gates.yaml` | `data-src/release-gates.yaml` | 관문 23개: H-01~H-14, H-51~H-61(H-58·H-59는 HUMAN_TODO에만). 열린 것: **H-55**(조감도 권리)·**H-56**(미래 건물 검토) open, waived_preview 8개(H-01·02·04·05·09·10·14·51), 나머지 confirmed(일부는 P63-2d '영현 일괄 승인(프로토타입)') |
| 그 밖 | `check:eol`(CRLF 금지), `.githooks/pre-commit`, `tests/docs-links.test.ts`(문서 속 H 번호는 HUMAN_TODO에 정의된 것만) | |

## 14. 번호 최대값

| 번호 | 실제 최대 | v5.2 예약과 비교 | A01부터 쓸 번호 |
|---|---|---|---|
| D(결정, `docs/review/DECISIONS.md`) | **D266** | v5.2가 예약한 D166~D172는 P52~P56에서 **실제로 썼고**, 그 뒤 D173~D266까지 이미 쓰였다 | **D267**부터(계획서의 "D173"은 이미 사용됨) |
| H(관문, `HUMAN_TODO.md`·`release-gates.yaml`) | **H-61** 정의, HUMAN_TODO가 "다음 새 번호 = H 62번"이라 적음 | v5.2의 "H-55·H-56"은 이 저장소에서 이미 다른 관문이 H-55·H-56을 쓰고 있어 **H-57·H-58로 등록**됨(H-57 confirmed, H-58 경매 정보) | **H 62번**부터(계획서의 "H-57"은 이미 사용됨). 이 문서에는 아직 정의되지 않은 번호를 `H-nn` 모양으로 쓰지 않는다 — `tests/docs-links.test.ts`가 실패한다 |

## 15. git 밖 파일 (복제본)

복제본은 탐색기 복사라 원본의 git 밖 파일이 모두 따라왔다(경로·크기 비교 차이 0). **새로 복사한 파일은 없다.** A00에서 지운 것: `.vercel/`, `node_modules/`, `dist/`(그 뒤 `npm ci`·`verify`가 node_modules·dist를 다시 만듦).

| 경로 | 크기 | 남겨 둔 이유 |
|---|---:|---|
| `.env.local` | 4KB | 키 8개(이름은 6절). 데이터 받기·지도 개발 서버에 필요 |
| `data-src/raw/` (1,629개) | 394MB | API 원응답. 다시 받으려면 키·시간 필요 |
| `data-src/manual/gis-building/` (11개) | **1.33GB** | GIS건물통합정보 서울 원본(좌표·건물 나이·3D). OneDrive 동기화 부담이 가장 큼 |
| `data-src/manual/massing/_sources/` (14개) | 149MB | 계획 모형 원자료(재배포 금지) |
| `data-src/manual/education-raw/`·`official-apt/`·`brokers-raw/`·`indices-raw/`·`official-apt-check.yaml` | 75MB·58MB·1.5MB·52KB·4KB | 교육·공시가격·중개사무소·지수 원자료 |
| `data-src/derived/rents.json`·`rents-matched.json`·`gosi-text/` | 23MB·25MB·312KB | 5MB 넘는 중간 결과 |
| `dist-review/` | 48MB | 검토용 빌드(verify가 다시 만듦) |
| `.vite/`, `src/features/map/node_modules/.vite/`(vitest 캐시) | 작음 | 캐시 |
| `docs/screens/**`(review 캡처 PNG, prod 91개, p60·p61-2), `docs/screens/review/REPORT_P50~P63-*.md` | 약 40MB | 캡처·보고서. **REPORT_P51S.md 등 작업 보고서가 git 밖**이다 |
| `docs/review/vworld-diagnosis/`·`vworld-requests.json`·`massing-overlay/`·`screens-timing.json`, `docs/plan/reference/`·`P33-zoning-legend/` | 작음 | 진단·참고 자료 |

verify에 꼭 필요한데 git에 없는 데이터는 없었다(`public/data/**`는 모두 git 안, verify 통과).

## 16. 환경 메모

- Node **v24.15.0**, npm **11.12.1**(package.json `engines.node >=20`, `.nvmrc` 없음). Git Bash에서 실행.
- `npm ci` 64초, 오류 없음(경고: 감사 결과 moderate 9건). `EPERM`·`EBUSY`·경로 길이 오류 없음 — `core.longpaths`는 설정하지 않았다.
- OneDrive "필요할 때 받기" 자리 표시자 파일 0개(`public/data` 속성 검사), 크기 0인 데이터 파일은 원래 빈 파일 2개(`complex-floorplans.json`·`complex-pnu-overrides.json`, 원본도 같음)뿐.
- verify 265초(단계 합 253.0초, 시작 전 기기 부하 평균 3.6코어). 원본 P63-2d 기록 341.1·184.0·181.3초.
- verify 경고: lint 29개(모두 react-refresh "Fast refresh only works…"), future:check 10건(고시 원문 url 없음·검토 전), Vite `configLoader: 'native'` 안내 3건, 청크 크기 안내 1건.
- 복제본 원격은 모두 지웠다(origin·mcp). 이 상태에서 `git push`는 갈 곳이 없다. 새 GitHub 저장소·Vercel 프로젝트는 A01 이후 영현 님이 정한다.
- 계획 문서: 상위 폴더 `pivot-docs/`가 없어 `PLAN.md`·`v5.2.md`·`plan-v1.1.pdf`를 복사하지 못했다. v5.2 계획은 저장소에 이미 `docs/plan/V5_2_PLAN.md`로 들어 있다.
