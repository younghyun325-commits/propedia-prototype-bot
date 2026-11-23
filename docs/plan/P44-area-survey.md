# P44 평형 정보 — 고치기 전 조사

2026-11-24, 시작 커밋 415b700. 네트워크 없이 저장소 안 파일만 읽었다(`fetch:*` 실행 안 함, 웹 검색 안 함).
결과는 [P44-area.md](P44-area.md), 결정은 D98~D103(docs/review/DECISIONS.md).

## 1. 지금 평형이 보이는 곳

| 자리 | 보이는 칸 | 원천 파일 |
|---|---|---|
| S12 단지×평형대 표(레거시) | 단지 · 평형대 이름(`anyBandLabel`) · 추정 범위 · 상태 칸(`statusForBand`) · 전세 건수 | estimates.json(`area_band` 행)·rent-compare.json·complexes.json |
| 인스펙터 단지 카드 '추정 시세'(대시보드) | "추정 범위(30평대)" · 신뢰도 · 전세가율 — **고른 평형대 한 줄만** | estimates.json·rent-compare.json |
| 인스펙터 '실거래'(원본 지도 섹션, `DashOriginSection`) | 원본 지도 면적대별 실거래(원본 스냅샷 기준, 이 앱 평형대 아님) | public/data/map/feature/apartment… |
| `AgeCard` 평형 한 줄 | "평형 구성(평형대별 세대수)은 건축물대장을 받은 뒤에 보여요"(`UNITS_PENDING_NOTE`) — 대장이 없어 늘 이 문장 | complex-units.json(`register.status: unavailable`) |
| "왜 이 색이에요?" 평형대별 결과(접힘) | 고른 평형대마다 상태·까닭 | fit.ts 결과 |
| S14 카드(레거시) | 즐겨찾기한 평형대 이름 한 개 | favorites + estimates.json |

**단지에 어떤 전용면적이 실제로 거래됐는지, 세대가 어떤 면적에 몇 세대인지 보이는 곳은 없다.** complexes.json에 `area_bands`(매매가 있었던 평형대 목록)는 있으나 화면에 쓰이지 않는다.

## 2. 거래 원자료

| 파일 | 건수 | 단지 id 칸 | 면적 · 날짜 칸 | 기간 | 해제 |
|---|---|---|---|---|---|
| data-src/derived/trades-matched.json(매매) | 9,728 | `complex_id`(모두 채워짐) | `area_m2` · `contract_date` | 2023-12~2026-11 | `cancelled` 칸이 있으나 모두 false — 수집 단계에서 이미 뺐다. 뺀 건수는 data-src/derived/trades.json 머리 `cancelled_excluded` **693** |
| data-src/derived/rents-matched.json(전월세) | 69,407 | `complex_id`(모두 채워짐) | `area_m2` · `contract_date` | 2023-12-01~2026-11-13 | 해제 칸 없음, rents.json 머리 `cancelled_excluded` **0** |

- complexes.json에 없는 단지 id(분류 '기타' 등): 매매 4곳 30건, 전월세 422건 — 평형 자료에서도 뺀다(화면 단지 목록 밖).
- `area_m2`는 소수 셋째·넷째 자리가 오는 값이 있다(매매 1,975건·전월세 13,512건, 예: 84.993·51.7377). D99에 따라 둘째 자리 반올림으로 합친다.
- **`trade_count_36m` 정의**(scripts/gangnam/build.ts `count36`): trades-matched의 **매매만**, 같은 `complex_id`, 계약월이 `period` 안. 해제는 원자료 단계에서 이미 빠져 있다.
  위 정의로 직접 세어 713곳 모두 같았다(불일치 0). `area_bands`(`bandsOf`) = 같은 매매 행의 `areaBand(area_m2)` 집합(원값 기준, 반올림 없음).
- 매매가 0건인 단지: K-apt 25곳(그중 18곳은 전월세 거래가 있음), 실거래만 단지 186곳(모두 전월세에서 나온 단지). 매매도 전월세도 없는 단지는 K-apt 7곳.
  → `area_bands`만으로 만드는 접힌 요약은 "매매" 기준임을 글에 밝혀야 한다(전월세만 있는 단지에 "거래 없음"이라 쓰면 틀림).

