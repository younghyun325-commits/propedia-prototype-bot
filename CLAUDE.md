# CLAUDE.md — Propedia Front 작업 지침

Propedia "투자 분석 플로우" 정적 웹사이트. 개인 투자자(주 타깃: 수도권 투자를 원하는 지방 자산가)가
매물 조건·보유 재산·소득과 기존 대출을 입력하면 대출 한도와 상품 비교, 마련 가능 금액과 최대 시세,
기회비용 대비 필요 수익률, 조건에 맞는 지역 목록을 보여 준다. 지도 대시보드(S13)는 기존 사이트
https://propedia-prototype.vercel.app 으로 링크한다.

작업을 시작할 때마다 이 파일을 먼저 읽는다.

## 1. 꼭 지킬 원칙

1. 서버가 없다. 정적 사이트(Vite 빌드 결과)만 Vercel에 올린다. 사용자의 재산·소득·대출 입력은
   브라우저(localStorage) 밖으로 보내지 않는다. 외부 분석 도구, 폰트 CDN, 외부 API 호출을 앱
   런타임에 넣지 않는다. 폰트는 로컬 파일로 번들한다.
2. 규제 비율(LTV, DSR, 가격 구간 한도, 스트레스 금리, 현실화율 등)은 코드에 상수로 쓰지 않는다.
   data-src/rules.yaml에만 쓰고, 계산 코드는 rules.json에서 읽는다.
3. 화면의 모든 숫자에는 계산식 또는 출처와 기준일을 붙일 수 있어야 한다. 데이터 구조에 출처
   필드를 빠뜨리지 않는다.
4. 지역에 점수를 매기거나 "추천 순위"를 만들지 않는다. 조건 필터링과 사실 지표 정렬만 한다.
   "추천", "유망", "사세요" 같은 문구를 UI에 쓰지 않는다.
5. 대출 상품은 비교 정보만 보여 준다. 가입·신청 버튼, 제휴 링크, 은행 로고 이미지를 넣지 않는다.
   은행명은 텍스트로만 쓴다.
6. 규제 숫자를 지어내지 않는다. 지시에 없는 값은 null로 두고 "원문 확인 필요"로 표시한다. 웹
   검색으로 값을 채우지 않는다.
7. 개발 환경은 Windows다. npm 스크립트는 OS에 상관없이 동작해야 한다(bash 전용 문법 금지, 경로는
   path 모듈 사용).

## 1-1. 계산 규칙

- 엔진 함수는 숫자만 돌려주지 않는다. `Calc<T> = { value, trace }`(trace: formula·rules·assumptions·
  warnings)를 돌려주고, 규칙 값이 null이거나 기준일에 규칙이 없으면 숫자를 지어내지 않고
  `Pending { status: 'rule_not_ready', rule_key, message }`를 돌려준다(src/engine/types.ts).
- 반올림은 src/engine/finance.ts 한 곳에만 둔다. 연 원리금·여유액은 만 원 단위 반올림, 대출 한도는
  100만 원 단위 내림(`floorTo100`), 월 상환액은 만 원 단위 반올림. 계산 중간에는 반올림하지 않고
  마지막 표시값에만 적용한다. (한도는 내림한 값이 실제 대출액이므로 다음 계산에 내림한 값을 쓴다.)
- 원리금균등, 월 금리 = 연 금리 ÷ 12. 기존 신용대출·마이너스통장은 약정 한도 전액을 잔액으로 본다.
- 조달 순서 고정: 주담대 먼저 배정 → 그 연 원리금(스트레스 금리 포함)을 여유에서 뺌 → 남은 여유로
  신용대출. 신용대출 여유는 신용대출 금융권(creditTier)의 DSR 한도로 다시 계산한다.
- 보수적 대체는 하나만 허용한다: 고정형(전 기간 고정)·혼합형·주기형 스트레스 금리 적용 비율
  (`dsr.stress.factor.fixed|mixed|periodic`)이 null이면 변동금리와 같은 1.0으로 계산하고 warning
  `stress_factor_unverified`를 단다(한도를 줄이는 쪽이라 허용). 공시 상품의 rate_type 'fixed'는 이 규칙을 쓴다. 다른 null 규칙에는 대체값을 만들지 않는다. `credit.income_multiple`이 null이면
  소득 기준 한도를 빼고 warning `income_multiple_unverified`를 단다. 상품 최대 한도(`max_amount_man`)가
  null이면 상품 한도를 빼고 warning `product_max_unknown`을 단다(설명 문장에서 숫자를 뽑지 않는다).
