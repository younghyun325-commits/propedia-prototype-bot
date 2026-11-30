# Propedia AI 집찾기 비서 — 강남구 프로토타입

`/`에서 새 집찾기(조건 입력 → 강남구 단지 리스트업 → 단지 상세 → 확인 요청)를 시작한다. 기존 투자 지도(P63-2d)는 `/pro`에 있다.
이 저장소(`propedia-prototype-bot`)는 원본 `propedia-prototype-front - MCP`를 `freeze-v5.2-p51s`(커밋 `49a8fda`)에서 복제한 것이다.

서버 없는 정적 사이트(Vite + React + TypeScript). 사용자가 입력한 값은 브라우저 localStorage에만 저장된다.

## 실행

Node 20 이상이 필요하다.

```bash
npm install
npm run dev       # 개발 서버 (먼저 rules.yaml을 검증해 rules.json을 만든다)
npm test          # Vitest
npm run build     # 타입 검사 + 빌드 → dist/ (postbuild: check:secrets)
npm run check:dist  # dist에 /dev 화면·evals·data-src/manual·검수 파일이 없는지 + 첫 화면 JS gzip(상한 250KB, 넘으면 경고)
npm run check:dist -- --strict  # 첫 화면 JS가 250KB를 넘으면 실패
npm run preview -- --port 4180 --strictPort   # 빌드 결과 미리보기(아래 포트 규칙)
npm run lint
```

- 분석 화면: http://localhost:5173/analyze/conditions
- 룰 확인(개발용): http://localhost:5173/dev/rules — `/dev/*` 화면은 개발 서버(`npm run dev`)에서만 있다. 운영 빌드·`npm run preview`에는 없다(P11).

### 커밋 전 검사(P24)

- `npm run verify` = lint → test → build → check:dist --strict → check:secrets → review:expected --check(`&&`로 이어 하나라도 실패하면 바로 멈추고 0이 아닌 종료 코드). **커밋 전에 통과해야 한다.**
- `npm run review:expected -- --check`(= `npm run review:expected:check`): 파일을 고치지 않고 화면 값이 docs/review/expected.json과 같은지만 본다. 다르면 항목을 출력하고 실패한다.
- 저장소 안 훅 `.githooks/pre-commit`(sh, LF)이 빠른 검사 `npm run verify:quick`(lint · tests/docs-links · tests/rule-badges · check:secrets)를 돌리고 실패하면 커밋을 막는다.
  - 켜기(이 저장소 로컬 설정만, 전역 아님): `git config core.hooksPath .githooks`
  - 끄기: `git config --unset core.hooksPath`
  - `--no-verify`로 훅을 건너뛰지 않는다.

### 미리보기 포트 규칙(P11)

- 스크린샷·확인용 미리보기는 `npm run preview -- --port 4180 --strictPort`로 새로 띄운다. 4180이 차 있으면 4181~4189 중 빈 포트를 쓴다.
- 이미 떠 있는 서버를 쓰지 않는다. 확인이 끝나면 띄운 미리보기 서버를 끈다.

## 규제·비율 값(rules.yaml) 고치는 방법

1. `data-src/rules.yaml`을 연다. 이 파일이 유일한 원본이다. 코드에 비율을 직접 쓰지 않는다.
2. 각 행의 필드:
   - `rule_key`, `version`, `category`, `label`, `condition`(객체), `value`(객체 또는 null), `unit`
   - `effective_from`, `effective_to`(없으면 null) — `YYYY-MM-DD`
   - `source_title`, `source_url`(없으면 null), `checked_on`, `verified`, `note`
