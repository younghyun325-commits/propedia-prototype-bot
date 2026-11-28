# 하드코딩 숫자 점검(P63-0 §5)

**까닭**: P61-2에서 도곡개포한신 구역이 생기자 "그리는 사업 2곳"을 박아 둔 화면 검사 9건이 깨졌다. 자료가 바뀌면 달라지는 숫자를 미리 찾는다.
**모은 방법**: `tests/`·`scripts/`(fixtures 제외, 주석 줄 제외)에서 단지 수(931·862·69·713·218)·판정 합(2357)·연결 수(628)·필지 수(899)·관문 수(7/23)·`futureCount`·`tower_count`·`building_count`·
`counts: { projects`·`toHaveLength(두 자리 이상)`을 글자로 찾았다 → **112곳**. 사람이 뜻을 보고 나눴다.

## 1. 고친 곳(이번 5파일 + P61-2의 화면 검사)

| 파일 | 전 | 후(자료에서 읽음 — tests/helpers/dataCounts.ts) |
|---|---|---|
| tests/p37-loading.test.tsx | 그리는 사업 id 3개 고정 | `drawnProjectIds(결과 파일)` — 권리 보류 아닌 사업 |
| tests/p60-massing-screen.test.ts | 모형 목록 [은마, 도곡] 고정 | `massingRecords()` — 사람이 쓴 모형 기록(yaml) |
| tests/p55-purpose-groups.test.tsx | 오피스텔 218·정비사업 3 고정 | `officetelCount()`·`insideZoneCount()`(대표점이 구역 다각형 안 — 검사 대상 함수를 쓰지 않고 다시 셈) |
| tests/p36-future-build.test.ts | 커밋된 결과 counts 3·1, id 3개 고정 | 지금 사업 파일을 검사한 결과(`validateFuture`) |
| tests/p37-existing-projects.test.ts | 결과 counts 3·1 고정 | 같은 검사 결과(ready 목록 자체는 그 사업들 상태를 보는 것이라 고정 의도로 둠) |
| scripts/review/screens.ts(P61-2 커밋 ②b) | 실제 자료 futureCount 2(8곳) | `REAL_FUTURE_COUNT`(결과 파일에서) |

확인: `tests/p63-hardcoded.test.ts` — (가) 사업·구역을 더한 시험 자료에서도 기대값이 따라와 통과, (나) 결과에서 사업 하나가 빠진 시험 자료와 옛 고정 숫자 2는 실패.

## 2. 고정 의도(바꾸지 않음)

| 종류 | 곳 | 까닭 |
|---|---|---|
| 가상 예시 사업 수 | scripts/review/screens.ts futureCount 2(가상 사업 A·B, 1342·1343·1354·1355·1361·1365·1383·1697·1700·6819줄)·futureCount 0(1337·1371) | 시험용 가상 자료(tests/fixtures/future-view) — 실제 자료와 무관 |
| 가상 모형 동 수 | tests/p60-massing-check.test.ts 29(동 4·탑 3), tests/gangnam-p52.test.ts 124 | 시험용 가상 기록 |
| 판정 기준값 | tests/helpers/fitBaseline.ts · *-baseline · *-unchanged · p40-counts-unchanged · p53/p55/p56-fit-* (7곳) | "판정이 안 바뀌었다"를 보는 값 — 자료를 일부러 바꾸면 고쳐야 맞다 |
| 시험용 원자료·파서 | gangnam-parse·gangnam-build·gangnam-match·estimate-build·fetch-products·finlife-map (15곳) | 고정 픽스처의 결과 |
| 코드 목록 길이 | p20(규칙 22·숫자 14) · p53/p54(규칙 ID 15·선호 12) · p50(배지 10·누름 층 10) · p51s(40자) · p11/p15(화면 17) · p14(즐겨찾기 상한 30) · p43(30) · p45(원고 10) · p41(미리보기 10줄) | 코드 상수·규칙 목록 — 바뀌면 일부러 고치게 둔 것 |
| 강남구 동 14개 | p13·p14·p39·p59·s12(toHaveLength(14)) | 행정 구역(자료가 바뀌어도 그대로) |
| 무관 | 899(신용점수 "800~899" 3곳), 69·628 다른 뜻 2곳 | 단지 수가 아님 |

## 3. 자료 따라 바뀜 — 남긴 곳(자료가 새로 들어오면 함께 고칠 목록)

| 세는 값 | 곳 | 언제 깨지나 |
|---|---|---|
| 단지 수 931(아파트 713 + 오피스텔 218)·위치 없음 69·대표점 862 | p50-points 22·23 · p50-area-source 60·72 · p55-lens-counts 25~34 · p55-lens-judge 37·40 · p55-mcp-lenses 33~40 · p56-text-budget 79·81 · p58-land-price-data 93 · p62-transit 69 · p30-land-permit 103·105 | K-apt·실거래·GIS 자료를 다시 받을 때(fetch:gangnam) |
| 건물 윤곽 699 | p50-footprints-file 22 | build:footprints(동별 건물 파일이 바뀔 때) |
| 은마 철거 48·탑 29·49층 16·숨길 건물 48 | p42d-demolish-candidates 99 · p43-eunma-demolish-48 57 · p60-eunma-massing 27·30·54 · p60-mcp-plan-massing 25 | 은마 모형·철거 목록을 고칠 때(H-61 결과에 따라) |
| 도곡 동 10·탑 7 | p61-2-dogok 90·102 | 도곡 모형을 고칠 때(§7-2 선택지 ②면 지워짐) |
| 고시 문서 10·11 | p36-gosi-feed 26·65 | 고시를 새로 등록할 때 |
| 평형 줄 13·공시지가 연도 37·일찍 끝나는 23 | p44-area-card 127 · p58-land-price-ui 60 · p59-audit 65 | build:areas·공시지가 다시 받기 |
| 필지 조회 표본 19 | p14 255 | map:export를 다시 할 때 |

남긴 까닭: 대부분 "그 자료를 만든 결과가 이 숫자였다"를 일부러 고정한 회귀 검사라, 숫자가 바뀌면 사람이 보고 고치는 편이 맞다(자료가 바뀌었는지 알아차리게). 다만 **단지 수 931 묶음(약 30곳)**은 같은 값을 여러 곳이 따로 박아 두어,
다음 자료 갱신 때 한 번에 깨진다 — P63에서 `tests/helpers/dataCounts.ts`에 `complexCounts()`(아파트·오피스텔·위치 없음)를 두고 옮기는 것을 권한다(파일 5개 한도로 이번에는 하지 않음).

## 4. 숫자

찾은 곳 112 · 고친 곳 5파일(+ P61-2에 고친 화면 검사 8곳) · 고정 의도 약 60 · 무관 5 · 남긴 곳 약 45.