- DSR 한도는 대출을 내주는 금융회사의 권역 기준을 따른다. 주담대와 신용대출의 권역을 따로 받는다
  (`tier`=주담대 권역, `creditTier`=신용대출 권역).
- 최대 시세는 사용자가 선택한 대출 종류를 모두 포함한다(`withSelectedLoans`, 주 표시). 주담대만
  기준값(`mortgageOnly`)은 비교용으로 함께 낸다.
- 비수도권 주담대는 스트레스 가산금리 `dsr.stress.non_capital`을 쓴다. 값이 null이면 Pending이고,
  LTV도 확인 전이면 Pending.also에 함께 적는다. 수도권 가산금리로 대신하지 않는다.
- 화면 이전·다음·건너뜀·진행률은 src/engine/flow.ts가 store의 `funding.loanChoice`·`loanTypes`로
  정한다. 대출 여부 선택 전(`loanChoice` 없음)은 경로를 S01·S02까지만 확정하고(`pendingAfter: 'S02'`)
  S02의 "다음"을 막는다. 사이드바 2단계 하위 항목은 "선택 전", 진행 바는 '대출 없음' 경로 길이로 계산한다.

## 2. 기술 스택

- Node 20 LTS 이상, npm (버전은 package.json에 고정)
- Vite + React 18 + TypeScript (strict, noUncheckedIndexedAccess)
- React Router (createBrowserRouter) — 라우트 정의는 `src/router.tsx`의 `routes`
- Zustand + persist(localStorage, key `propedia-analysis-v1`)
- Tailwind CSS 3 — 디자인 토큰은 `tailwind.config.js` theme.extend (목업에서 추출)
- Pretendard: npm `pretendard` 패키지의 woff2 dynamic subset을 Vite가 번들
- Vitest + @testing-library/react(레이아웃 스모크 테스트만)
- 데이터 스크립트: tsx로 실행하는 TypeScript, `yaml` 파서, zod(v4) 검증
- ESLint(flat config) + Prettier

## 3. 폴더 구조

```
data-src/rules.yaml        사람이 관리하는 규제·비율·가정 원본 (유일한 원본)
scripts/build-rules.ts     rules.yaml 검증 → public/data/rules.json (생성물, git 포함)
public/data/rules.json     앱이 fetch('/data/rules.json')로 읽는다
data-src/ecos-series.yaml  ECOS 시계열 코드(사람이 확인해 채움. 추측 금지)
data-src/raw/              수집 원본 응답(gitignore)
scripts/fetch-rates.ts     ECOS → public/data/rates.json (--discover: 코드 후보 찾기). 변환·검증은 scripts/ecos.ts
scripts/fetch-products.ts  finlife → public/data/products.json. 필드 매핑은 scripts/finlife-map.ts 한 곳
scripts/check-dist-secrets.ts  dist/에 키 값이 있으면 실패(postbuild)
scripts/lib/               env(.env.local 읽기·키 가림), http(300ms 간격·3번 재시도), atomic(임시 파일→검증→교체)
src/screens.ts             화면 12개 정의(경로·제목·STEP, 표 순서). 이전/다음은 engine/flow.ts
src/router.tsx             라우트 (/ → /analyze/conditions, /dev/rules, 404)
src/engine/                순수 계산 함수 (React·fetch·Date 의존 금지)
  rules.ts                 activeRules, getRule, requireRatio/Pp/Bands, priceBandCap, isBlocked
  types.ts / trace.ts      Calc·Trace·Pending, 규칙 조회+trace 기록(run, TraceBuilder)
  finance.ts               원리금균등 연 상환액·역함수, 반올림 규칙
  loan.ts                  기존 연 원리금, DSR 여유, 주담대·신용 한도, fundingPlan(S09)
  maxPrice.ts              최대 시세 이분탐색(선택한 대출 기준 + 주담대만)
  products.ts              listProducts(금리 낮은 순), creditRateForScore, latestRate
  flow.ts                  화면 경로 분기(buildPath, next/prev, skipped, progress)
  example.ts               목업 예시 입력(테스트·/dev/calc 기본값)
src/data/
  types.ts                 Rule 타입 + zod 스키마 (scripts와 앱이 같이 씀)
  loadRules.ts             rules.json 1회 로드·캐시, useRules()
  loadJson.ts / loadRates.ts / loadProducts.ts  rates.json·products.json 1회 로드·캐시
  format.ts                사람이 읽는 표기(억·만, %, %p, 날짜)
src/store/analysis.ts      Zustand + persist(섹션 타입, 최근 분석 5개, reset). validation.ts(필수값), example.ts(예시 값)
src/lib/                   money.ts(금액 표기), fundingModel.ts(store→엔진 계산 묶음), useFundingModel.ts, summary.ts, checklist.ts
src/config/                options.ts(선택지), preferences.ts(선호 조건·judgeable), stepInfo.ts
src/components/            AppShell, Sidebar, TopBar, StepHeader, SummaryPanel, ProgressChecklist, ConfirmDialog, SourceChip, Disclaimer, Icons
src/components/form/       Card, OptionCardGroup, TileGroup, ChipGroup, Segmented, MoneyInput, Toggle, Accordion, Notes, FormulaRow, LimitTable, RuleChip
src/pages/analyze/         S01~S09 입력 화면(실제), S10~S12는 ScreenPlaceholder
src/pages/dev/RulesPage.tsx  /dev/rules 룰 확인용 개발 화면 (사이드바에 넣지 않음)
src/pages/dev/CalcPage.tsx   /dev/calc 대출 엔진 숫자 확인 화면 (사이드바에 넣지 않음)
src/pages/dev/DataPage.tsx   /dev/data 수집한 금리·상품 확인 화면 (사이드바에 넣지 않음)
tests/                     build-rules 검증, 레이아웃 스모크, flow-integration(실제 data로 S01~S09 통합)
docs/mockups/              목업 PNG (S01~S12, S11 없음)
```