3. `unit`과 `value` 형식:

   | unit           | value                                                                                                                                                     |
   | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `ratio`        | `{ ratio: 0.40 }`                                                                                                                                         |
   | `pp`           | `{ pp: 3.0 }`                                                                                                                                             |
   | `man_won`      | `{ bands: [{ max_price_man: 150000, cap_man: 60000 }, ..., { max_price_man: null, cap_man: 20000 }] }` — 만 원, 경계 "이하" 포함, 오름차순, 마지막만 null |
   | `blocked`      | `{ blocked: true, message: "..." }`                                                                                                                       |
   | `assumption`   | `{ term_months: 60, rate: 0.06, repay: annuity }`                                                                                                         |
   | `region_codes` | `{ sido: ['11'], sgg_extra: [] }`                                                                                                                         |

4. 원문으로 값을 확인했으면 `value`를 넣고 `verified: true`, `checked_on`을 확인한 날로, `source_url`을 채운다.
   확인 전이면 `verified: false`. 값을 모르면 `value: null`, `note: 원문 확인 필요`.
5. 규제가 바뀌면 기존 행을 고치지 말고 같은 `rule_key`로 `version`을 올린 새 행을 추가하고,
   이전 행의 `effective_to`를 바뀌기 전날로 채운다.
6. `npm run build:rules`로 검증한다. 틀리면 "N번째 행(rule_key)의 '필드' 필드: 이유"가 출력된다.
   통과하면 `public/data/rules.json`이 다시 만들어진다. 이 파일도 함께 커밋한다.
7. `npm run dev` 후 `/dev/rules`에서 기준일을 바꿔 가며 결과를 확인한다.

## 아파트 추정 시세(P6)

```bash
npm run build:estimates                       # 검증 구간으로 설정 선택·범위 보정 → index.json·estimates.json
npm run backtest:estimates                    # rolling 백테스트(주 지표, 공시가격 미사용) → evals/price_backtest.md·json
npm run backtest:estimates -- --mode=ahead    # ahead 백테스트(참고 지표)
```

- P6.1 구간(확정월 L 기준, 데이터가 늘면 자동으로 밀림): 학습 ~L−6, 검증 L−5~L−3, 최종 평가 L−2~L.
  후보 설정 6가지(층 보정 끔·켬 × 최근 가중 없음·12개월·6개월)는 검증 구간 rolling 성적으로만 고르고,
  최종 평가 구간은 고른 설정으로 한 번만 돈다. 범위는 검증 구간 실제 오차의 10%·90% 분위(약 80% 구간).
- P8: build:estimates가 돌 때마다 설정을 다시 고르고 `evals/estimate_selection_log.json`에 기록한다(같은 기준월이면 마지막 항목을 바꿈).
  검증 구간 층 구간별 오차는 estimates.json `floor_caution`(S06 층 입력 시 10% 초과·10건 이상이면 주의 문구).

- 결과는 "추정 시세 범위(하한·중심·상한)"와 "신뢰도 A/B/C"다. 확인 화면: http://localhost:5173/dev/estimates
- `npm run fetch:gangnam` 끝에 build:estimates가 붙어 있다.
- 공시가격 열 배치 확정(직접 대조): `npm run confirm:official -- --make`로 `data-src/manual/official-apt-check.yaml` 양식을 만들고,
  부동산공시가격알리미 값을 채운 뒤 아래를 한 번에 실행한다.

```bash
npm run confirm:official && npm run load:official && npm run build:estimates && npm run backtest:estimates -- --official=on --mode=rolling
```

## 기회비용(P7, S10·S11)

```bash
npm run build:deposit   # rates.json에 예금 기준 금리(ECOS 저축성수신 + finlife 정기예금 12개월) 붙이기(네트워크 없음)
npm run build:rents     # 아파트 전월세 실거래 → public/data/gangnam/rent-compare.json(단지×평형대 전세 중앙값·최근 월세·전환율)
```

- 같은 돈을 세후 예금에 넣었을 때의 보유기간 말 금액과 비교해 "예금과 같아지는 연 상승률"과 "손익분기 월세"를 낸다.
- 계산식은 `src/engine/opportunity.ts` 머리 주석. 세율은 rules.yaml `tax.interest_income.rate`, 확인 전 규칙(매도 중개보수·양도소득세·
  취득세·매수 중개보수)은 계산에서 빼고 화면의 "반영 안 된 항목"에 보인다. 보유세는 사용자가 넣을 때만 반영한다.