## 3. K-apt 원본 캐시

- data-src/raw/kapt/basis/*.json 236개(단지 목록 전체, 파일 시각 2026-11-14). complexes.json의 kapt 단지 227곳 모두 캐시가 있다.
- 네 칸 `kaptMparea60`·`kaptMparea85`·`kaptMparea135`·`kaptMparea136`이 모두 숫자인 곳 227곳, 네 칸 합 = `kaptdaCnt`인 곳 227곳(합 불일치 0곳), `kaptdaCnt` = complexes.json `households` 227곳.
- **네 칸이 모두 0인 곳 12곳** — 이 단지들은 `kaptdaCnt`도 0이다(자료가 비어 0으로 옴): 채널리저브·알파임하우스아파트·역삼우정에쉐르2·펜트힐 캐스케이드·청담르엘·디에이치 대치 에델루이아파트·
  아크로삼성·디에이치퍼스티어아이파크·신사삼성래미안아파트·대치르엘·타워팰리스1차·개포1차2차우성. 화면에서는 값을 그대로 두고 "값이 비어 0으로 와요" 안내를 붙인다.
- 역삼자이아파트(`A10027474`) = 104 · 156 · 148 · 0, 합 408 = `kaptdaCnt` 408 — 지시와 같음.
- 받은 날: complexes.json sources "국토교통부_공동주택 기본 정보제공 서비스" `fetched_at` 2026-11-14.
- **네 칸의 경계 뜻(이하·초과)**: 저장소 안에서 이 칸을 설명한 명세·문서를 찾지 못했다(검색 대상: src·scripts·docs·data-src(원본 제외)·tests — 칸 이름은 tests/fixtures/kapt 원본 응답 2개에만 있음). **명세 원문 대조 전**으로 둔다. 구간 이름(60㎡ 이하 · 60~85㎡ · 85~135㎡ · 135㎡ 초과)은 칸 이름에서 읽은 것이다.

## 4. 공급면적

- public/data/gangnam/complex-units.json `register.status: "unavailable"`, 이유 "건축HUB 건축물대장 서비스에 서비스키가 등록되지 않아 받지 못했어요(2026-11-21 사전 점검…)", 대상 PNU 899·받은 PNU 0, `complexes` 빈 목록.
- build:register 공급면적 방식(`supply_method`): 같은 호(관리번호·동·호)의 전유면적 합 + 지상 공용 중 주거 공용(주차·기계·전기·관리·경비·노인·보육·근린·판매 기타 공용 제외), 공용 줄이 없는 호는 계산하지 않음.
- → 이번에는 공급면적을 비우고 그 사실 한 줄만 보인다.

## 5. 오피스텔

- 대시보드 인스펙터는 오피스텔 단지도 같은 `DashAppCard`로 그린다(`p.assetType === 'officetel'`, 머리 "· 오피스텔"). 이번에는 이 경우 평형 정보 섹션을 두지 않는다.
- 오피스텔 원자료(officetel-trades-matched·officetel-rents-matched)는 있으나 K-apt 세대 구성이 없고, 면적 구간이 O1~O4라 아파트 평형대와 섞지 않는다 — 다음 단계 일.
- 사업 카드·필지 카드는 다른 부품이라 섹션이 생기지 않는다.

## 6. 쉬운 말·금지어

- 지금 평형 관련 문구("평형 구성(평형대별 세대수)은 건축물대장을 받은 뒤에 보여요" 등)에 금지어는 없다.
- 새 문구에서 피할 것: "인기 평형"·"많이 팔린"·순위·추천, 평 환산 숫자(전용 ㎡ ÷ 3.3 — 시장의 "34평"은 공급면적 기준이라 섞이면 헷갈림, D100).
- 용어 사전에 `exclusive-area`(전용면적)·`supply-area`(공급면적)·`area-band`(평형대)가 있다 — `<Term>`으로 그대로 쓴다.
