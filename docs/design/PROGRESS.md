# 새 디자인 적용 진행

「Propedia 디자인 적용 개발 계획」(Claude 문서) 단계별 진행 표시. 결정은 docs/review/DECISIONS.md(D387~).

| 단계 | 내용 | 상태 | 커밋 |
|---|---|---|---|
| DS0 | Figma 시안 기준 그림 33장(docs/design/figma-v1) · 로고(public/brand) · 비교 표 틀(docs/design/compare) | **끝남** 2026-12-02 | c27d316d |
| DS1 | 토큰(src/ui/tokens.css) · 부품 12개(src/ui) · `/dev/ui` 전시(개발 전용) · `ui.v2` 스위치(FEATURES.uiV2, 모두 false) | **끝남** 2026-12-02 | d6cd524e · 6a2e454a |
| DS2 | 쉬운 말 사전(src/copy/glossary.ts) · 문구 틀(src/copy/plain.ts) · `copy:plain`·`copy:budget`(verify 마지막 두 단계) | **끝남** 2026-12-02 | ea199809 |
| DS3 | 홈 `/` · 로그인 `/login` · 질문 `/start` · AI 대화·바로 연결 `/import` · 직접 고르기 `/profile`(스위치 켬, 옛 화면은 개발 모드 `?ui=v1`) | **끝남** 2026-12-02 | c9720293 · 12a41a4d · a11e9c92 · da7b6a81 · 47af7fcb · a177de7d · 마무리 |
| DS4 | 지도 + 목록(`/list`) · 나머지 화면 + 전체 화면 검사 | 다음 | |
| DS5-0 | 역 반경 원 지도에서 뺌(D445) · 일정 변경(팀 테스트 1/11~1/20, H-77 시작 1/10 — D446) · H-78 안 (a)(D447) · `/pro` 기능 차이 조사 docs/review/PRO_FEATURE_GAP.md | **끝남** 2026-12-03 | (DS5-0 커밋 3개) |
| DS5-1 | 카드·상세 첫 줄 최근 실거래가(D448) · "7개 중 4개 맞아요" 막대·정렬 4종(D449, 점수·백분율은 H-79) · 맞는/덜 맞는 구역(D450) · 동별·단지 검색(D451) · 멀리 봐도 맞는 단지·경계(D453) · 상세 정보 박스·구역 허용 목록·지도에 같이 보기(D455~D461) · 문장 다듬기·copy:sentence(D462~D464) — docs/review/DS5_1_REPORT.md | **끝남** 2026-12-03 | 4c004553 · ab9b53e5 · efc5f94a · 문서 |
| DS5-2~5 | 남은 `/pro` 기능을 `/list` 지도로 옮기고 메뉴에서 뺌(D387) — 묶음은 PRO_FEATURE_GAP.md 끝 표 | **끝남** 2026-12-03 | (DS5-2~5 보고서 각각) |
| DS6 | 단지 상세(`/list?c=&d=1`) · 담기 시트 · 찜 `/watch` · "모두 맞아요" 0곳 안내 | **끝남** 2026-12-03 | (DS6 커밋 4개) |
| DS7 | 확인 요청 `/check/new` · 결제 `/pay/*` · 내 결과 `/me` · 요청 상세 · 보고서 `/report/:id` · `/complex/:id` 넘김 · 전체 화면 검사 | **끝남** 2026-12-04 | 44a6d32b · 46bdff58 · 검사·문서 |
| DS8 | `/pro`·옛 화면 제거(넘기기 표 한 곳 — D513) · 안 쓰는 코드·패키지 7개 · 위치 자료 하나로(D521) · MCP 링크 `/import`(D522) · H-78(b)(D523) · 크기 상한 새 값 + 10%(`/` 90.7KB — D524) · 전체 화면 검사 — docs/review/DS8_REPORT.md | **끝남** 2026-12-03 | 03e46dbf · baa5ed0a · 11484a62 · bb4629ec · ff38d628 · 08b9178b · 문서 |

**새 일정(DS5-0, 영현 결정 — D446)**: DS5-0(12/3~4) → DS5-1~5(12/5~12/30) → DS8(12/31~1/8) → 팀 테스트(1/11~1/20) → A14 반영(1/21~1/28) → 베타(2/1, 팀 테스트 결과에 따라 조정할 수 있음).

## 지금 상태(DS8 끝, 2026-12-03)