- `fetch:rates`도 끝에 같은 함수로 deposit을 붙이고, `fetch:gangnam` 끝에 build:rents가 붙어 있다.
- 기존 `rents.json`(build:gangnam, /dev/complexes 요약)과 `rent-compare.json`(S10·S11)은 다른 파일이다.

## 주가지수 비교 기준(P16, S10·S11)

```bash
npm run fetch:indices   # ECOS KOSPI 월말 종가(901Y014)·원/달러 말일(731Y004) → data-src/manual/indices-raw/(gitignore). 공표값 대조
npm run build:indices   # 원자료 → public/data/indices.json(연평균·최대 하락·이동 5년 범위, 월별 값 없음, gzip 5KB 이하)
```

- 빌드 순서: `fetch:rates` = 금리 수집 → fetch:indices → build:indices(체인 끝에 붙어 있다). `npm run build`는 네트워크 없이 커밋된 indices.json만 쓴다.
- S&P500은 이용·재배포 조건을 확인한 출처가 없어 비활성이다(data-src/index-sources.md). 주식 세금·수수료 규칙(category stock)은 null이라 "반영 안 됨".
- 과거 연평균은 앞으로의 수익이 아니다. 화면 문구는 src/lib/benchmark.ts 한 곳.

## 계획·사업 고시 근거(P8, S12)

```bash
npm run import:gosi     # 프로토타입 추출 결과 → public/data/gangnam/gosi.json(단독 실행, fetch:gangnam에 없음)
```

- **Node 22.5 이상 필요(이 스크립트만 해당, 앱 빌드·실행과 무관).** 시작할 때 버전을 확인하고, 낮으면 사유와 필요한 버전을 적고 바로 멈춘다.
  `package.json`의 engines(앱 요건 Node 20 이상)는 바꾸지 않았다. `npm run build`·Vercel 빌드에는 이 명령이 들어 있지 않다.

- 프로토타입 저장소(propedia-pretotype)를 이 순서로 찾는다: 환경변수 `PRETOTYPE_DIR` → `../propedia-pretotype-main` → `../propedia-pretotype`.
  다른 곳에 있으면 `PRETOTYPE_DIR`를 지정한다(Windows PowerShell: `$env:PRETOTYPE_DIR='D:\work\propedia-pretotype'; npm run import:gosi`).
  못 찾으면 아무것도 바꾸지 않고 건너뛴다.
- 읽는 것: `extractions/D*.json`, `seed/bjd_codes.csv`, `seed/stage_templates.yaml`(단계 이름표), `db/propedia.db`(읽기 전용: 근거 확인 결과
  evidence_ok, 사업 단계·필지 목록·근거 확인된 수치, 문서 출처 URL). DB를 읽으려고 Node 22.5 이상의 내장 `node:sqlite`를 쓴다(이 스크립트만).
- 옮기기만 한다(문서를 다시 읽거나 추출하지 않음). 좌표(lat·lon·coord_source)·쪽 이미지는 가져오지 않는다.
  근거 확인 실패·참고 순위 없는 배경 항목은 건수만 남긴다. summary에 쓰면 안 되는 말이 있으면 그 summary만 null로 바꾼다.
- 검수 필요 항목(프로토타입 `needs_review`)은 `pending_review[]`에 따로 둔다(사유·근거 문장·문서·쪽·프로토타입 쪽 경로 문자열). 화면 지표에는 쓰지 않는다.
- 기한 상태(시작 전·진행 중·끝남)는 화면을 보는 날짜로 계산한다(gosi.json에는 날짜만). 프로토타입에서 새 문서를 추출하면 이 명령을 다시 실행한다.
- 확인 화면: http://localhost:5173/dev/gosi

