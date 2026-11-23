# P44 평형 정보 — 자료 모양·원천·맞춰 본 숫자·화면·글자 예산

계획서 v4 P44. 결정 D98~D103(docs/review/DECISIONS.md), 고치기 전 조사는 [P44-area-survey.md](P44-area-survey.md). 판정(fit.ts)·신호등·나이 기준·규칙 숫자·평형대 경계는 바꾸지 않았다.

## 1. 자료 파일 `public/data/gangnam/complex-areas.json`

`npm run build:areas`(scripts/build-areas.ts, 네트워크 없음). 계산은 src/engine/areaInfo.ts(순수), 형식은 src/data/complexAreas.ts(zod).

| 칸 | 내용 |
|---|---|
| `basis` | `exclusive_area`(평형대는 전용면적 기준) |
| `period` | complexes.json `period` 그대로(2023-12~2026-11) |
| `sources` | 실거래 매매·전월세(trades-matched·rents-matched 머리) + 공동주택 기본 정보(complexes.json sources) |
| `supply` | `{ status, reason }` — 건축물대장 `unavailable`(complex-units.json 이유 그대로) |
| `kapt_buckets` | `le60·le85·le135·gt135` ↔ `kaptMparea60·85·135·136` |
| `complexes[id].areas` | `{ m2, band, sale, rent, last_sale, last_rent }` m2 오름차순. m2 = 원자료를 소수 둘째 자리로 반올림(D99), band = `areaBand(m2)`, 마지막 달은 `YYYY-MM` |
| `complexes[id].kapt` | `{ le60, le85, le135, gt135, households, sum_mismatch }`(K-apt 단지·캐시 있을 때만) |
| `stats` | 단지 수·줄 수·합 불일치·네 칸 0·해제 제외 건수 |

- 거래도 K-apt도 없는 단지는 넣지 않는다(화면 "자료 없음"). 가격·층·거래 방식은 넣지 않는다.
- **실행 시각(`generated_at`)이 없다.** 단지 키는 id 순, 줄은 m2 순 — 두 번 돌려 sha256이 같다(2026-11-24 `e2c0ce6f8b571ef98a35742b437f29b3c38da0934bb7de423d3780ccb9928825`).
- 크기 289.4KB · gzip -9 30.1KB(상한 40KB). git·배포에 들어간다. MCP 함수 includeFiles 패턴(`gangnam/*.json`)에도 실리지만 MCP 코드는 읽지 않는다(함수 크기 +289KB, 묶음 그대로).

## 2. 맞춰 본 숫자(build:areas 검사, 다르면 exit 1 — 2026-11-24 모두 통과)

1. 단지마다 `sale` 합 = complexes.json `trade_count_36m`(같은 정의: trades-matched 매매, 기간 안, 해제는 원자료 단계에서 이미 빠짐) — 713곳 모두 같음
2. `sale`이 있는 줄의 평형대 집합 ⊇ `area_bands` — 어긋난 단지 0(소수 둘째 자리 반올림으로 평형대가 바뀐 줄 없음)
3. K-apt 단지 `households` = complexes.json `households` — 227곳 모두 같음
4. `m2 > 0`, `areaBand(m2) === band`

| 항목 | 값 |
|---|---:|
| 단지(complexes.json) | 713 |
| 거래된 면적 있음 | 706 |
| K-apt 세대 구성 있음 | 227 |
| 둘 다 | 220 |
| 둘 다 없음(파일에 없음) | 0 |
| 줄 수 | 2,889 |
| 단지당 줄 수 중앙값 · 최대 | 3 · 27 |
| K-apt 합 불일치 · 네 칸 모두 0 | 0 · 12 |
| 해제 제외(매매 · 전월세) | 693 · 0 |

## 3. 화면