- **모든 사용자 화면이 새 디자인 하나.** `/pro`·옛 화면·`ui.v2` 스위치를 지웠다(D511). 옛 주소는 넘기기 표 한 곳(src/app/routes/legacyRedirects.ts — `/pro`·`/pro/*` → `/list`, 지도 선택 `sel=` → `?c=`, `/complex/:id` → `/list?c=&d=1`, 그 밖 → 가장 가까운 새 화면, D513).
- 흐름: 시작 `/` → 조건(`/start`·`/import`·`/profile`) → 지도·목록 `/list` → 상세(`?c=&d=1`) → 담기 → 확인 요청 `/check/new` → 테스트 결제 `/pay/*` → 내 결과 `/me`·`/report/:id`.
- 위치 자료 하나(complex-points.json에 채운 점 60곳 합침 — D521), MCP 조건 링크는 `/import#c=`(D522), 새 화면은 새 조건 칸만 읽음(H-78(b) — D523).
- 크기(D524): `/` 92.7 → **82.4KB**(상한 102.8 → 90.7) · `/list` 묶음 19.1/21.1 · 상세 + 담기 8.8/9.7 · 요청 엔진 12.9/14.2KB, dist JS 315개 1,269KB → 74개 641KB(gzip).
- 저장 v19 그대로, 결정 D511~D525, 보고서 docs/review/DS8_REPORT.md.

## 이전 상태(DS7 끝, 2026-12-04)

- **`/pro`를 뺀 모든 사용자 화면이 새 디자인.** 켠 주소 12개(끝이 '/'인 키는 그 아래 주소 — D434): DS6의 7개 + `/check/new` · `/me` · `/me/requests/`(요청 상세 + 옛 보고서 주소) · `/report/` · `/pay/`.
  옛 셸 껍데기(HomeShellV1)는 `/ops`·`/auth/callback`·404·`/report` 목록 자리에서만(늦게 받음 — D436).
- 확인 요청 3단계(D431~D433·D437): 확인할 단지 → 단지별로 물어볼 것(공통 칩 + 단지 카드 평수·세션 메모, 연락처 모양 막음) → 확인 후 받는 것·동의·원문 보기 → "결제하고 요청하기" → 결제.
- 결제(D441): 가짜·토스 테스트 같은 화면, 서버 금액만, 늘 "테스트 결제예요" 배지. 내 결과·요청 상세·보고서(D442): 쉬운 상태 이름, 진행 단계, 보고서 줄 다섯(가격은 숫자 없이).
- `/complex/:id` → `/list?c=<url_id>&d=1`(D435, 옛 코드는 남김 — DS8). 첫 화면 102.65 → 92.7KB(D436).
- 크기(D438): 요청 만들기 10.0/15 · 요청 엔진 지연 19.0/25 · 결제 4.9/8 · `/me`+상세 10.7/12 · 보고서 3.6/10KB. 화면 검사 `REVIEW_ONLY=ds7-request`(16장면 × 360·1280) → docs/review/DS7_REQUEST.md, 캡처 docs/screens/ds7/.
- 결정 D429~D444, 관문 H-77 끝남 · H-78 열림(평수·집 종류 두 곳 읽기 — 조사만).

## 이전 상태(DS6 끝, 2026-12-03)

- 켠 화면 7개: DS4의 6개 + `/watch`(찜, 셸 'full' · 아래 탭 '찜'). 스위치 표에는 켠 주소만(D425).
- 단지 상세 = `/list?c=<url_id>&d=1`(D422): 데스크톱은 왼쪽 패널 내용이 목록 → 상세, 모바일은 전체 높이 시트(손잡이로 닫음). 고정 바 확인 담기 + 찜. 코드 src/app/v2/list/ListDetail(지연)·detailModel, 문구 src/copy/plainDetail.ts.
- 담기 시트(D424): 알약 → 시트(모바일 아래 · 데스크톱 오른쪽 아래), 빼기 3초 되돌리기, "확인 요청하기"는 지금 요청 화면(`/check/new`, 옛 스타일 — DS7).
- "모두 맞아요" 0곳이면 안내 + 가장 많이 막는 조건 칩(D427).
- 크기(D426): `/` 102,659 → 102,650바이트 · `/list` 새 화면 자기 몫 38.0KB/60 · 상세 + 담기 지연 4.5KB/15 · `/watch` 몫 2.8KB/8.
- 화면 검사 `REVIEW_ONLY=ds6-detail`(10장면 × 360·1280, 누름 칸 44px·콘솔 오류 0) → docs/review/DS6_DETAIL.md, 캡처 docs/screens/ds6/. 결정 D421~D428, 관문 H-77(열림).
- 옛 스타일로 남은 화면: `/check/new`(확인 요청) · `/complex/:id`(옛 상세 — 요청 화면이 씀, D422) · `/me`·`/me/requests/:id`·`/report/:id` · `/pay/*` · `/pro`.