### 고시 검수(data-src/manual/gosi-review.yaml)

1. `npm run dev` → http://localhost:5173/dev/gosi 의 "검수 대기" 표에서 근거 문장·문서·쪽을 본다.
   근거 문장만으로 판단이 어려우면 프로토타입을 띄워 적힌 쪽(`/pages/D2/p012.jpg` 같은 경로)을 본다. 어려운 항목은 skip으로 둔다.
2. 행의 accept·reject·skip 버튼을 누르면 YAML 조각이 클립보드에 복사된다(화면은 파일을 쓰지 않는다).
3. `data-src/manual/gosi-review.yaml` 맨 아래(`[]` 줄은 지운다)에 붙여 넣고 `npm run import:gosi`를 실행한다.

```yaml
- key: D2-04 # pending_review의 key
  decision: accept # accept | reject | skip
  checked_on: 2026-11-15
  note: '' # 선택
  fix: # 선택. accept하면서 범위를 고칠 때만(scope_type·scope_ref·tier)
    scope_type: BJD
    scope_ref: ['1168011000']
```

- accept → `items[]`로 올리고 `review: {state: manual_accepted, checked_on, note, fixed}`. reject → `excluded.manual_rejected`.
  skip·양식에 없음 → 검수 대기에 남음. 같은 key가 여러 번이면 마지막 항목, 검수 대기에 없는 key는 경고 후 무시.
- 원문 제목·근거 문장은 고치지 않는다. 이 파일은 git에 올린다(.gitignore 예외).

## 전세 지수·면적 보정·오피스텔(P10)

빌드 순서(데이터를 다시 받은 뒤):

```bash
npm run build:estimates             # 아파트 추정 + 시점 지수 + 전세 지수(index.json jeonse)
npm run build:officetels            # 오피스텔 단지 묶기 → gangnam/officetels-complexes.json(면적 구간 분포 출력)
npm run build:officetel-estimates   # 오피스텔 지수 선택·추정·범위 보정 → officetel-estimates.json, index.json officetel
npm run build:rents                 # 전월세 비교(전세 지수로 시점 보정한 ㎡당 분위) → rent-compare.json, officetel-rent-compare.json
npm run build:rent-ranges           # P12 동네 전월세 범위(최근 12개월 신규, 시점 보정 없음) → rent-ranges.json
npm run fetch:education             # P17 학교·통학구역·도서관·학원 원자료 → data-src/manual/education-raw/(gitignore)
npm run build:education             # P17 단지별 교육 시설 거리·개수 → complex-education.json, school-zones.geojson
npm run backtest:estimates -- --asset=apartment   # 기본값과 같음 → evals/price_backtest.*
npm run backtest:estimates -- --asset=officetel   # 오피스텔 rolling → evals/officetel_backtest.*
```

- `fetch:gangnam` 끝은 build:estimates → build:officetels → build:officetel-estimates → build:rents → build:rent-ranges → fetch:education → build:education 순서다.
  build:education은 complexes·officetels·지도 스냅샷(apartments.geojson)의 단지 위치를 쓰므로 그 뒤에 돈다. 출처는 data-src/education-sources.md.
- build:estimates는 index.json의 `officetel` 블록을 그대로 두고, build:officetel-estimates가 그 블록만 바꾼다.
- 결과물 크기 목표는 gzip 기준: estimates 300KB, index 10KB, gosi 150KB, rent-compare 60KB, officetel-estimates 100KB, officetel-rent-compare 40KB, rent-ranges 30KB, complex-education 60KB.

## 전세가율 진단(P9)

```bash
npm run diag:jeonse     # 압구정동·도곡동·세곡동 30평대 단지별 표·전세 샘플·판정 1~5(읽기 전용, -- --band=30 --dong=압구정동,…)
```

## S13 동네 지도(P13)

