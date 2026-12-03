# `/pro` 기능 ↔ 새 디자인(v2) 비교표 (DS5-0, 2026-12-03)

**이 표가 DS5-1 이후 지시문의 기준이다.** 읽기만 한 조사(코드 변경 없음).

- 조사 기준: `37c25a3c`(DS5-0 ② — 역 반경 원을 뺀 뒤, D445).
- "새 화면 상태"는 `src/app/v2/**`·`src/copy/plain*.ts`를 실제로 grep 해 판정했다.
  - **있음** = v2에 같은 뜻의 화면이 있다 · **일부** = 줄어든 형태로 있다 · **없음** = v2 어디에도 없다.
  - 자리 약어: `리스트`(/list 지도+목록) · `상세`(/list?c=&d=1, ListDetail.tsx) · `담기`(CartSheetV2.tsx) · `찜`(/watch) · `요청`(/check/new) · `나`(/me·/me/requests) · `보고서`(/report/:id) · `조건`(/start·/import·/profile)
- 지금 v2 지도(src/app/v2/list/ListMap.tsx) 레이어 = **단지 핀·묶음(`clu|n` 그림) + 고른 단지 파란 원(sel-ring) + 규제(빨간 테두리)** 뿐.
- v2 상세(ListDetail.tsx) 구역 = 머리(이름·한 줄 요약) · 내 조건과 비교 · 가격(리스트 카드와 같은 글) · 더 알아보기(구청 허가·가까운 역·지은 해/세대/동 수·확인을 요청하면) · 기준일·출처 · 고정 띠(확인 요청·확인 담기·찜).
- **같은 기능을 이미 새 흐름 코드로 옮겨 둔 곳**: A07 옛 상세 `src/app/complex/`(sections/PriceSection·AffordSection·RulesSection·InfoSections·BrokersSection·LocationSection, MiniMap, roadview) — `/complex/:id`가 v2로 넘어가며(ComplexGate.tsx, D435) 화면에서는 안 보이지만 코드는 남아 있다. "옮기는 크기"는 이 부품을 다시 쓸 수 있으면 작게 잡았다.
- 가치(상·중·하)는 "처음 집 사는 사람"이 강남구에서 단지를 고르고 확인 요청까지 가는 데 얼마나 도움이 되나로 봤다.
- 규칙 위험 약어: `돈` = 개인 돈 값이 주소·로그·MCP로 나갈 위험 · `H-67` = 공시가격 공개 표시 규칙 · `금지어` = 추천·점수·순위·도보·걸어서 · `확인 전` = 확인 전 규칙 숫자를 보여 줌 · `–` = 없음.