## 4. npm 스크립트

| 명령                     | 내용                                                                          |
| ------------------------ | ----------------------------------------------------------------------------- |
| `npm run dev`            | (predev: build:rules) Vite 개발 서버                                          |
| `npm run build`          | (prebuild: build:rules) tsc 타입 검사 + vite build → dist/                    |
| `npm run preview`        | dist 미리보기                                                                 |
| `npm run build:rules`    | rules.yaml 검증 → public/data/rules.json. 실패 시 한국어 오류 + exit 1        |
| `npm run fetch:rates`    | ECOS → rates.json(발표치 대조 실패 시 쓰지 않음). `-- --discover`로 코드 후보 |
| `npm run fetch:products` | finlife → products.json(필드 확인·검증 실패 시 쓰지 않음)                     |
| `npm run fetch:all`      | fetch:rates + fetch:products + build:rules                                    |
| `npm run check:secrets`  | dist/에 .env.local 키 값이 있으면 실패. `postbuild`에서 자동 실행             |
| `npm test`               | Vitest 1회 실행                                                               |
| `npm run lint`           | ESLint                                                                        |
| `npm run typecheck`      | tsc만                                                                         |
| `npm run format`         | Prettier 쓰기                                                                 |

## 4-1. 수집 데이터와 키

- 키는 `.env.local`(gitignore)의 `ECOS_API_KEY`, `FINLIFE_API_KEY`. `scripts/`에서만 읽는다. `VITE_`
  접두사 금지, `src/`에서 import 금지(테스트가 검사). 키 값을 출력·커밋하지 않는다.
- `npm run build`는 네트워크를 쓰지 않는다. 커밋된 public/data만 쓴다.
- 수집이 하나라도 실패하거나 검증이 실패하면 기존 public/data 파일을 덮어쓰지 않는다.
- rates.json·products.json의 zod 스키마는 src/data/types.ts(스크립트와 앱이 같이 씀).

### finlife 매핑 (scripts/finlife-map.ts)

오픈API 가이드(2026-11-14 확인) 기준. 엔드포인트 `depositProductsSearch.json`, `savingProductsSearch.json`,
`mortgageLoanProductsSearch.json`, `creditLoanProductsSearch.json`. 권역 `topFinGrpNo` 020000 은행 → tier 1,
030300 저축은행 → tier 2. 응답 `result.baseList`(상품) + `result.optionList`(옵션), `max_page_no`까지 받는다.
2026-11-14 실제 응답으로 확인했다(가이드와 같음). 응답에 아래 원래 필드가 없으면 수집이 실패한다.
신용대출은 같은 상품코드에 유형이 다른 행이 따로 오므로 `fin_co_no`|`fin_prdt_cd`|`crdt_prdt_type`으로
묶는다. 대출금리(A) 행이 없는 신용대출 상품은 넣지 않는다.

### ECOS 시계열 (data-src/ecos-series.yaml)

모두 예금은행·신규취급액·월별. 121Y002(수신): `deposit.term` BEABAA2113 "정기예금(1~2년 미만) 2)",
`savings.total` BEABAA2 "저축성수신". 121Y006(대출): `loan.total` BECBLA01 "대출평균 1)", `loan.mortgage`
BECBLA0302, `loan.mortgage.fixed` BECBLA030201, `loan.mortgage.variable` BECBLA030202, `loan.credit`
BECBLA03051. 표 이름에는 "가중평균금리"가 없어서 `--discover`는 상위 분류 이름으로 찾는다.