원본 지도 대시보드(`../propedia-pretotype-main/web`)를 이 앱 안 S13(`/analyze/map`)으로 옮겼다. 코드는 `src/features/map/`,
원본 비교용 사본은 `vendor/map-origin/`(빌드·린트·테스트 대상 아님), 조사는 `docs/map-inventory.md`.

- **개발 서버**: `npm run dev -- --port 3000 --strictPort`. 브이월드 배경 지도 키가 `localhost:3000`에 등록돼 있어 3000번을 쓴다.
  키는 `.env.local`의 `VWORLD_WMTS_KEY`(브라우저용 WMTS 키). 개발 서버 미들웨어 `/api/map-config`(scripts/map/mapConfig.ts)만 읽고
  `vite build` 결과에는 들어가지 않는다. 키가 없거나 등록되지 않은 주소면 "배경 지도를 불러오지 못했어요"와 함께 동 경계·레이어만 그린다.
- **미리보기(4180)에서는 배경이 나오지 않는 것이 정상**이다(미들웨어 없음, 브이월드에 4180 미등록).
- 운영용 `api/map-config.ts`(Vercel 함수)는 파일만 있다. 배포하지 않았다.
- 진짜 흐림(backdrop-filter, 기본 꺼짐) 확인(P14): 개발 서버에서 `/dev/map`을 열어 스위치·세기(2·4·6px)를 고르고 프레임(1초 평균)을 본다.
  설정은 이 브라우저의 개발 전용 키에 저장되고 S13이 읽는다. 운영 빌드에서는 늘 꺼짐. (`VITE_MAP_FOCUS_BLUR=1`은 저장값이 없을 때만)

### 필지 조회 서버 함수(P14, `/api/parcel-at`)

지도 빈 곳을 누르거나 "필지 보기"를 누르면 필지 경계·토지 정보(브이월드)를 실시간으로 받는다. 서버로 가는 값은 **좌표(lon·lat) 또는 필지번호(pnu) 하나뿐**이고
자산·소득·대출·즐겨찾기·조건은 보내지 않는다. 고시·사업 판정·건축물은 브라우저가 정적 파일(`public/data/map/parcel-context.json`)로 채운다.

- **개발**: `.env.local`에 `VWORLD_API_KEY`(브이월드 데이터 API 키, 서버 전용)와 `VWORLD_DOMAIN`(그 키에 등록한 서비스 URL, 예: `http://localhost:3000`)을 넣고
  `npm run dev -- --port 3000 --strictPort`. Vite 개발 서버 미들웨어(`scripts/map/parcelAtDev.ts`)가 `api/_lib/parcelAt.ts`와 같은 처리를 `/api/parcel-at`에 붙인다.
  키가 없으면 "필지 조회 키가 설정되지 않아 불러오지 못했습니다". 미리보기(`npm run preview`)·빌드 결과에는 미들웨어가 없다(`check:dist`).
- **운영(배포하지 않음)**: `api/parcel-at.ts`·`api/map-config.ts`가 Vercel 함수다. `vercel.json` rewrite는 `/api/`를 index.html로 보내지 않는다.
- 처리: 입력 검사(쿼리 키는 lon·lat·pnu만, PNU 19자리·11680), 강남구 범위 밖 좌표는 외부 호출 없이 `outside`, 전체 8초(요청 하나 4초·재시도 1회),
  메모리 캐시 10분·500건(파일·DB에 남기지 않음), 같은 IP 1초 1회·1분 30회(넘으면 429 "잠시 뒤 다시 눌러 주세요").

| 운영 환경변수(Vercel)  | 쓰는 곳              | 내용                                                                 |
| ---------------------- | -------------------- | -------------------------------------------------------------------- |
| `VWORLD_WMTS_KEY`      | `api/map-config.ts`  | 배경 지도(WMTS) 브라우저용 키. 브이월드에 배포 주소를 등록해야 타일이 나온다 |
| `VWORLD_API_KEY`       | `api/parcel-at.ts`   | 브이월드 데이터 API 키(연속지적도·토지 3종). 서버 전용, 브라우저로 나가지 않음 |
| `VWORLD_DOMAIN`        | `api/parcel-at.ts`   | 데이터 API 키에 등록한 서비스 URL(`domain` 파라미터). 없으면 원본 운영 주소 |