## 1. 지도 위에 그려지는 것

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 1 | 단지 핀(가격 글·신호등 색) | features/map/map/fitPins.ts, lib/fitStore.ts | **DS5-1에서 옮김**(최근 실거래가 핀 "12.3억"·맞는 단지 묶지 않음) — 전: 있음 — 리스트(ListMap `pins`, 가격 글·맞음 수) | 상 · 지도에서 어디가 맞는지 바로 봄 | – | – | 됨 | 지도 위 |
| 2 | 5색 신호등(초록·파랑·노랑·빨강·회색) 판정 색 | engine/fit.ts, lib/fitView.ts, config/colors.ts | 일부 — v2는 "모두 맞아요/n개 맞아요/확인 불가" 배지, 파랑(대출 더하면) 없음 | 상 · 가격이 맞는지 한눈에 | 중간 | `확인 전`(파랑 = 대출 규칙 확인 전) | 됨 | 지도 위(핀 색) |
| 3 | 멀리 보기 유리 묶음(초록·파랑·노랑 칸) | map/fitPills.ts, map/pillImage.ts | 일부 — v2 묶음은 숫자 하나 그림(`clu|n`) | 중 · 줌아웃 때 많고 적음 | 작음 | – | 됨 | 지도 위 |
| 4 | 줌 15 미만 빨강·회색 숨김 + 고른 단지 예외 | fitPins.ts `splitFarPins` | 없음 — v2는 안 맞는 단지를 목록에서 따로 보임 | 하 · v2 목록 방식이 이미 같은 일 | 작음 | – | 됨 | 빼기 |
| 5 | 2D 단지 영역(무늬 채우기·굵은 선·기호 배지) | features/map/areas/*, config/fitPatterns.ts | **DS5-1에서 옮김**(맞는 단지 경계 — 같은 영역 파일·원천 고르기, 옅은 채움·빗금·선) | 중 · 단지가 어디까지인지 보임 | 중간 | – | 됨(필지·건물 윤곽) | 지도 위(줌 15↑) |
| 6 | 동 배지(동별 맞는 단지 수) | map/dongBadges.ts, map/DongBadge.tsx | 없음 | 중 · 강남구 전체에서 어느 동이 많은지 | 작음 | – | 됨 | 지도 위(줌 14↓) |
| 7 | 고른 동 강조 덮개·동 경계선 | map/focus.ts | 없음 | 하 · v2는 동 범위 개념이 없음 | 중간 | – | 됨 | 빼기 |
| 8 | 지도 따라가기(동 자동 전환) | state/dongFollow.ts | 없음 | 하 · 동 범위가 없으면 필요 없음 | 작음 | – | 됨 | 빼기 |
| 9 | 3D 건물(fill-extrusion, 2D↔3D 버튼) | features/map/three/*, map/MapControls.tsx | 없음 | 중 · 높이·밀도 감 | 큼 | – | 됨(동별 건물 파일) | 별도 화면 또는 상세 "3D로 보기" |
| 10 | 미래 건물(계획 보기, 육면체·라벨) | future/FutureLayer.tsx, future/model.ts | 없음 | 중 · 재건축 뒤 모습 | 큼 | 단정 문구 | 됨(3곳) | 상세 구역 → 지도 |
| 11 | 계획 모형(동별 3D, 은마·도곡) | future/massing.ts, MassingLayer | 없음 | 하 · 2곳뿐, 어림 모형 | 큼 | 어림 층수 | 됨(2곳) | 자세히 ⌄ |
| 12 | 철거 예정 건물 흐리게 | three/layers.ts `bld-demolish` | 없음 | 하 | 중간 | – | 됨 | 빼기(3D와 함께) |
| 13 | 규제 칩 줄(토지거래허가·조정·투기과열) | panel/RegulationChips.tsx | 일부 — 규제 레이어 빨간 테두리 + 범례 한 줄(`legendReg`) | 상 · 살 때 허가가 필요한지 | 작음 | `확인 전` | 됨 | 지도 위 |
| 14 | 토지거래허가 단지 옅게 강조 | map/layers.ts `permitHighlightLayers` | 있음 — 핀 빨간 테두리(ListMap `reg`) | 상 · 같은 이유 | – | – | 됨 | 지도 위 |
| 15 | 건물 나이 색 기준(갈색 3단계) | lib/ageView.ts, lib/ageStore.ts | 없음 | 중 · 오래된 단지 구별 | 중간 | `확인 전`(연한) | 됨 | 지도 위(색 기준 스위치) |
| 16 | 준공 연차 배지("30년+") | fitPins 나이 배지 | 일부 — 카드·상세 "지은 지 n년" | 중 · 상세로 충분 | – | `확인 전` | 됨 | 상세 구역 |
| 17 | 관심 단지 ★ 지도 표시 | map/interestPins.ts | 없음 — 찜(하트)은 상세·찜 화면만 | 중 · 내가 찜한 곳 위치 | 작음 | – | 됨 | 지도 위 |
| 18 | 중개사무소 회색 점 | appLayer.brokerDots, InterestFlow | 없음 | 하 · 확인 요청이 대신 연락 | 작음 | – | 됨 | 빼기 |
| 19 | 생활 인프라: 학교(초·중·고) | infra/layers.ts, panel/InfraRows.tsx | **DS5-1에서 옮김**(지도 학교 점 — 같은 schools.geojson) | 상 · 아이 있는 가족 핵심 | 중간 | `금지어`(걸어서) 주의 | 됨 | 지도 위(레이어) |
| 20 | 생활 인프라: 지하철역 점 | infra/layers.ts | **DS5-1에서 옮김**(점만 — 원 없음, D458) | 중 · 역 위치 감 | 작음 | – | 됨 | 지도 위(레이어) |
| 21 | 버스정류장 | infra/layers.ts | **DS5-3에서 옮김**(교통 박스 가장 가까운 정류장·300m 안 수, 지도 레이어 점 기본 꺼짐·줌 15 이상 — D482~D488, 서울 정류소 자료) — 전: 없음 | 하 | 작음 | – | 됨 | 자세히 ⌄ / 빼기 |
| 22 | 편의시설(슈퍼·편의점·병원·약국·카페·학원) | infra/useInfra.ts, config/infraColors.ts | **DS5-3 일부**(상세 "생활" 박스 — 대형마트·병원 1km 안 수·종합병원·공원, 지도 점 대형마트·병원·공원, 인허가·표준데이터, D482~D488. 편의점·약국·카페는 옮기지 않음) — 전: 없음 | 하 · 강남구는 대개 있음 | 중간 | – | 됨 | 빼기 후보 |
| 23 | 버스 노선 선(직선 이음) | infra/routeLine.ts, infra/RouteChip.tsx | 없음 | 하 · 실제 도로와 다름 | 중간 | – | 됨(스냅샷) | 빼기 |
| 24 | 반경 보기 패널 | infra/RadiusPanel.tsx, infra/radius.ts | 없음(꺼진 기능) | 하 | – | `금지어` 위험 | 됨 | 빼기 |
| 25 | 초등학교 통학구역 외곽선 | school-zones.geojson, LayersTab | 없음 | 중 · 배정 학교 참고 | 중간 | 단정 금지("교육지원청 확인") | 됨 | 상세 구역(고른 단지만) |
| 26 | 공식 참고 WMS — 용도지역 | map/wmsLayers.ts, map/wmsProbe.ts | 없음 | 하 · 초보에게 어려움 | 중간 | – | 됨(브이월드 키 의존) | 빼기 후보 |
| 27 | WMS — 지구단위계획구역 | 같음 | 없음 | 하 | 중간 | – | 됨 | 빼기 후보 |
| 28 | WMS — 지적도 | 같음 | 없음 | 하 | 중간 | – | 됨 | 빼기 후보 |
| 29 | 서울시 참고 레이어 2종(서울플랜+·의제처리) | map/reference.ts | 없음(H-06으로 늘 꺼짐) | 하 | – | 이용 조건(H-06) | 공개 불가 | 빼기 |
| 30 | 세 구역(도시계획사업·의제·지구단위) 선·빗금 | config/mapStyles.ts `ZONE_STYLE` | 없음 | 하 | 중간 | – | 일부만 | 빼기 |
| 31 | 고시 연결 선(포함·포함될 수 있음·참고) | mapStyles.ts `GOSI_LINK_STYLE` | 없음 | 하 | 중간 | – | 됨 | 빼기 |
| 32 | 사업 구역(재건축·모아타운) 도형 | ProjectsTab·layers.ts | 없음 | 중 · 주변 개발 있음을 앎 | 중간 | 단정 문구 | 됨(4곳) | 지도 위(레이어 '개발 계획') |
| 33 | 필지 누르기 조회(실시간 + 저장 자료 대체) | parcel/useParcelLookup.ts, compose.ts, storedParcel.ts, api/_routes parcel-at | 없음 | 하 · 집 고르는 사람에게 지번·지목은 멀다 | 큼 | – (PNU·좌표만 보냄) | 됨(브이월드) | 빼기 후보 |
| 34 | 배경 지도 2종 전환(일반·위성) | map/basemaps.ts, MapControls | 없음(일반만) | 하 | 작음 | – | 됨 | 지도 위(작은 버튼) |
| 35 | 북쪽 위로·회전 | MapControls | 없음 | 하 | – | – | – | 빼기 |
| 36 | 마우스 올림 말풍선(Callout) | map/Callout.tsx | 일부 — 누르면 고른 카드 | 하 | – | – | 됨 | – |

## 2. 범례·레이어 탭

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 37 | 레이어 탭(켜고 끄기, 투명도) | panel/LayersTab.tsx, LayerSwatch.tsx | **DS5-1에서 옮김**(5개 — 지도 버튼·상세 "지도에 같이 보기" 같은 상태, 기본값 표 D458, 투명도는 없음) — 전: 일부 — "지도에 보기" 2개(단지·규제, ListV2 `LayerList`) | 상 · 학교·개발 계획을 보고 싶음 | 중간 | – | 됨 | 지도 위(레이어 시트) |
| 38 | 단지 고르면 관련 레이어 자동 켜기 | state/useAutoLayers.ts, config/autoLayers.ts | 없음 | 하 · 처음엔 헷갈림 | 중간 | – | 됨 | 빼기 |
| 39 | 신호등 범례 + 색 필터(5줄, 접기) | panel/FitLegend.tsx, fitLegendModel.ts | 일부 — 규제 범례 한 줄(v2l-legend), 색 필터 없음 | 중 · 색 뜻 설명 | 작음 | – | 됨 | 지도 위(범례 칩) |
| 40 | "판정 기준" 창 | FitLegend 안 | 없음 | 중 · 왜 맞다/안 맞다인지 | 작음 | – | 됨 | 자세히 ⌄ |
| 41 | 멀리서도 안 맞는/판단 못 한 단지 보기 스위치 | FitLegend `FAR_SWITCH_*` | 없음(v2 "안 맞는 단지 보기"가 목록에서 대신) | 하 | – | – | 됨 | 빼기 |
| 42 | 대출 더해 보기(LoanWhatIf) | components/conditions/LoanWhatIf.tsx, engine/loanFit.ts | 없음 — v2 조건은 "대출도 쓸 생각" 질문만 | 상 · 대출로 살 수 있는 곳이 넓어짐 | 중간 | `돈`(주소·MCP 금지), `확인 전`(LTV·DSR) | 됨 | 목록 패널(내 돈 카드) |
| 43 | 지도 위 표시 범례(세 구역·연결 선·노선) | panel/MapMarksLegend.tsx | 없음 | 하 | 작음 | – | 됨 | 빼기 |
| 44 | 용도지역 색인 | panel/ZoningLegend.tsx, config/zoningExplain.ts | 없음 | 하 | 작음 | – | 됨 | 빼기(26과 함께) |
| 45 | 버스 노선 범례 줄 | panel/BusRouteLegendRow.tsx | 없음 | 하 | – | – | 됨 | 빼기 |
| 46 | 줌 안내 "[여기까지 확대]" | panel/ZoomHint.tsx | 없음 | 하 | 작음 | – | – | 지도 위(레이어가 생기면) |
| 47 | 3D 건물 범례 줄 | three/Buildings3D.tsx | 없음 | 하 | – | – | 됨 | 9와 함께 |
| 48 | 색 기준 전환 [조건 비교 \| 건물 나이] | FitLegend, uiPrefs mapColorMode | 없음 | 중 | 작음 | `확인 전` | 됨 | 지도 위(15와 함께) |

## 3. 왼쪽 패널 탭

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 49 | '동별' 탭(구 전체 StatTile·14개 동 줄) | panel/DongTab.tsx, domain/dongCounts.ts | **DS5-1에서 옮김**(목록 "단지별 · 동별" 단추, 동 머리 맞는/전체·접기·지도 이동) | 중 · 동 이름으로 좁히고 싶은 사람 | 중간 | – | 됨 | 목록 패널(동 칩 거르기) |
| 50 | 동 상세(색별 묶음·위치 없는 단지) | DongTab 동 범위 | 없음 | 하 | 중간 | – | 됨 | 빼기 |
| 51 | 조건 맞춤순(맞음 a/b · n%) | panel/CoverageView.tsx, engine/fitCoverage.ts | 있음 — 리스트 "맞는 순" 정렬, "여기까지 모두 맞아요" 구분선 | 상 · 맞는 곳부터 | – | `금지어`(순위 말 없이 — 지킴) | 됨 | 목록 패널 |
| 52 | 가격 묶음(가격이 맞아요·확인 필요·안 맞아요) | engine/fitCoverage `groupByPrice` | 일부 — 맞음/일부 맞음 + 안 맞는 단지 보기 | 중 | 작음 | – | 됨 | 목록 패널 |
| 53 | 까닭 묶음(평형대 거래 없음·추정 없음·자료 없음) | fitCoverage `bottomReasonOfFit` | 일부 — 안 맞는 단지 이유 칩(`plainList.reasons`) | 중 · 왜 빠졌는지 | 작음 | – | 됨 | 목록 패널 |
| 54 | 조건 넓혀 보기(0곳일 때) | engine/conditions/relax.ts | 있음 — 리스트 "조건을 조금 넓혀 볼까요?"(v2l-relax) + 되돌리기 | 상 | – | `돈`(돈 조건은 안 풂 — 지킴) | 됨 | 목록 패널 |
| 55 | '관심' 탭(관심 단지 목록·정렬·되돌리기) | features/interest/InterestTab.tsx | 있음 — 찜(/watch, WatchV2.tsx) | 상 · 모아 보기 | – | – | 됨 | 별도 화면(찜) |
| 56 | 관심 단지만 보기 | appLayer.interestOnly | 없음 | 하 | 작음 | – | 됨 | 지도 위(찜 필터) |
| 57 | '사업·고시' 탭(사업 목록·고시 피드) | panel/DashProjectsTab.tsx, FeedTab.tsx, NoticesTab.tsx | 없음 | 중 · 주변 개발 소식 | 중간 | 단정 문구 | 됨(사업 4·고시 13) | 상세 구역 / 지도 레이어 |
| 58 | 패널 너비 끌기·접기 | components/ResizablePanel.tsx | 일부 — 목록 접기(v2l-collapse) | 하 | – | – | – | – |
| 59 | 하단 시트(좁은 창) | features/map/ui BottomSheet | 있음 — 모바일 목록 시트·상세 시트 | 상 | – | – | – | – |

## 4. 상단 바

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 60 | 규제 짧은 이름 칩 + 팝오버 | DashTopBarExtras, config/regulationLinks.ts | 일부 — 규제 범례·상세 "살 때 구청 허가 필요" | 중 | 작음 | `확인 전` | 됨 | 상세 구역 |
| 61 | '내 조건 n/m' → 조건 패널 | DashTopBarExtras, ConditionPanel.tsx | 있음 — 리스트 위 "내 조건 n개 · 맞는 단지 m곳" + 조건 바꾸기 → /profile | 상 | – | – | 됨 | – |
| 62 | 공유(조건 링크 v2 복사) | lib/shareLink.ts, domain/conditionLink.ts | 없음 | 중 · 가족과 조건 나누기 | 작음 | `돈`(돈 칸 빼기 — 함수가 이미 뺌) | 됨 | 별도 버튼(조건 화면) |
| 63 | 설정(톱니) | DashTopBar.tsx, pages/settings/SettingsPage.tsx | 없음 | 중(설정 안 기능에 따라) | – | – | – | 아래 8절 |
| 64 | 글자 크기(보통·크게·아주 크게) | components/FontScaleControl.tsx, store/uiPrefs.ts | 없음 | 중 · 나이 든 사용자 | 작음 | – | – | /me 설정 |
| 65 | 쉬운 설명 항상 보기 + 용어 `<Term>` ? 버튼 | components/Term.tsx, TermInlineToggle.tsx | 일부 — v2는 열린 더보기(MoreRow) 안 개조식 | 중 | 중간 | – | 됨(사전 58개) | 자세히 ⌄ |
| 66 | Ctrl K 지역·단지 검색 | components/ComplexSearchDialog.tsx, SearchHotkey.tsx, features/map/search/search.ts | **DS5-1에서 옮김**(목록 맨 위 단지 이름 찾기 — 이름·별칭, 초성 없음 D451, Ctrl K 없음) | 상 · 이름 아는 단지 바로 찾기 | 중간 | – | 됨 | 지도 위(검색 칸) |
| 67 | 자료 기준일 버튼 | DashTopBar.tsx(DataDates) | 일부 — 상세 바닥 "자료 기준일" | 하 | – | – | 됨 | 상세 구역 |
| 68 | 옛 주소 안내 한 줄·canonical | components/LegacyHostNotice.tsx, lib/hostMeta.ts | 없음(v2 셸 밖) | 하 | – | – | – | 빼기(배포 정리 뒤) |
| 69 | `/pro` 띠 "기존 투자 지도예요" | components/ProBanner.tsx | 해당 없음 | – | – | – | – | 빼기(`/pro` 지울 때) |

## 5. 조건 입력·AI

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 70 | 내 조건 패널(항목 34개·출처 배지·잠금) | components/conditions/ConditionPanel.tsx | 있음 — /profile(ProfileV2.tsx) | 상 | – | – | 됨 | – |
| 71 | 빈 칸 팝업(목적 → 예산 → 활용 방식) | components/conditions/QuestionPopup.tsx | 있음 — /start 질문(QuestionsV2.tsx) | 상 | – | – | 됨 | – |
| 72 | 목적 고르기 카드·목적 칩 | PurposeCards.tsx, PurposeChip.tsx | 일부 — 리스트 "누구 기준?" 렌즈 | 중 | 작음 | 목적 문구 금지어(절세 등) | 됨 | 목록 패널 |
| 73 | 살펴볼 유형 칩(허가구역 밖·정비사업·오피스텔) + 경매 안내 | TypeLensSection.tsx | 일부 — 유형 탭(아파트·오피스텔) | 하 | 작음 | 경매는 링크만 | 됨 | 자세히 ⌄ |
| 74 | AI 붙여넣기 시트 | AiFillSheet.tsx, lib/pasteFlow.ts | 있음 — /import 붙여 넣기 | 상 | – | `돈`(AI는 돈 안 받음 — 지킴) | 됨 | – |
| 75 | 6자리 연결 코드 | ConnectCodeTab.tsx, lib/connectClient.ts | 일부 — /import "바로 연결"은 MCP 주소 복사만 | 중 | 중간 | 서버(Upstash) 필요 | 서버 꺼짐 | 조건(/import) |
| 76 | 조건 링크 미리보기(빈 칸만·바꾸기·그만두기) | LinkPreview.tsx, lib/linkApply.ts | 일부 — /import "이렇게 이해했어요"(링크도 읽음) | 중 | 작음 | – | 됨 | 조건(/import) |
| 77 | 조건 바뀐 기록·되돌리기 | ConditionChipBar `ConditionChipTools` | 일부 — 되돌리기 토스트만 | 하 | – | – | – | – |
| 78 | 역 옛 id 옮김 안내 띠 | StationMigratedNotice.tsx | 해당 없음 | – | – | – | – | 빼기 |
| 79 | 예산 없음 띠(대시보드 위) | DashboardPage budget-banner | 있음 — 리스트 no_budget 안내 | 상 | – | – | – | – |
| 80 | 설정 '내 AI 연결'(MCP 주소·복사) | SettingsPage menu `ai` | 있음 — /import 바로 연결 탭 | 중 | – | – | 됨 | – |

## 6. 단지 카드(인스펙터) 구역

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 81 | 카드 머리(이름·법정동·세대·준공) | inspector/ApartmentView.tsx | 있음 — 상세 머리 + 더 알아보기 | 상 | – | – | 됨 | – |
| 82 | 맨 위 목적 요약 한 줄(판정 색 막대) | inspector/PurposeViewSection.tsx `CardTopSummary` | 일부 — 상세 한 줄 요약 "내 조건 n개 중 m개가 맞아요" | 중 | 작음 | `확인 전` 점 | 됨 | 상세 구역 |
| 83 | 나에게 중요한 것(목적별 규칙 순서·내 조건에서는) | PurposeViewSection, domain/purposeView.ts, persona-rules.json | 일부 — 리스트 고른 카드 👍/⚠️ 한 줄씩(lensLines) | 중 · 규제·세금 줄 순서 | 중간(A07 RulesSection 재사용) | 세무 면책 필요 | 됨 | 자세히 ⌄ |
| 84 | 더 알려 주기(목적별 질문 2개, 이 기기만) | inspector/PurposeFollowUp.tsx | 없음 | 하 | 중간 | – | 됨 | 빼기 후보 |
| 85 | 좋은 점·아쉬운 점 | inspector/ProsConsSection.tsx, domain/prosConsRules.ts | 일부 — 상세 "내 조건과 비교"(✓✗?) + 왜 n개만 맞나요 | 상 | 작음 | – | 됨 | 상세 구역 |
| 86 | 계획대로 되면(구역 안/1km 사업·단계·계획 숫자) | inspector/PlanOutlookSection.tsx, domain/planOutlook.ts | 없음 | 중 · 재건축 영향 | 중간 | 단정 문구(고정 문장 있음) | 됨(사업 3) | 자세히 ⌄ |
| 87 | 왜 이 색이에요?(항목별 판정·평형대 표·근거) | components/fit/FitWhy.tsx | 일부 — 상세 비교 줄, 리스트 "왜 n개만 맞나요?" | 상 | 작음 | `확인 전` 배지 | 됨 | 상세 구역 |
| 88 | 평형 정보(거래된 전용면적·K-apt 세대 구성) | components/area/AreaInfoSection.tsx, AreaInfoBody.tsx | **DS5-2에서 옮김**(단지 정보 박스 "평수별 정보 ⌄" — 전용 ㎡ + 약 n평, 고른 평수 강조, D477. 방·욕실·평수별 세대수는 자료 없음) — 전: 없음 | 상 · 어떤 평수가 있는지 | 작음 | 평 환산 금지(㎡) | 됨 | 상세 구역 |
| 89 | 평면도 버튼 | AreaInfoBody, complex-floorplans.json | 없음 | 중 · 집 구조 | 작음 | 권리(링크만) | 자료 없음(기록 0건) | 자세히 ⌄ |
| 90 | 공시지가 추이(원/㎡ 선 그래프) | components/landPrice/LandPriceSection.tsx | 없음 | 하 · 초보에게 땅값은 멀다 | 작음 | MCP 숫자 금지 | 됨 | 빼기 후보 |
| 91 | 공시가격(평형대 중앙값) | src/app/complex/sections/PriceSection.tsx | 없음 — ListDetail 주석 "새 가격 값 없음 — H-67" | 중 · 세금 감 | 작음 | `H-67`(5호 미만 숨김·MCP 금지) | 됨(701곳) | 자세히 ⌄ |
| 92 | 가까운 역(첫 역·둘째 역·직선거리) | components/transit/TransitSection.tsx | **DS5-1에서 옮김 · DS5-3 둘째 역**(교통 박스 "지하철 ○○역 n m (n호선)" + "두 번째 역" — D485, 걷는 시간은 새 화면에 옮기지 않음 — DS5-2 D465) — 전: 일부 — 상세 "○○역 직선 n m"(분 없음) | 상 | – | `금지어`(/pro는 "걸어서 약 n분") | 됨 | 상세 구역(지금 형태 유지) |
| 93 | 2km 안 역 n곳·노선 | A07 InfoSections, stations-near.json | **DS5-3에서 옮김**(교통 박스 "자세히 ⌄" — 2km 안 역 수 + 최대 6곳 이름·노선·직선거리, D485) — 전: 없음 | 하 | 작음 | – | 됨 | 자세히 ⌄ |
| 94 | 실거래·단지 정보(면적대별 거래 그래프·이력) | inspector/AptChart.tsx, HistoryList.tsx, market/* | **DS5-2에서 옮김**(1년 비교 한 줄 + "가격 흐름 보기 ⌄" SVG 그래프 — 기간 1년·3년·평수 칩·직거래 회색·표 보기, D471~D473) — 전: DS5-1 평수별 최근 거래·최근 3건 | 상 · 실제 팔린 값 | 중간(A07 PriceSection 차트 재사용) | – | 됨 | 상세 구역(가격) |
| 95 | 추정 시세 범위(하한·중심·상한, 등급) | pages/analyze/ComplexPricePanel.tsx, engine/estimate.ts | 일부 — 카드·상세 "매매 a~b"(plainList `priceRange`) | 상 | 작음 | **이름 정확성**: 추정 범위인데 '매매'로 보여 실거래가로 읽힐 수 있음 | 됨 | 상세 구역 |
| 96 | 예산 띠·살 수 있나(내 돈 + 대출) | src/app/complex/sections/AffordSection.tsx, lib/complexAfford.ts | **DS5-2에서 옮김(현금만)**(가격 구역 맨 아래 "살 수 있나" — 현금 구간 아래쪽 vs 최근 실거래, 대출은 셈하지 않고 확인 전 배지, D478·D479) — 전: 비교 줄 "예산 맞아요/아니에요" | 상 | 중간 | `돈`·`확인 전`(대출 규칙) | 됨 | 상세 구역 |
| 97 | 전월세(전세·월세 중앙값·범위) | rent-compare.json, ComplexPricePanel | **DS5-2에서 옮김**("전세·월세 ⌄" — 전세 가운데 값 + 건수, 최근 월세 한 건, 전세가율, D475·D476) — 전: 없음 | 중 · 들어가 살거나 세 놓을 때 | 작음 | – | 됨 | 자세히 ⌄ |
| 98 | 건물 나이 카드(사용승인일·동별 높이) | components/age/AgeCard.tsx | **DS5-1에서 옮김**(단지 정보 박스 "2018년에 지었어요 · 8년 됐어요" D456, 동별 높이는 아직) | 중 | – | `확인 전`(연한) | 됨 | 상세 구역 |
| 99 | 주변 미래 사업(1km) | future/FutureCard.tsx, nearbyFutureProjects | 없음 | 중 | 작음 | 단정 문구 | 됨 | 자세히 ⌄(86과 묶음) |
| 100 | 주변 사업 조감도(출처 카드) | components/media/SourceCard.tsx | 없음 | 하 | 작음 | 권리(링크만) | 됨(은마·도곡) | 자세히 ⌄ |
| 101 | 교육(배정 초교·중학교·학원 수·도서관) | config/education.ts, components/AcademyBreakdown.tsx, A07 InfoSections | **DS5-1에서 옮김**(교육 박스 — 초·중·학원 500m·1km·도서관) | 상 · 아이 가족 | 작음(A07 재사용) | `금지어`(걸어서 — /pro 괄호 말) | 됨 | 상세 구역 |
| 102 | 학원 구성(독서실·직업기술 제외 스위치) | components/AcademyBreakdown.tsx | 없음 | 하 | 작음 | – | 됨 | 빼기 |
| 103 | 관리비 | A07 InfoSections, kapt-fees | 없음 | 중 | 작음 | – | 자료 없음(키 코드 30) | 자리만 |
| 104 | 통근(자주 가는 곳까지) | engine/facts/commute.ts | **DS5-1에서 옮김**(교통 박스 "자주 가는 곳까지 약 n분", 계산값 있을 때만) — 전: 일부 — 상세 "자주 가는 곳까지"/확인 불가 | 상 | – | 오디세이 약관(저장 금지, H-66) | 자료 없음(모두 unknown) | 상세 구역 |
| 105 | 고시 타임라인(단계 세로 줄) | A07 InfoSections, domain/projectStages.ts | 없음 | 하 | 작음 | – | 됨 | 자세히 ⌄ |
| 106 | 위치 미니 지도·로드뷰 링크 | A07 LocationSection·MiniMap.tsx·roadview.ts | 없음(v2는 지도 자체가 옆에 있음) | 중 · 로드뷰로 길 모습 | 작음 | – | 됨 | 상세 구역(로드뷰 링크만) |
| 107 | 내 AI에게 물어보기(복사 글) | domain/askAi.ts | 없음 | 중 · AI로 더 묻기 | 작음 | `돈`(돈 값 넣지 않음 — 함수가 지킴) | 됨 | 상세 구역(버튼) |
| 108 | 즐겨찾기 ★ | components/FavoriteStar.tsx | 있음 — 상세 하트·찜 | 상 | – | – | 됨 | – |
| 109 | 흐름 카드 ① 단지 확인 | features/interest/InterestFlow.tsx | 있음 — 상세 자체 | – | – | – | – | – |
| 110 | 흐름 카드 ② 근처 중개사(단지 안 → 같은 동) | InterestFlow, engine/brokersNear.ts | 일부 — /check/new 사무소 목록(최대 4곳) | 중 | – | 대표자명 없음 | 됨 | 요청 |
| 111 | 흐름 카드 ③ 대화 준비(물어볼 것·대본·체크) | InterestFlow, features/interest/talkModel.ts | 일부 — /check/new 질문·말할 것·대본 | 중 | – | `돈`(스위치 기본 끔) | 됨 | 요청 |
| 112 | 섹션 맨 위로 올리기(한 번에 하나) | components/dash/PromotableSections.tsx | 없음 | 하 | – | – | – | 빼기 |
| 113 | 같은 자리 옛 단지 기록 | joinComplexes `isPreviousOriginRecord` | 없음 | 하 | – | – | 됨 | 빼기 |
| 114 | 위치 없는 단지 카드 안내 | TransitSection noLocation | 있음 — "위치 확인 불가 ?"(plainList.noLocation) | 중 | – | – | 됨 | – |

## 7. 사업·고시·규제·필지 카드

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 115 | 사업 카드(머리·StatTile 3·섹션) | inspector/ProjectView.tsx, projectCardModel.ts | 없음 | 중 | 중간 | 단정 문구 | 됨 | 별도 시트(지도 사업 누르면) |
| 116 | 미래 사업 카드(핵심 숫자·원문 쪽·조감도) | future/FutureCard.tsx, cardModel.ts | 없음 | 중 | 중간 | "고시에 없음" 표기(13절) | 됨 | 자세히 ⌄ |
| 117 | 근거 창 + 원문 쪽 이미지 | lib/pageImage.ts, ui/openDocEvidence | 없음 | 하 | 중간 | – | 됨(22쪽) | 빼기 후보 |
| 118 | 쉽게 말하면(고시 1~4줄) | ui/GosiPlainBox.tsx, gosi-plain.json | 없음 | 중 · 어려운 고시를 쉬운 말로 | 작음 | 검토됨(H-52) | 됨(10건) | 자세히 ⌄ |
| 119 | 규제 인스펙터(regulationText·나에게 무슨 뜻) | inspector/RegulationInfoView.tsx, lib/regulationText.ts | 일부 — 상세 "구청 허가" 더보기 | 상 | 작음 | `확인 전` 배지 | 됨 | 상세 구역 |
| 120 | 필지 패널(지번·용도지역·공시지가·허가 판정) | inspector/ParcelView.tsx, lib/landPermit.ts | **DS5-1에서 일부 옮김**(상세 "이 땅에 걸린 구역" — 같은 /api/parcel-at, 매수자 영향 허용 목록 D455·D459, 공시지가는 비공개 그대로) | 하 | 큼 | – | 됨 | 빼기 후보 |
| 121 | 시설 카드(학교·역·정류장 POI) | inspector/PoiView.tsx | 없음 | 하 | 작음 | – | 됨 | 19·20과 함께 |
| 122 | 건물 카드(3D 높이·근거) | three/popup.ts | 없음 | 하 | 작음 | `확인 전`(층고) | 됨 | 9와 함께 |

## 8. 설정 화면(`/pro/settings/*`)

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 123 | 자금 S02 보유 자산 | pages/analyze/S02FundingPage.tsx | 일부 — 질문 "지금 가진 돈" 구간 | 상 | – | `돈`(구간만 — D276) | – | – |
| 124 | 대출 공통 S03(연소득·기존 대출·신용점수) | S03LoanCommonPage.tsx | 일부 — "대출도 쓸 생각인가요?" + 소득 구간 | 중 | 중간 | `돈` | 됨 | 조건(/profile 자세히) |
| 125 | 신용·주담대 S05~S08(금리·상품 목록·은행 로고) | S05~S08, ProductList.tsx | 없음 | 하 · 상품 비교는 범위 밖 | 큼 | 원칙 5(가입 버튼 금지), `확인 전` | 됨 | 빼기 후보 |
| 126 | 최대 매입가 S09 | S09FundingResultPage.tsx, engine/maxPrice.ts | 일부 — 예산 구간(deriveMaxPriceBand)이 내부에만 | 상 · "내 돈으로 최대 얼마" | 중간 | `돈`·`확인 전`(LTV·DSR) | 됨 | 목록 패널(내 돈 카드 — Figma D5·M3) |
| 127 | 자금 구성 도우미(대출 액수별 표·그래프) | FundingMixSection.tsx, engine/fundingMix.ts | 없음 | 중 · 대출 얼마가 적당한지 | 큼 | 판단 문구 금지, `확인 전` | 됨 | 별도 화면 |
| 128 | 기회비용 S10(예금·지수 비교) | S10OpportunityPage.tsx | 없음 | 하 · 투자자용 | 큼 | 수익 단정 금지 | 됨 | 빼기 후보 |
| 129 | 필요 상승률 S11(지수 기준표·민감도) | S11RequiredReturnPage.tsx, lib/benchmark.ts | 없음 | 하 | 큼 | 같음 | 됨 | 빼기 후보 |
| 130 | 설정 '보기'(display) | SettingsPage menu display | 없음 | 하 | 작음 | – | – | /me |
| 131 | 설정 '자료'(data, 기준일) | SettingsPage menu data | 일부 — 상세 기준일·출처 한 줄 | 하 | – | – | 됨 | – |
| 132 | [조건에 반영](최대 매입가 → 가격 기준) | lib/dashCopy `applyPlan` | 없음 | 중 | 작음 | `돈` | 됨 | 126과 함께 |
| 133 | 어떻게 계산했나요?(근거 버튼·규칙 배지) | components/TraceButton.tsx, RuleMark.tsx, HowCalcSlot.tsx | 없음 | 중 · 숫자 믿음 | 중간 | `확인 전` 배지 필수 | 됨 | 자세히 ⌄ |

## 9. S14~S17(`/pro/analyze/*`)

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 134 | S14 즐겨찾기 정리(카드·왜 이 색) | S14FavoritesPage.tsx | 있음 — 찜(/watch) | 중 | – | – | 됨 | – |
| 135 | S15 중개사무소 찾기(정렬 2종·행정처분 안내 링크) | S15BrokersPage.tsx | 일부 — /check/new 사무소 목록 | 중 | – | 대표자명 금지 | 됨 | 요청 |
| 136 | S16 통화 준비(스위치·대본·확인 링크) | S16CallPrepPage.tsx, lib/callScript.ts | 일부 — /check/new 말할 것·대본(우리가 대신 거는 흐름) | 중 | – | `돈`(기본 끔) | 됨 | 요청 |
| 137 | S17 통화 기록·CSV 내보내기 | S17CallLogPage.tsx, lib/callLog.ts | 없음(대신 /me/requests·/report 확인 결과) | 하 · 직접 전화하지 않는 흐름 | – | – | – | 빼기 |

## 10. 공용 화면·상태·단축키

| # | 기능 | 파일·컴포넌트 | 새 화면 상태 | 가치 | 크기 | 규칙 위험 | 데이터 | 위치 제안 |
|---|---|---|---|---|---|---|---|---|
| 138 | 자료 출처 `/sources` | pages/SourcesPage.tsx, config/dataSources.ts | 일부 — 홈 바닥 링크(옛 화면으로 열림), 상세 출처 한 줄 | 중 | 중간(새 디자인 다시 그리기) | – | 됨 | 별도 화면 |
| 139 | 용어 사전 `/glossary` | pages/GlossaryPage.tsx | 없음(v2 링크 없음) | 중 | 중간 | – | 됨 | 별도 화면 / 더보기에서 링크 |
| 140 | 면책 줄 + 더 알아보기 | components/Disclaimer.tsx, lib/disclaimerCopy.ts | 일부 — 상세 "참고용이에요" | 상 · 법적 안내 | 작음 | 승인 문장 그대로(P63-2) | – | 상세 바닥·리스트 바닥 |
| 141 | 자료 불러오기 실패 띠·다시 시도 | components/DataErrorBanner.tsx | 있음 — 리스트 "다시 받기" | 상 | – | – | – | – |
| 142 | 배경 지도 실패 한 줄 | map/basemapStatus.ts | 일부 — `list-map-failed`(지도 전체 실패만), 타일 연속 실패 줄 없음 | 중 | 작음 | – | – | 지도 위 |
| 143 | 3D 못 씀 안내(WebGL2·느림) | three/viewState.ts | 해당 없음(3D 없음) | – | – | – | – | 9와 함께 |
| 144 | WMS 준비 중/연결 확인 중 | map/wmsProbe.ts, state/wmsStatus.ts | 해당 없음 | – | – | – | – | 빼기 |
| 145 | 저장값 손상 복구 안내 | components/RecoveryNotice.tsx, store/recovery.ts | 일부(같은 store — 안내 그림은 옛 셸) | 중 | 작음 | – | – | 공용 셸 |
| 146 | 라우트 오류 화면 | components/RouteError.tsx | 있음(새 404 셸) | 중 | – | – | – | – |
| 147 | Esc 닫기·선택 해제 | Inspector·useAutoLayers | 있음 — ListV2·CartSheetV2 Escape | 상 | – | – | – | – |
| 148 | 방향키(탭·칩 roving) | panel/tabFade.ts, ConditionChipBar | 일부(v2 Chip·탭은 기본 포커스 이동) | 중 | 작음 | – | – | – |
| 149 | 조건 링크 받기(`#c=` 해시) | domain/conditionLink.ts, LinkPreview | 일부 — /import에 링크 붙여 넣기 | 중 | 작음 | `돈`(받는 칸 aiFill만) | 됨 | 조건 |
| 150 | 목적 링크(`&purpose=`) | lib/purposeStore | 없음 | 하 | 작음 | – | – | 빼기 |

## 11. 빼기 후보(이유만, 결정 아님)

- **4·41 멀리서 빨강·회색 숨김·스위치**: v2는 안 맞는 단지를 목록에서 따로 모아 보여 주므로 같은 일을 두 번 하게 된다.
- **7·8 동 강조·지도 따라가기**: v2에 "동 범위" 개념이 없다. 넣으면 화면 설계가 바뀐다.
- **11·12 계획 모형·철거 흐리게**: 2곳뿐이고 어림 모형이라 초보에게 오해 위험.
- **18 중개사 지도 점 · 137 통화 기록 CSV**: 새 흐름은 사용자가 직접 전화하지 않고 확인 요청으로 대신한다.
- **21~24 버스·편의시설·노선·반경**: 강남구 안에서는 차이가 작고 지도를 어지럽힌다. "도보"류 말이 섞일 위험.
- **26~31·43~45 WMS·참고 레이어·세 구역·연결 선·색인**: 도시계획 전문 정보. 서울시 2종은 이용 조건(H-06)으로 어차피 못 보인다.
- **33·120 필지 조회·필지 패널**: 지번·지목·용도지역은 집 고르기와 멀고, 서버 함수·브이월드 키 의존이 크다.
- **38 자동 레이어 켜기 · 112 섹션 맨 위로**: 처음 쓰는 사람에게 화면이 저절로 바뀌는 느낌.
- **84 더 알려 주기 · 150 목적 링크 · 78 옛 id 안내**: 쓰는 곳이 적고 저장·버전 부담.
- **90 공시지가 추이**: 땅값 ㎡ 숫자는 초보에게 해석이 어렵다(아파트는 단지 전체 땅).
- **117 원문 쪽 이미지**: 고시 원문 그림보다 "쉽게 말하면"(118)이 더 맞다.
- **125·128·129 대출 상품·기회비용·필요 상승률**: 투자 지도 시절 기능. 새 제품 흐름(조건 → 리스트 → 확인 요청)에서 벗어난다.
- **102·113 학원 제외 스위치·옛 단지 기록**: 특수 경우.

## 12. 묶음 제안(DS5-1~DS5-5, 가치 상 → 중)

| 묶음 | 담는 기능(#) | 예상 일수 | 먼저 필요한 것 | 화면 검사 절 이름 |
|---|---|---|---|---|
| DS5-1 상세 가격 채우기 | 94 실거래 그래프·최근 거래, 95 '추정 범위' 이름 바로잡기, 97 전월세, 88 평형 정보(접힘), 96 살 수 있나 띠 | 2.5 | A07 PriceSection·AffordSection·AptChart 재사용, 평형 칩(?area) 규칙 | `ds5-1-price` |
| DS5-2 교육·교통·규제 상세 | 101 교육(배정 초교·중학교·학원 수), 92 가까운 역 유지 + 93 2km 역, 119 규제 설명(확인 전 배지), 140 면책 줄, 106 로드뷰 링크 | 2 | A07 InfoSections·RulesSection·LocationSection, 금지어 점검("걸어서" 문구 빼기) | `ds5-2-life` |
| DS5-3 지도 레이어 늘리기 | 37 레이어 시트에 학교·역·개발 계획 추가(19·20·32), 39 범례 칩, 17 찜 ★ 지도 표시, 66 단지 검색 칸 | 3 | infra/layers.ts 자료 로더 재사용, ListMap 레이어 구조(LIST_LAYERS 배열), 첫 화면 크기 상한 | `ds5-3-layers` |
| DS5-4 내 돈으로 최대(Figma D5·M3) | 126 최대 매입가 카드, 42 대출 더해 보기(파랑 색), 2 5색 중 파랑, 132 가격 기준 반영 | 3 | engine/maxPrice·loanFit, 돈 값 주소·로그 금지 검사(no-raw-money), `확인 전` 배지 | `ds5-4-funds` |
| DS5-5 개발·고시 자세히 | 86 계획대로 되면, 99 주변 미래 사업, 118 쉽게 말하면, 105 고시 타임라인, 100 조감도 출처 카드, 83 나에게 중요한 것(자세히) | 2.5 | domain/planOutlook·purposeView 재사용, persona-rules.json 로더 지연 묶음 | `ds5-5-plan` |

3D·계획 보기(9·10)는 크기 '큼'이라 묶음 밖 — 필요하면 별도 DS로. 합계 13일(12/5~12/30 안).

## 13. 금지어·모르는 값 표기 점검(`/pro` 쪽, 주석 제외 화면 문구)

**금지어가 화면 문구에 나오는 곳(새 디자인 금지어 = 점수·순위·추천·도보·걸어서, src/copy/glossary.ts 기준)**

| 파일:줄 | 문구 | 비고 |
|---|---|---|
| src/config/station.ts:38 | `걸어서 약 ${min}분(직선 기준)` | P62 D236 — TransitSection.tsx에서 출력. **새 디자인 규칙과 부딪힘, 옮길 때 빼야 함** |
| src/config/station.ts:18 | `STATION_NOT_WALK = '걸어서 재는 거리가 아니에요'` | 부정문 고지. ConditionPanel.tsx·engine/preferenceJudge.ts(FitWhy 판정 줄)에서 나옴 |
| src/config/education.ts:93 | `직선거리 n m 이내(걸어서 재는 거리가 아니에요)` | 교육 판정 줄 |
| src/pages/analyze/EducationPrefs.tsx, S12Education.tsx, S13MapPage.tsx | "(걸어서 재는 거리가 아니에요)" | 옛 흐름 화면 |
| src/config/glossaryDetails.ts:233 | "아이가 걸어서 학교에 갈 수 있는지 볼 때 쓰지만…" | 용어 사전 '나에게 왜 중요한가' |
| src/pages/analyze/S12RegionsPage.tsx | "(순위나 점수가 아니에요. …)" | 부정문 |
| src/lib/fitView.ts:110 | "점수나 순위가 아니라 내가 고른 조건과 비교한 결과예요." | 판정 기준 창 부정문 |
| S03LoanCommonPage.tsx, S05CreditPage.tsx, S07CreditProductsPage.tsx, lib/summary.ts | "신용점수" | 금융 고유 용어 |
| '추천'·'도보' | 화면 문구 0곳(금지 목록에만) | – |

→ 옮길 때 원칙: 거리 줄은 v2처럼 "○○역 직선 n m"·"역까지는 직선거리예요"(plainDetail)만 쓰고, "걸어서…" 부정문도 쓰지 않는다. "신용점수"는 대출 상품(125) 화면과 함께 빠지면 문제없다.

**모르는 값을 '확인 불가 ?'가 아닌 말로 보이는 곳(`/pro`)**

| 파일 | 표기 |
|---|---|
| src/lib/fitView.ts | 항목 판정 unknown → "자료 없음", 회색 "판단할 자료가 없어요" |
| src/lib/landPriceCopy.ts | "자료 없음" |
| src/features/map/future/cardModel.ts | "고시에 없음" |
| src/config/station.ts(TRANSIT_COPY.noLocation) | "위치 확인 전" |
| src/features/map/panel/DongTab.tsx | "위치 없음" |
| src/lib/coverageCopy.ts | "자료가 없어 판정 못 한 조건은 빼고 셌어요." |

v2 쪽은 "확인 불가 ?"로 통일돼 있다(plainList.noLocation·unknownOf, plainDetail 등). 옮길 때 위 문구는 v2 문구로 바꾼다.

**새 화면 쪽 주의 한 가지**: v2 카드·상세 가격 `매매 a~b`(src/copy/plainList.ts:51 `priceRange`)는 추정 범위인데 실거래가로 읽힐 수 있다(95번 — DS5-1에서 이름 바로잡기 제안).

## 14. Figma 시안(docs/design/figma-v1/) ↔ 항목

| 파일 | 대응 항목 |
|---|---|
| dash-D1-main.png | 지도 첫 화면: "지도에 보기"(단지·규제·개발 계획·역 반경·학교·고시·땅값) = 37·13·32·(역 반경 — D445로 뺌)·19·57·90, "누구 기준?" = 72, "내 조건 n개·맞는 단지 m곳" = 61, 2D/3D·일반/위성 = 9·34, "내 자금으로 최대 n억" = 126 |
| dash-D2-panel.png | 단지 패널: "조건 3/4·토지거래허가구역·규칙 확인 전" = 81·87·119, 탭 요약/가격/평면도/미래 = 85·94·89·86, "실거주라면 👍⚠️" = 83, "3D로 보기·확인 요청 담기" = 9·담기 |
| dash-D3-parcel-plan.png | 필지 말풍선(지번·쓰임·용도·땅값) = 33·120·90, 개발 계획 카드(단계·근처 고시·쉬운 말로) = 115·105·118 |
| dash-D4-3d-floorplan.png | 3D 건물 + 건설 예정 점선 = 9·10, 조감도 카드 = 100, 평면도 패널 = 89 |
| dash-D5-funds.png | "내 자금으로 살 수 있는 집 최대 n억"·내 돈/대출 막대·한 달 갚을 돈·기회비용·확인 전 = 126·127·128·133, "흐린 핀 = n억 넘는 단지" = 2·4 |
| dash-M1-layers.png | 모바일 레이어 시트 = 37 |
| dash-M2-parcel.png | 모바일 필지 카드 = 33·120 |
| dash-M3-funds.png | 모바일 내 자금 카드 = 126 |
| web-W2-map-list.png | 데스크톱 지도 + 목록(지금 /list) = 1·51·61 |
| web-W3-detail.png | 데스크톱 상세(지금 ListDetail) = 81·85·95·92 |
| app-03a-map-half.png · app-03b-list-full.png · app-03c-zoom.png | 모바일 지도·목록·확대(지금 /list) = 1·51·3 |
| app-04a-detail-info.png · app-04b-detail-price.png | 모바일 상세 정보·가격 = 81·98·92 / 95·94·96 |
| app-04c-cart-sheet.png | 담기 시트(지금 CartSheetV2) |

## 요약

- 전체 항목 **150개** — 있음 **24** · 일부 **41** · 없음 **79** · 해당 없음 **6**.
- **가치 '상'인데 '없음'**: 19 학교 레이어 · 42 대출 더해 보기 · 66 단지 검색 · 88 평형 정보 · 94 실거래 그래프·이력(5개).
- 가치 '상'인데 '일부'(큰 것): 2 5색(파랑) · 37 레이어 · 92 역 · 95 추정 범위 이름 · 96 살 수 있나 · 101 교육 · 119 규제 설명 · 126 최대 매입가 · 140 면책.
