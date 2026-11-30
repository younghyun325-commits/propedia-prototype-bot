# 공동주택 공시가격 API — A03b K (D289, H-67 열림)

## K-1 요청·응답(2026-12-01 실제 응답으로 확인)

| 항목 | 내용 |
|---|---|
| 주소 | `https://api.vworld.kr/ned/data/getApartHousingPriceAttr` (국토교통부 공동주택가격, 브이월드) |
| 요청 변수 | `key`(VWORLD_API_KEY)·`domain`(VWORLD_DOMAIN — 키 서비스 URL에 등록한 주소)·`pnu`(19자리)·`stdrYear`(기준연도)·`format=json`·`numOfRows`(쪽 크기, 1,000으로 받음)·`pageNo` |
| 동·호 변수 | 쓰지 않음(PNU 전체를 쪽으로 받음) |
| 응답 | `apartHousingPrices.field[]`(하나면 객체) + `totalCount`·`numOfRows`·`pageNo`·`resultCode`·`resultMsg` |
| 쓰는 칸 | `pnu`·`stdrYear`·`stdrMt`·`prvuseAr`(전용면적 ㎡)·`pblntfPc`(공시가격 원)·`dongNm`·`hoNm`·`lastUpdtDt` — **동·호·호 단위 값은 git 밖 원본에만** |
| 자료 없음 | `{"response": {"totalCount": "0", "resultCode": ""}}`(apartHousingPrices 없음) → 빈 응답 |
| 중복 | 같은 호가 두 번 온다(은마 4,424세대 → totalCount 8,848). `build:pubprice`가 PNU·동·호·기준연월로 하나만 남긴다(가장 늦은 lastUpdtDt) |
| 쪽 크기·호출 수 | 쪽당 1,000행. 단지당 평균 1.3번(PNU 736개 × 1쪽 + 2쪽 이상 193번 = 929번 / 712곳) |

## K-2 시험(단지 3곳, 기준연도 2026)

| 단지 | 호출 | 호 수(중복 정리 뒤) | 평형대별 호 수 |
|---|---:|---:|---|
| 은마(4,424세대·1979) | 9 | 4,424 | 20평대 2,674 · 30평대 1,750 |
| 청담자이(708세대·2011) | 2 | 708 | 20평대 446 · 30평대 262 |
| 청담린든그로브아파트(114세대·2017) | 1 | 114 | 30평대 76 · 40평대 이상 38 |

## K-3 수집 결과(2026-12-01)

- 대상: 마스터 아파트 중 PNU가 있는 712곳 · PNU 736개(오피스텔은 공동주택가격 대상이 아님). 초당 3건.
- 호출: 시험 12 + 먼저 30곳 140(실패 5 = 3.6% — 모두 "자료 없음" 응답을 모양 오류로 본 것, 분류를 고친 뒤 다시 받음) + 나머지 797(실패 0) = **949건**, 마지막 실행 약 5분.
- 받은 단지 701곳(값 있는 평형대가 하나 이상 701곳), 자료 없음 PNU 31개, 호 168,318(단지별 합 — 같은 PNU를 쓰는 단지가 여럿이면 같은 호를 그 단지들에 모두 셈. 응답 전체로는 136,812호).
- 평형대 1,224개 중 값 있음 1,014 · 5호 미만이라 값 없음 210.

## K-4 기존 공시가격 파일(H-16)과 대조

- 기존 파일: `data-src/manual/official-apt/extracted/CO_AP_PRC_20260430_11680.TXT`(CP949·`|`·헤더 없음·열 25개, 2026.1.1 기준으로 보임, 강남구 177,198행), 열 배치는 `data-src/official-apt-layout.yaml` 추정(confirmed: false).
- 추정 열(법정동 6·대지 구분 12·본번 14·부번 15·동 18·호 21·가격 23)로 PNU·동·호를 만들어 비교(값은 이 문서에 적지 않음):
  - **표본 20호(단지 순서대로 고르게) — 일치 20 · 불일치 0 · 못 찾음 0**
  - 전체: 일치 136,576 · 불일치 0 · 기존 파일에 같은 동·호 없음 236
- 그래서 기존 파일의 추정 열 배치도 맞다는 근거가 생겼다(H-16을 닫을지는 영현 님 판단).

## 공개 쪽에 호 단위 값이 없음을 확인한 방법

- `data-src/derived/pubprice.json`은 단지 → 평형대 → `{median_won(만 원 반올림, 5호 미만 null), units}`만(테스트가 칸 이름·5호 규칙·만 원 단위를 검사).
- 사실 파일·마스터·MCP 출력에 `dongNm`·`hoNm`·`floorNm`·`pblntfPc`·`prvuseAr`·최솟값·최댓값 칸이 없다(tests/engine/facts/pubprice.test.ts). MCP `facts_for_ai`에는 공시가격 줄 자체가 없다(D210·D290과 같게 돈 값 없음).
- 원본은 `data-src/raw/pubprice/`(`.gitignore`의 data-src/raw/).
