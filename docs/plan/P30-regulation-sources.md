# P30 규제 문구 출처 조사 (2026-11-20)

계획서 v3 5-1(규제 정보를 한 곳에서), 지도 요청 4·13·16번. 코드는 고치지 않고 조사만 했다(B절).
조사 기준 커밋: `4a96920`(P29b). 출처 링크·원문 대조 상태는 `data-src/regulations.yaml`과 P30 I절의 새 관문(규제 정보 원문 대조)을 본다.

## B-1. 규제 문구가 나오는 곳

### 찾은 말의 파일별 횟수

`src`·`public/data`·`data-src`(수집 원자료 `data-src/raw/` 제외)에서 찾았다. `public/data/map/**`(지도 스냅샷) 포함.

| 파일 | 21개 구 | 25개 구 | 조정대상지역 | 투기과열지구 | 토지거래허가 |
| --- | --- | --- | --- | --- | --- |
| public/data/gangnam/gosi.json | 5 | 6 | 5 | 4 | 8 |
| public/data/map/feature/regulation/D6.json | – | 1 | – | – | 20 |
| public/data/map/feature/regulation/D7.json | 14 | 3 | 19 | – | – |
| public/data/map/feature/regulation/D8.json | 3 | 2 | 6 | 20 | – |
| public/data/map/feed.json | 2 | – | 4 | 3 | 6 |
| public/data/map/notices.json | 4 | 3 | 3 | 3 | 3 |
| public/data/map/parcel-context.json | 28 | 42 | 44 | 43 | 47 |
| data-src/rules.yaml · public/data/rules.json | – | 1 | 1 | 1 | – |
| src (코드) | 0 | 0 | 용어 사전만 | 용어 사전만 | 용어 사전만 |

그 밖에 `public/data/map/health.json`·`manifest.json`(레이어 이름), `public/data/products/mortgage.json`(상품 설명 원문)에 '조정대상지역'·'토지거래허가'가 있지만 규제 범위 문구가 아니어서 이번 범위 밖이다.
D5(압구정 아파트지구 토지거래허가구역 재지정)·D10(대치동 개발행위허가 제한)은 세 규제와 다른 지정이라 연결하지 않는다.

### 자료 파일 6종과 화면

P28 조사표의 "자료 파일 6종"은 아래와 같다. **자료 파일은 고치지 않는다**(K절). P30부터 화면은 세 규제 항목일 때 `regulationText`(regulations.yaml) 문구를 보여 준다.

| # | 파일 | 필드(세 규제 항목) | 원래 문구 예 | 그리는 컴포넌트(P29까지) | P30 처리 |
| --- | --- | --- | --- | --- | --- |
| 1 | `public/data/map/notices.json` items D6-01·D7-01·D8-01 | `short_title`, `title`, `effective_label`, `target_note` | "조정대상지역 지정 (서울 21개 구 신규)" | S13 '고시' 탭 `panel/NoticesTab.tsx` | panel 변형 + 한 번 누르면 인스펙터 |
| 2 | `public/data/map/feature/regulation/D6·D7·D8.json` | `title`, `subtitle`, `sections.regulation.{title, summary, scope_label, target_note, evidence}`, `history` | "조정대상지역 지정: 서울 25개 구", "신규 지정은 21개 구이고, 강남구는 기존 지정" | S13 인스펙터 `inspector/Inspector.tsx` 머리 + `inspector/RegulationView.tsx` | 인스펙터 규제 화면(새, E-4)으로 바꿈. 원문은 "원문 보기" 링크만 |
| 3 | `public/data/map/feed.json` items doc D6·D7·D8 | `short_title`, `related[].effective_label` | "조정대상지역 지정 (서울 21개 구 신규)" | S13 '고시' 탭 아래 `panel/FeedTab.tsx` | chip 변형 이름·범위 |
| 4 | `public/data/map/parcel-context.json` `dongs.*.layer_items.city` D6-01·D7-01·D8-01 | `title`, `summary`, `effective_label` | "토지거래허가구역 지정: 서울 전역 아파트"(14개 동 모든 필지에 같은 줄) | S13 필지 패널 `inspector/ParcelView.tsx` LayerNotices '서울 전역' | panel 변형 + 토허제 판정 줄(F절) |
| 5 | `public/data/gangnam/gosi.json` items D6-01·D7-01·D8-01, documents D6·D7·D8 | `title`, `summary`, `scope_note`, `target_note`, `evidence`, documents `short_title` | "조정대상지역 지정: 서울 25개 구", "신규 21개 구 + 기존 4개 구 = 서울 25개 구" | S12 표 위 "강남구 전체·서울시 전체에 적용되는 고시"·동 펼침 `pages/analyze/S12RegionsPage.tsx` ItemLine. /dev/gosi(개발 전용) | panel 변형(S12). /dev/gosi는 원자료 확인 화면이라 그대로 |
| 6 | `data-src/rules.yaml` → `rules.json` `region.regulated` | `note` | "서울 25개 구 전체 + 경기 일부(2025.10.16부터). 경기 목록 원문 확인 필요" | 화면에 안 나옴(/dev/rules·RULE_VERIFICATION 내부 문서) | 그대로(규칙 원본, 관문 H-01) |