| 우리 필드                                   | 원래 필드                                                                                                                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| product_id                                  | `fin_co_no`-`fin_prdt_cd`-(주담대 `mrtg_type`-`rpay_type`-`lend_rate_type` / 신용 `crdt_prdt_type` / 예금 `intr_rate_type`-`save_trm` / 적금 `intr_rate_type`-`rsrv_type`-`save_trm`) |
| bank / name / join_way                      | `kor_co_nm` / `fin_prdt_nm` / `join_way`                                                                                                                                              |
| disclosed_month                             | `dcls_month`(YYYYMM → YYYY-MM)                                                                                                                                                        |
| note                                        | 주담대 `loan_lmt`(설명 원문) / 신용 `crdt_prdt_type_nm` / 예적금 `etc_note`. URL은 지운다                                                                                             |
| max_amount_man                              | 예적금 `max_limit`(원, 숫자일 때만 ÷10000). 주담대·신용은 `loan_lmt`가 문장이라 null                                                                                                  |
| collateral / repay_type                     | `mrtg_type_nm` / `rpay_type_nm`                                                                                                                                                       |
| rate_type                                   | `lend_rate_type` F → fixed, C → variable, 그 밖은 `lend_rate_type_nm` 원문                                                                                                            |
| rate_min / rate_max / rate_avg (주담대)     | `lend_rate_min` / `lend_rate_max` / `lend_rate_avg`                                                                                                                                   |
| rate_by_score / rate_avg (신용)             | `crdt_lend_rate_type` = A(대출금리) 행의 `crdt_grad_*` / `crdt_grad_avg`                                                                                                              |
| term_months / rate_base / rate_max (예적금) | `save_trm` / `intr_rate` / `intr_rate2`                                                                                                                                               |

신용점수 구간 묶기(가장 가까운 구간 하나): `900+` ← `crdt_grad_1`(900점 초과), `800-899` ← `crdt_grad_4`
(801~900점), `700-799` ← `crdt_grad_5`(701~800점), `<700` ← `crdt_grad_6`(601~700점). 600점 이하
(`crdt_grad_10~13`)는 쓰지 않는다. 경계 1점 차이(초과·이하 ↔ 이상·미만)는 무시한다.
가입·상담 링크는 저장하지 않는다(문자열 속 URL도 지우고, 스키마가 URL 값을 막는다).

## 5. 룰 사용 규칙

- 계산 코드는 `getRule(rules, key, asOf)`로 규칙을 찾고 `requireRatio` 등으로 값을 꺼낸다. 값이
  null이면 `RuleNotReadyError`가 난다. 화면은 이 오류를 잡아 "아직 확인되지 않은 규칙" 안내를 띄운다.
- 날짜는 'YYYY-MM-DD' 문자열 비교. Date 객체로 비교하지 않는다.
- 금액 단위는 만 원. 가격 구간 경계는 "이하" 포함.
- 값이 바뀌면 행을 고치지 말고 version을 올린 새 행을 추가하고 이전 행의 effective_to를 채운다.

## 6. 작업 단위와 완료 조건

- **P0 프로젝트 뼈대 / P1 룰 테이블** ← 완료(2026-11-14)
- **P2 대출 엔진** ← 완료(2026-11-14): src/engine/loan.ts(연 원리금, DSR 여유, 주담대·신용 한도), maxPrice.ts(이분탐색).
  목업 숫자 재현 테스트
  - 연소득 5,500만, 기존 신용 한도 3,000만·기타 500만 → DSR 여유 연 1,316만
  - 시세 4억 → 주담대 한도 1억 5,600만
  - 신용 DSR 한도 5,800만
  - 자기자본 1억 2,000만 → 최대 시세 2억
- **P3 금리·상품 수집**: scripts/fetch-rates.ts → rates.json, products.json (한국은행 ECOS, 금감원 finlife)
- **P4 화면 S01~S09** ← 완료(2026-11-14)
- **P5 실거래·공시가격 수집과 단지 매칭**
- **P6 가격 추정과 백테스트**
- **P7 S10·S11 기회비용**
  - 연 비용 = 자기자본×비교금리 + 대출×대출금리
  - 목업 예시 788만
- **P8 POI·조건 판정**
- **P9 S12 지역 목록과 고시 스냅샷**
- **P10 S13 연결**

각 단위는 `npm run lint`, `npm test`, `npm run build`가 모두 통과해야 완료다.

## 7. 멈추고 사람에게 물어야 하는 경우