### 즐겨찾기·S14(P14)

S13 인스펙터·S12 단지 행·Ctrl K 단지 요약의 별로 넣고 뺀다(최대 30개, 이 브라우저 localStorage에만). S13 왼쪽 '즐겨찾기' 탭, 지도 아래
"즐겨찾기 n개 · 다음으로" → S14 즐겨찾기 정리(메모·순서·지도에서 보기). S15~S17은 준비 중.

### 단지 대표 PNU·지도 연결 사람 결정(P14)

`data-src/complex-pnu-overrides.yaml`(한양7 527/528, 같은 PNU에서 못 고른 4건). `decision`을 정하면 `npm run build:pnu-overrides`(dev·build 전에 자동)가
`public/data/gangnam/complex-pnu-overrides.json`을 만들고 S13 지도 연결이 따른다. 대표 PNU 결정은 다음 `npm run build:gangnam`에서 complexes.json에도 들어간다.

### 지도 데이터 스냅샷(`npm run map:export`)

- 원본 저장소의 API 서버(FastAPI)가 있어야 한다. 스크립트가 원본의 기존 `.venv`로 `127.0.0.1:8000`에 직접 띄우고(바이트코드 쓰기 끔),
  끝나면 끈다. 8000번에 이미 서버가 떠 있으면 실패한다(떠 있는 서버는 쓰지 않음). 원본 위치는 `MAP_ORIGIN_DIR`(기본 `../propedia-pretotype-main`).
- 오늘 기준 응답(manifest·notices·projects·feed·health·사업 2·규제 5·단지 685·실거래 묶음)과 허용한 base·layers 파일을
  `public/data/map/`에 쓴다. config(키)·timeline·필지 조회는 저장하지 않는다. `/pages/` 쪽 이미지 등 원본 전용 링크는 null.
  P14: 원본 서버를 `PROPEDIA_LIVE=0`(외부 호출 없음)으로 띄우고, 필지 조회 조합 자료 `parcel-context.json`(법정동별 고시 층·사업 필지 판정·사업 중심점·
  건축물 빌드 캐시)도 원본 `/api/v1/lookup`으로 받아 쓴다.
- `public/data/map/SNAPSHOT.json`에 원본 커밋·추출 시각·기준일·파일별 sha256·제외 파일과 사유가 남는다. 사이드바 데이터 기준일에
  "지도 데이터 n월 n일(원본 커밋 xxxxxxx)"로 보이고 60일이 지나면 경고한다.
- 시작·끝에 원본 `git status --porcelain`을 비교해 달라지면 실패한다. 실패하면 기존 `public/data/map/`을 그대로 둔다.
- 갱신 방법: 원본 저장소를 최신으로 맞춘 뒤(사람이) `npm run map:export` → `npm test`(스냅샷 검사) → 커밋.

```bash
npm run diag:jeonse -- --asset=officetel     # 받을 보증금 ≥ 추정 시세 행과 판정 1~5(오피스텔·아파트)
```

- 오피스텔 단지 합치기를 사람이 정하려면 `data-src/officetel-overrides.yaml`의 `decision`을 `split`·`merge`로 바꾸고
  `npm run build:officetels && npm run build:officetel-estimates && npm run build:rents`.
- 배포 전 검토는 `REVIEW_CHECKLIST.md`.

## 문서

- `CLAUDE.md` — 원칙, 구조, 작업 단위와 작업 기록
- `HUMAN_TODO.md` — 사람이 해야 할 일(원문 대조, 저장소·배포 연결)
- `REVIEW_CHECKLIST.md` — 배포 전 검토(화면별 숫자, 확인 안 된 규칙, 한계, 문구, 개인정보)
