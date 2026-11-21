# P38 지도 대시보드 전환

기준: [V4_PLAN-excerpt.md](V4_PLAN-excerpt.md)(계획서 v4 발췌), 결정 D47~D50(DECISIONS.md), 화면 조사표 [P38-screen-survey.md](P38-screen-survey.md).
계산·판정·규칙 숫자는 바꾸지 않았다. 기존 화면 코드는 지우지 않았다(숨김·감쌈).

## 1. 레이아웃

| 영역 | 내용 | 코드 |
|---|---|---|
| 상단 바 | 로고 · 강남구 · 검색(Ctrl K) · 규제 칩(짧은 이름) · 내 조건 n · 자료 기준일 · 설정(톱니) | components/DashTopBar.tsx, DashTopBarExtras.tsx(지연) |
| 지도 위 | 동 칩 한 줄(조건 칩 바·규제 칩 줄은 상단 바로) · 첫 방문 카드(조건이 비었을 때, 보이는 지도 왼쪽 위) | features/map/MapScreen.tsx(`useDashMode`) |
| 왼쪽 | 탭: 사업·고시 / 레이어(기본 사업·고시). 동별(P39)·관심(P43)은 그때 | panel/LeftPanel.tsx, DashProjectsTab.tsx, LayersTab.tsx |
| 오른쪽 | 인스펙터: 빈 상태 2줄, 단지 = 머리 + 숫자 3개 + 접힌 섹션, 사업 = P37 카드 | inspector/Inspector.tsx, pages/analyze/S13MapPage.tsx `DashAppCard` |
| 오른쪽 위 | 지도 버튼 묶음(지금/계획 · 2D/3D · 배경 지도, 세로 작은 패널, 인스펙터 왼쪽 끝 기준) | map/MapControls.tsx |
| 아래 | "다음 · 즐겨찾기 정리"(S14 그대로) · 고지 한 줄 | S13MapPage |
| 설정 | 왼쪽 메뉴 220px + 오른쪽 내용(DashPanel 카드), 맨 위 [← 지도로 돌아가기] | pages/settings/SettingsPage.tsx |

지도 대시보드 모드는 `DashModeContext`(src/lib/dashMode.ts) 하나로 켠다 — 같은 지도 코드가 기존 흐름(S13, 테스트, `VITE_LEGACY_HOME=1`)에서는 P37 모양 그대로 그린다.

## 2. 부품(src/components/dash/)

| 부품 | 상태 | 쓰는 곳 |
|---|---|---|
| DashPanel | 새로 | 첫 방문 카드·지도 버튼 묶음·설정 카드 |
| StatTile | P37(제목에 data-role만 더함) | 단지 카드 숫자 3개·설정 결과 숫자·P37 사업 카드 |
| ListRow | 새로 | 사업·고시 탭 |
| Accordion | P37(제목·요약에 data-role만 더함) | 단지 카드 섹션·주변 미래 사업·실거래 |
| SourceBadge | 새로(부품·테스트만) | 'AI가 채움'·'답에서 정함'은 P40·P41 |
| ActionCard | 새로(부품·테스트만) | P43 |

모양 상수는 src/config/dash.ts(모서리 12, 간격 8/12/16, 그림자 1단계, 글자 단계 이름), 색은 Tailwind 토큰·colors.ts만(tests/p38-dash-components가 hex·px 직접 사용을 막음).

## 3. 라우팅

| 주소 | 처리 |
|---|---|
| `/` | 지도 대시보드(DashboardShell + DashboardPage — S13 화면을 대시보드 모드로) |
| `/settings` → `/settings/funding` | 설정 4메뉴(`/settings/<funding\|opportunity\|display\|data>`), 모르는 메뉴는 funding |
| S01·S12·S13 주소 | `/`로(replace, 쿼리·해시 유지, 안내 한 번 — uiPrefs `movedNoticeSeen`) |
| S02~S09 주소 | `/settings/funding?step=Sxx`(해시 유지) |
| S10·S11 주소 | `/settings/opportunity?step=Sxx` |
| S14~S17 | 그대로(AppShell) |
| `VITE_LEGACY_HOME=1` | P37 라우트(buildRoutes 두 번째 인자). 테스트의 화면 내용 검사는 `legacyRoutes` |