대시보드 인스펙터 단지 카드(`DashAppCard`)의 "왜 이 색이에요?" 바로 아래 접힌 섹션 '평형 정보'(src/components/area/AreaInfoSection.tsx). 관심 단지 흐름 카드 ①도 같은 카드라 같은 자리에 하나("더 보기" 안에는 없음).
오피스텔·사업·필지 카드, 왼쪽 탭, 지도, 레거시 화면에는 없다.

- **접힌 머리**: 제목 "평형 정보" + 요약(complexes.json `area_bands` — 매매 기준이라 문구도 매매): "매매된 평형대 20평대·30평대"(셋 이상이면 "20평대~40평대+") / K-apt인데 매매 없음 "최근 3년 매매 없음" / 그 밖 요약 없음.
  자료 파일을 받지 않고 만든다.
- **펼친 내용**(AreaInfoBody, 지연 묶음 — 처음 펼칠 때 `/data/gangnam/complex-areas.json`을 한 번 받고 세션 메모리(같은 출처 로더 `createJsonLoader` 그대로 — 새 fetch 자리를 만들지 않음),
  실패하면 섹션 안 "평형 자료를 불러오지 못했어요." + [다시 시도], 화면 위 공용 안내(P20 C-5)도 함께):
  1. 거래된 전용면적 — 줄마다 "전용 84.97㎡ / 30평대 / 매매 12 · 전월세 30 / 마지막 2026.10", 처음 7줄 + [더 보기 (n)], 출처 "국토교통부 실거래가 · 2023.12~2026.11 · 해제 거래 제외". 거래가 없으면 "최근 3년 거래된 면적이 없어요." 한 줄.
  2. 전용면적별 세대수(K-apt 단지만) — 네 줄(0도 보임) + "이 구간은 평형대와 경계가 달라요(원문 확인 전)." (+ 합 불일치·네 칸 0 안내) + "공동주택 기본 정보 · 받은 날 2026.11.14".
  3. 공급면적 — "공급면적은 건축물대장 자료가 들어오면 보여 드려요."
  4. "평형대는 전용면적 기준이에요."(`<Term>` 전용면적·공급면적)
- '내 평형대': 조건 평형대 칸이 사람·AI가 채운 값이고 아파트일 때 그 줄 끝에 글자만(D103).
- 펼침 상태는 저장하지 않는다(흐름 카드 `interestOpen`과 따로). 평 환산 숫자·순위·추천·"인기 평형"·"많이 팔린" 없음.

## 4. 글자 예산(공백 제외, 이름·숫자·목록 데이터 data-role="name" 제외, review:screens P44 절 — docs/review/AREA_P44.md)

| 영역 | 상태 | 전 | 후 | 한도 |
|---|---|---:|---:|---:|
| `inspector`(접힘) | 은마 | 139 | 157 | 160 |
| `inspector`(접힘) | 래미안 레벤투스 | 122 | 134 | 160 |
| `inspector`(접힘) | 강남상가(실거래만) | 119 | 132 | 160 |
| `interest-flow`(기본) | 흐름 카드 ① | 88 | 107 | 200 |
| `area-info`(펼침) | 은마 · 레벤투스 · 강남상가 · 흐름 카드 ① | — | 103 · 93 · 64 · 106 | 120 |

'전'은 같은 측정값에서 새 머리 줄(제목 4자 + 요약)을 뺀 값이다. 펼친 내용이 처음 132자(래미안 레벤투스 — 거래 없는 단지에 제목·출처 줄이 함께 보임)·124자(흐름 카드 — "더 보기" 숫자)로 넘어
거래 없는 단지는 한 줄 안내만, K-apt 안내는 출처 줄과 겹치는 말을 빼고, [더 보기]의 숫자는 데이터로 표시해 맞췄다.

## 5. 크기·요청

- 첫 화면 JS·엔트리 묶음: 변화 0(섹션 머리는 지도 화면 묶음, 펼친 내용은 따로 지연 묶음).
- 첫 화면·지도 진입·카드 열기만으로는 complex-areas.json 요청 0, 펼치면 1, 다시 펼쳐도 1(tests/p44-area-network).