## DS5·DS8 범위(다음 지시문 메모)

- DS5(1월): `/pro` 지도 기능을 `/list` 지도로 옮김(D387).
- DS8: 옛 화면 코드 정리 — 옛 상세(src/app/complex, ComplexGate가 품고 있음)·옛 요청(src/app/check/CheckNewPage)·옛 결과(src/features/auth/MePage·MeRequestPage·PaySection, src/features/pay/*, src/app/report/ReportPage·ReportView, src/features/report/MeReportPage)·옛 셸 껍데기(HomeShellV1)·옛 화면 시험, 그다음 `/pro` 제거.
  H-78(평수·집 종류 두 곳 읽기)은 `/pro` 제거 때 합치기 코드를 지우는 안 (b)가 자연스러움. 질문·스위치를 단지별로 하려면 서버 스키마부터(D431), 메모를 통화에 쓰려면 대본 규칙부터(D432).

## 이전 상태(DS4 끝)

- 켠 화면 6개: DS3의 5개 + `/list`(지도 + 목록, 셸 'map'). 옛 리스트는 개발 모드 `?ui=v1`. 코드 src/app/v2/list/(ListV2 화면 · ListMap 지도 지연 묶음 · listV2Model 순수 규칙), 문구 src/copy/plainList.ts.
- 지도: 기존 MapLibre·배경 지도 설정 재사용(지연), 가격 핀·묶음 원 = 심볼 레이어(캔버스 그림), 고른 단지만 DOM 핀·팝오버(D416). 레이어 3개(단지·규제 핀 테두리·역 500m/1km) — 배열 LIST_LAYERS에 DS5 줄을 더한다.
- "누구 기준?" = 첫 집·갈아타기·투자(기존 목적 3가지, 장단점 한 줄만 바뀜 — D418). 모두 맞음 정의 D417.
- 크기: `/` 시작 대비 −13바이트(gzip, D419). `/list` 새 화면 자기 몫 12.4KB(A05 정의 — 첫 화면·셸·/profile 묶음 뺌, 상한 60), 지도 묶음 ListMap 8.8KB(원본) + MapLibre 288.6KB(gzip, 따로 지연).
- 화면 검사 `REVIEW_ONLY=ds4-list`(6장면 × 402·1440), 캡처 docs/screens/ds4/, 비교 표 docs/design/compare/ds4-list.md. 결정 D413~D420.

## DS6 범위(다음 지시문 메모)

- 단지 상세(app-04a/04b·web-W3)·담기 시트(app-04c). 상세 자료: 사진 자리(단지 사진 자료 없음 — 썸네일 빈 자리, 시안의 3D 그림은 출처 확인 뒤), 가격 탭(추정 범위·실거래 사실 묶음 trade.*·전월세),
  미래 탭(future-projects.json·계획 모형 — 은마·도곡개포한신·한양7차만), 평면도 탭(complex-floorplans.json — 기록 있는 곳만, 지금 거의 없음).
- 확인 요청 카드의 예산 슬라이더: 저장 칸은 checkDraft(v19)에 예산 구간 id만(D276 — 원값 없음). 새 칸이 필요하면 저장 버전을 올려야 함.
- DS5: 나머지 레이어(개발 계획·고시·학교·땅값·땅 누르기·2D/3D·내 자금 — 최대 매입가 카드는 D413으로 여기로), 지도 종류(일반·위성), 옛 `/pro` 지도의 styleimagemissing 확인(D416 참고).

## 이전 상태(DS3 끝)

- 켠 화면 5개: `/`(첫 방문 홈, 확인된 조건이 있으면 `/list`로 — 로고·홈 탭은 `/?home=1`) · `/login` · `/start` · `/import` · `/profile`. 코드 src/app/v2/, 셸 src/ui/V2Shell, 스위치 src/config/uiV2Flags.ts.
- 첫 화면 JS 102.66KB(상한 102.8). 새 화면 입구 V2Pages(셸 7.5KB) 안에서 화면을 다시 지연 로드(D399·D412).
- 비교 표 docs/design/compare/ds3-*.md(5개), 캡처 docs/screens/ds3/, 화면 검사 `REVIEW_ONLY=ds3-home|ds3-login|ds3-start|ds3-import|ds3-profile`(32장면 통과).
- 5초 테스트 안내 docs/design/FIVE_SECOND_TEST.md. 결정 D397~D412.

## DS4 범위(다음 지시문 메모)

- `/list` 지도 전환(시안 app-03a~03c·web-W2): 지도는 기존 `/pro` 지도 코드(src/features/map — MapLibre, 지연 묶음)를 그대로 쓰되 첫 화면·`/list` 묶음에 넣지 않게(MiniMap처럼 지연). 단지 점·색은 리스트업 엔진 결과(toFitColor)·complex-points.json.
- 기본 레이어 3개 자료: 단지(public/data/gangnam/complex-master.json + complex-points.json) · 규제(public/data/regulations.json, 토지거래허가 판정 src/lib/landPermit) · 역 반경(complex-station.json·원본 지도 지하철역 점 public/data/map/…, 직선거리만). **DS5-0(D445): 역 반경 원 레이어는 지도에서 뺐다 — 레이어 2개(단지·규제), 역 직선거리 판정·카드 글은 그대로.**
- 유형 렌즈 자료: engine/typeLens.ts(허가구역 밖·정비사업·오피스텔 — typeLensDataOf), 목적별 묶음 domain/typeLensData PURPOSE_LENS_GROUPS.
- 모바일 시트 2단계: src/ui/BottomSheet(DS1, 단계 규칙 src/ui/sheetRules.ts).
- 남은 일: 옛 `/profile`의 최대 매입가 카드·되돌리기 자리(D411), check:dist 화면 상한 표에 새 화면 더하기(D412), 전체 화면 검사(A05·A07·A13 이후 첫 전체 — 셸·라우터 변경 반영).

## 이전 상태(DS2 끝)

- 기존 화면은 하나도 바뀌지 않았다: 어떤 화면도 src/ui·src/copy를 import하지 않음(tests/ds1/guard), 첫 화면 JS 내용 = A13d 끝(`size:compare`, 102.3KB).
- 부품·토큰 스타일은 `[data-ui="v2"]` 범위에만 붙는다. 운영 빌드에는 `/dev/ui`·전시 코드가 없다(check:dist).
- 글 검사는 ui.v2가 켜진 화면만 본다 — 지금은 `/dev/ui` 예시 하나(src/copy/v2Screens.tsx).

## DS3 범위(다음 지시문 메모)

- **바꿀 화면(순서 제안)**: 홈 W1(`/` — 첫 방문, D389) → 조건 넣기(`/start` 질문, 시안 app-02a~02d·web-W4) → AI 가져오기(`/import`, app-02e~02g·web-W7) → 지도·목록(`/list`, app-03a~03c·web-W2). 상세(`/complex`)·확인 요청(`/check/new`)·결과(`/report`)는 DS4.
- 화면마다: `FEATURES.uiV2[route] = true` · 최상위 `uiV2Attr` · 문구는 `plain.<화면>` · V2_SCREENS에 등록(copy:plain·copy:budget이 봄) · 비교 표 `docs/design/compare/DS3-<화면>.md`.
- **첫 방문/재방문 분기(D389)**: 조건을 한 번이라도 확인한 사람(store `profile`의 확인된 칸 ≥ 1, 돈 값은 보지 않음)은 `/`에서 `/list`로. 첫 화면 크기 상한(102.8KB)을 넘지 않게 판정은 지금 RootGate 자리에서.
- **3D 이모지 6개**(시안의 집·돈·지도·버스·학교·확인 그림 자리): 홈 세 갈래 카드 3개(내 AI 기억·질문·직접 입력) + 조건 질문 3개(집 종류·예산·통근). 출처·이용 조건을 확인한 그림만 public/brand/emoji/에(DS3에서 고름).
- 로고·파비콘을 index.html에 거는 일(D394).
- 팀원 테스트(H-69)는 12/19까지 끝난 화면만 새 디자인(D388). → DS5-0(D446): 팀원 테스트를 2027-01-11~01-20으로 미룸(DS5·DS8 뒤).