[← 지도로 돌아가기]는 설정으로 오기 직전 대시보드 주소(지도 상태 쿼리)를 기억해 그 주소로 간다(src/lib/dashReturn.ts, 화면 메모리 + sessionStorage).

## 4. 글자 예산(D49, src/config/textBudget.ts)

| 영역 | 한도 | 1280 시나리오 1 후(전) |
|---|---:|---|
| 항목 제목(data-role=title) | 12자 | 최대 12(첫 방문 카드 제목) |
| 한 줄 요약(data-role=summary) | 28자 | 최대 21 |
| 패널마다 기본 노출 항목(data-budget-item) | 7개 | 4 |
| 인스펙터 빈 상태 | 40자 | 23(— 고르기 전에는 인스펙터 없음) |
| 인스펙터 선택 상태 | 160자 | 단지 141(4,646) · 가상 사업 카드 145 |
| 상단 규제 칩 합계 | 20자 | 12(지도 위 줄 52) |
| 왼쪽 사이드바 기본 상태 | 250자 | 사업·고시 36 · 레이어 131(774) |

합계는 데이터 이름(단지·사업·동, data-role=name — 한 줄 말줄임)을 뺀 글자로 잰다. 측정·검사는 `review:screens` P38 절(docs/review/TEXT_BUDGET_P38.md), 넘으면 실패.

## 5. 옮긴 화면 대응표

| 설정 메뉴 | 가져온 것 | 더한 것 |
|---|---|---|
| 조달 가능한 금액 조회 | S02~S09 화면 그대로(단계 칩, 흐름 경로에 있는 화면만) | 결과 숫자 칸(보유 자산(합계)·최대 매입가 + 확인 전 배지) · [조건에 반영] |
| 기회비용 비교 | S10·S11 그대로 | — |
| 화면 설정 | 상단 바 글자 크기(FontScaleControl)·쉬운 설명 항상 보기(TermInlineToggle), 범례의 색 기준 | 첫 방문 카드 다시 보기 |
| 자료 상태 | 사이드바 데이터 기준일(DataDates) · 옛 지도 '상태' 탭(StatusTab, /dev/map-status에만 있던 것) | — |

[조건에 반영] 대응표: 보유 자산(합계)(자금 모델 equityMan) → `funding.totalAssetsMan`, 최대 매입가(고른 대출 포함, S09) → `price.limit`. 출처 '자료로 계산'(derived),
근거 "조달 가능한 금액 조회 결과", 잠긴 칸은 바꾸지 않고 "잠겨 있어 바꾸지 않았어요", 바뀌면 formatChangeNotice. 옮기기 전후 숫자는 시나리오 4개에서 숨은 숫자 표식(NumMark)으로 같다(tests/p38-settings).

## 6. 하지 않은 것·남은 것

- 단지 카드의 '규제' 섹션: P37 단지 카드에 규제 섹션이 따로 없어(규제 판정은 "왜 이 색이에요?" 항목 안) 새로 만들지 않았다.
- 지금 지도 사업 카드(ProjectView, 한양7차 등)는 원본 카드(머리·탭) 그대로 — P37 미래 사업 카드 모양으로 맞추는 일은 남았다.
- 설정 화면 안 기존 화면의 긴 설명 문단을 "어떻게 계산했나요?" 접힌 섹션으로 옮기는 일은 하지 않았다(화면 코드 그대로 감쌈).
- 조건 칩의 출처 표시를 SourceBadge로 바꾸는 일은 하지 않았다(P31 칩 테스트 문구가 그대로라 P40 내 조건 패널 새 디자인에서).
- 하단 타임라인은 이 앱에 없다(P13에서 뺌). 계획 보기 고지는 지도 아래 가운데 그대로.