- 규제 값이 필요한데 rules.yaml에 없을 때
- API 키가 필요할 때
- 원칙과 목업이 충돌할 때
- 외부 서비스 가입이 필요할 때

## 8. 작업 기록

작업이 끝날 때마다 이 아래에 날짜·단위·결과를 한 단락 추가한다.

**2026-11-14 · P0+P1** — Vite+React18+TS 프로젝트 뼈대, AppShell(사이드바·상단 바·요약 패널·고지),
화면 12개 placeholder와 라우팅(S04 다음 → S09, 404, /dev/rules)을 만들었다. data-src/rules.yaml에
21개 규칙(확인 전 14개)을 넣고 build-rules 검증 스크립트, engine/rules.ts 조회 함수, /dev/rules
확인 화면을 만들었다. 테스트 43개 통과, lint·build 통과. 디자인 토큰은 S01·S02 목업 픽셀에서 추출했다.
남은 일: HUMAN_TODO.md의 원문 대조, 화면 이전·다음 순서 확정(S03 다음이 표 순서상 S04).

**2026-11-14 · P2** — 대출 한도 엔진(src/engine/finance·loan·maxPrice), 계산 결과 공통 형식
(Calc/Trace/Pending), 화면 흐름 분기(flow.ts)를 만들고 SummaryPanel 이전·다음, 사이드바 "건너뜀",
상단 진행 바를 flow 기준으로 바꿨다. /dev/calc 확인 화면 추가. 정리: .gitattributes(LF), build-rules가
타입 오류 행이 있어도 모든 검사를 돌려 오류를 한 번에 출력, rules.yaml에 assumption.existing.mortgage
추가(22개 규칙). 목업 숫자(884, 1,316, 15,600, 79, 5,800, 27,600/12,400, 최대 시세 20,000, 2금융권
16,000/28,000) 재현. 테스트 100개 통과, lint·build 통과. 해석한 부분: 최대 시세 20,000은 주담대만
기준(신용 포함 시 23,700), 2금융권 합계 28,000은 신용대출을 1금융권 DSR로 본 값(creditTier).

**2026-11-14 · P3** — P2 결정 반영: 최대 시세를 선택한 대출 기준(`withSelectedLoans`)과 주담대만 기준으로 함께 내고,
주담대·신용 금융권을 나눴다(`tier`·`creditTier`). 대출 여부 선택 전에는 경로를 S02까지만 확정하고, 비수도권
스트레스 DSR 규칙 행을 추가했다(23개 규칙, 확인 전 15개). 수집: ECOS 코드를 discover로 확정했고(121Y002·121Y006,
발표치 5개 일치), rates.json은 7개 시계열 36개월(2023-10~2026-09)이다. finlife products.json은 4,693개(주담대
111/157, 신용 42/36, 예금 164/2,644, 적금 181/1,358 = 1금융권/2금융권)이고 URL 값 0건, 대출 최대 한도는 모두
null이다. 실제 응답에서 신용대출 유형 덮어쓰기 버그를 찾아 고쳤고, 픽스처를 실제 응답에서 잘라 넣었다.
check:secrets는 postbuild에서 실행한다. /dev/calc 기본 금리는 latestRate('loan.mortgage') = 4.88%(2026년 9월)다.
예시 주담대 한도는 4.5%일 때 15,600, 4.88%일 때 15,100이다. /dev/data를 추가했다. 테스트 153개 통과, lint·build 통과.

**2026-11-14 · P4** — 입력 화면 S01~S09를 만들고 엔진·금리·상품을 연결했다. 공통 폼 컴포넌트(src/components/form,
radiogroup·switch·키보드), 금액 표기(src/lib/money.ts), store 확장(섹션 타입·필수값·최근 분석 5개·새 분석 확인),
store→엔진 계산 묶음(src/lib/fundingModel.ts), 요약 패널(화면별 항목·예시 값 배지·진행 상황 체크리스트·빠진 항목
툴팁), 1024px 미만 세로 배치. 엔진: RateType 'fixed' + rules.yaml `dsr.stress.factor.fixed`(null, 보수적 대체 1.0),
creditLimit 상품 한도 null 허용(`product_max_unknown`), ltvPreview, percentOf. 24개 규칙(확인 전 16개). 통합 테스트
(실제 rules·rates·products): 금리 4.5%면 합계 27,600·부족 12,400·최대 시세 23,700/주담대만 20,000, 대출 없음 12,000,
비규제 Pending, /data/ 밖 fetch 0건. 최신 금리 4.88%면 27,100·12,900·23,500/20,000. 테스트 187개, lint·build 통과.