화면 수: 고시 탭 목록 1, 고시 피드 1, 인스펙터 1, 필지 패널 1, S12 1 = **5곳**이 P30에서 `regulationText`로 바뀐다.

## B-2. 요청 4의 "상단 박스"

1. 이 앱(`v3-mcp`) 상단 바 `src/components/TopBar.tsx`: 규제 박스 없음. S13 지도 위: 동 칩(`DongChips`)뿐, 규제 박스 없음.
2. `vendor/map-origin/src/app/TopBar.tsx`(원본 지도 앱): **있음.** 상단 바 고시 칩(`data-testid="notice-chip"`, 134–157행, 글자 = `short_title`) → 팝업(`notice-popover`, 89행) → "인스펙터에서 보기"(`notice-open-inspector`, 111행) = 두 번 누름. 원본 배포본이 이 화면이고, 이 앱은 P13에서 같은 목록을 '고시' 탭으로 옮겼다(그래서 빠짐).
3. 이 앱의 대상은 '고시' 탭의 규제 항목 3건(D6·D7·D8). 지금 '고시' 탭 1번 + "인스펙터에서 보기" 1번 = 2번 누름.

→ E절에서 S13 지도 위(동 칩 줄 아래, 열린 지도 영역)에 규제 칩 줄을 새로 만들고, 칩·고시 탭 항목 모두 한 번 누르면 인스펙터 규제 화면이 열리게 한다.

## B-3. parcel-at 토지이용계획 표본 10개

필지 조회 서버 함수와 같은 처리(`api/_lib/vworld.ts getLand`)로 PNU만 보내 받았다(2026-11-20, 응답은 저장하지 않음). `zones`(토지이용계획 지정 이름 + 포함 관계)에서 '토지거래'가 든 항목만 적는다.

| 구분 | PNU | 아파트 목록 | 오피스텔 목록 | 토지 이용 상황 | 토지이용계획의 토지거래허가 항목 |
| --- | --- | --- | --- | --- | --- |
| 아파트 | 1168010600103160000 | 있음 | – | 아파트 | 토지거래계약에관한허가구역(포함) |
| 아파트 | 1168011000105280000 | 있음 | – | 아파트 | 토지거래계약에관한허가구역(포함) |
| 아파트 | 1168010400101340038 | 있음 | – | 아파트 | 토지거래계약에관한허가구역(포함) |
| 아파트 | 1168010600105060000 | 있음 | – | 아파트 | 토지거래계약에관한허가구역(포함) |
| 아파트 | 1168011000104260000 | 있음 | – | 아파트 | 토지거래계약에관한허가구역(포함) |
| 오피스텔 | 1168010100106480001 | – | 있음 | 상업기타 | 토지거래계약에관한허가구역(포함) |
| 오피스텔 | 1168010100107020013 | – | 있음 | 업무용 | 토지거래계약에관한허가구역(포함) |
| 단독주택 | 1168011400106250000 | – | – | 주상기타 | 토지거래계약에관한허가구역(포함) |
| 상가(근린생활) | 1168011400106230000 | – | – | 주거기타 | 토지거래계약에관한허가구역(포함) |
| 빈 땅(지목 전) | 1168011300101220000 | – | – | 상업용 | 토지거래계약에관한허가구역(포함) |

참고로 업무시설 1168010100107370000도 같은 항목이 있었다. 등록일(`registered_on`)은 2026-05-18·2026-06-10으로 지정일이 아니다.

**결과: 표본 10개 모두 같은 항목이 있다.** 토지이용계획 자료는 용도(아파트·오피스텔·단독)를 가리지 않고 같은 이름을 적고, 같은 이름은 한 줄로 합쳐져(`dedupeZones`) 어떤 지정(서울 전역 아파트·압구정 등)인지도 구분되지 않는다.
→ F절 판정은 계획서 순서를 따르되, 아파트 목록에 없는 필지의 "다른 토지거래허가구역" 문장은 단정하지 않는 말로 바꿨다(보고서 '애매했던 점').

빈 땅 표본은 건축물대장 자료(parcel-context)에 건물이 없는 필지 중 지목이 '전'인 곳을 골랐다(토지 이용 상황은 '상업용'으로 나옴).

## B-4. 판정에 쓰는 목록

| 목록 | 위치 | 수 |
| --- | --- | --- |
| 아파트 단지 PNU ① | `public/data/gangnam/complexes.json` `complexes[].pnu`(complex-pnu-overrides.yaml 결정 반영, 지금 결정 0건) | 단지 713, PNU 702 |
| 아파트 단지 PNU ② | `public/data/map/layers/apartments.geojson` `properties.pnus`(원본 지도 단지 신고 PNU 목록) | 단지 685, PNU 675 |
| 아파트 PNU 합집합(①∪②) | 판정에 쓰는 목록 | **749**(②에만 47) |
| 오피스텔 PNU | `public/data/gangnam/officetels-complexes.json` `complexes[].pnu`(실거래 최빈값) | 단지 218, PNU 218 |
| 두 목록에 모두 있음 | 아파트·오피스텔 실거래가 같은 필지에 있는 건물 | **47** |

겹치는 47개는 F-5대로 '적용'으로 본다. 목록은 `docs/plan/P30-overlap-pnus.md`.
