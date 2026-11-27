# P59 전체 점검 목록과 결과

P59 지시 2절 형식. 기준은 P59 지시 3절(계획서가 "그대로"로만 가리켜 v4 전체 점검 원문이 없음 — docs/plan/STEP_INDEX.md) + 원문에 실제로 있는 점검 문장 두 개(3-L).
계획서의 관문 이름 H-55·H-56은 저장소 H-57(목적별 규칙)·H-58(경매)이다. 1차 P58 지시 §6은 받은 글이 잘려 없었다 — 그 자리는 이 목록(3절 전체)으로 채웠다(P59 지시 1-6).
"자동 테스트"는 `npm test`(verify)에서 늘 돈다. 캡처는 docs/screens/p59/(review:screens `REVIEW_ONLY=p59`, 보고 docs/review/AUDIT_P59.md)와 기존 P52~P58 캡처.

결과 합계: **항목 68 · 통과 62 · 실패→고침 1(G5b) · 실패→보고 3(1-4 · L4 · M2) · 확인 못 함 2(1-2 재현 안 됨 · I5 키보드 경로)** (자세한 보고는 docs/screens/review/REPORT_P59.md)

**P59F 갱신(2026-11-27)**: I6 = 실패→보고(K2 브이월드 점검, 외부 — 영현 확인 대기) · M2 = 실패→고침(9개 .tsx) · 새 항목 N1~N4(D221~D224) 모두 통과/고침 → **항목 72 · 통과 62 · 실패→고침 5(G5b · M2 · N1 · N3 · N4) · 실패→보고 3(1-4 · L4 · I6) · 확인 못 함 2**. 보고 docs/screens/review/REPORT_P59F.md.

| 번호 | 출처(P·D·H) | 확인할 것 | 방법 | 결과 | 증거 | 조치 |
|---|---|---|---|---|---|---|
| 1-1 | P58 뒤 · D218 | 첫 화면을 해시 정규화 내용으로 비교, P57 → P58 내용 같음 | 자동 테스트 + 명령 | 통과 | tests/p59-first-screen-compare.test.ts · `npm run size:compare -- <P57 dist> <P58 dist>` → 내용 같음, gzip 112.98 → 112.99KB(+10바이트) | 새 스크립트 scripts/review/firstScreenCompare.ts |
| 1-2 | P58 뒤 | P58 데이터 테스트 1/30 실패 원인 | 반복 실행 | 확인 못 함(재현 안 됨) | 혼자 100번 0 · review:screens와 동시 30번 0 · verify 안 3번 0 | 재시도 설정 안 넣음 |
| 1-3 | P58 뒤 · D219 | 셸로 저장소 파일 고치기 막기 | 자동 테스트 + 실제 훅 | 통과 | tests/p59-shell-edit-guard.test.ts · .claude/settings.json PreToolUse 훅이 `echo probe > p59-hook-probe.txt`를 실행 전에 막음 | 새 훅 scripts/guard/noShellEdit.mjs |
| 1-4 | P58 뒤 | 지도 위치가 없는 실제 두 단지의 카드를 지도 없이 열 길 | 코드 확인 | 실패→보고(발견) | src/features/map/state/focusComplex.ts(점이 없으면 false) · panel/DongTab.tsx(이름 + "위치 없음"만, 버튼 아님) · appLayer `sel=cx:`도 점 필요 | 4절 판단 2 |
| 1-5 | P58 뒤 · H-60 | 원본 zip 지우지 않음, 위치 | 손 확인 | 통과 | data-src/raw/land-price/ zip 37개(약 300MB, git 제외) | H-60 뒤 영현 판단 |
| A | D166~D219 | 결정 54개를 코드·테스트에 하나씩 연결 | 자동 테스트 | 통과(54) · 보고 1 | 아래 "결정 전수 확인" 표 | D205 옛 .ts 8개 보고, 부딪히는 쌍 보고 |
| B1 | P52 · D166 | 줌 12·13·14·15 × 대출 더해 보기 켬·끔 · 흑백, 칸 순서 초록→(파랑)→노랑 | 캡처 + 자동 테스트 | 통과 | docs/screens/p59/p59-far-z{12,13,14,15}-{noloan,loan}-1280.png · -loan-gray · tests/p52-pill-format.test.ts | — |
| B2 | P52 · D166 | 0 칸은 옅은 ○0, 세 칸 모두 0이면 상자 없음 | 자동 테스트 + 캡처 | 통과 | tests/p52-pill-format.test.ts · p59-far-z13-loan-1280.png(○0 칸) | — |
| B3 | P52 · D166 | 파랑 칸은 대출 더해 보기를 켰을 때만 | 캡처 + 자동 테스트 | 통과 | p59-far-z13-noloan(파랑 칸 없음) · p59-far-z13-loan(●1) · tests/p52-fit-counts.test.ts | — |
| B4 | P52 | 줌 13 강남구 전체 상자 수 = P52 보고 값 | 캡처 측정 | 통과 | docs/review/FAR_P52.md(이번 실행): 강남구 전체 줌 13 상자 0·동 배지 14 = P52 보고값, 대치동 줌 13 끔 11·켬 12 | — |
| B5 | P52 · D167 | 투명도 줄이기 = 불투명 바탕, 대비 4.5:1 이상 | 자동 테스트 + 캡처 | 통과 | tests/p52-reduced-transparency.test.ts · tests/p52-glass-contrast.test.ts(숫자 #1f2328 대비 — 기본 바탕 0.72: 검정 위 7.96:1·흰 위 15.80:1, 위성 0.86: 11.41:1·15.80:1, 투명도 줄이기 1.0은 불투명 흰 바탕) · p52-far-z13-reduced-1280.png | — |
| B6 | P52 · D168 | 줌 15 미만 빨강·회색 숨김, 예외 3가지(고른·검색한·동별 탭에서 누른 단지) | 캡처 + 자동 테스트 | 통과 | p52-selected-red-z12-1280.png(고른 단지) · p59/p59-exception-search-z12-1280.png · p59/p59-exception-dongtab-z12-1280.png · tests/p52-red-gray-hidden.test.ts(search·dong-list·coverage) | — |
| B7 | P52 · D168 | 범례 스위치 2개 기본 꺼짐, 켜면 보임 | 자동 테스트 + 캡처 | 통과 | tests/p52-legend-switches.test.tsx · p52-far-z13-switches-on-1280.png(빨강 198·회색 169) | — |
| B8 | P52 · P51S | 줌 13 끌기 시간 | 측정 | 통과 | FAR_P52.md 끌기 가운데값 16.68ms(전·후 같음, 10% 안) | — |
| C1 | P53 · D169 | 목적 카드 4종이 예산보다 앞, 건너뛰면 unset | 자동 테스트 | 통과 | tests/p53-first-visit.test.tsx | — |
| C2 | P53 | 상단 "내 목적" 칩으로 바꾸기 | 자동 테스트 | 통과 | tests/p53-purpose-chip.test.tsx | — |
| C3 | P53 · D177 | 저장값 옮기기 — 옛 값은 unset | 자동 테스트 | 통과 | tests/p53-purpose-store.test.ts(migratePurposeV15) | — |
| C4 | P53 | 공유 링크 purpose 4종 왕복, 틀린 값·빈 값은 unset(저장값 그대로) | 자동 테스트 | 통과 | tests/p53-purpose-url.test.ts | — |
| C5 | P53 | MCP 링크 도구 purpose 왕복·설명에 4종과 뜻 | 자동 테스트 | 통과 | tests/p53-mcp-purpose.test.ts · mcp:check-remote "build_condition_link(목적 원정 투자자)" | — |
| C6 | P53 · D171 | 목적을 바꿔도 판정·충족률 똑같음(4종 × 대표 단지) | 자동 테스트 | 통과 | tests/p53-fit-unchanged.test.ts(4시나리오 2,357곳) · p55-fit-purpose-unchanged · p56-fit-answers-unchanged | 활용 방식 미리 고르기는 별도(부딪히는 쌍 1) |
| C7 | P53 · D115 | remote_investor일 때 파랑이 안 나오는 까닭 한 줄 | 자동 테스트 | 통과 | tests/p53-blue-note.test.tsx | — |
| D1 | P54 · D181 | 목적 4종 × 은마·한양7·자료 적은 단지 규칙 순서 = persona-rules.yaml, unset은 옛 순서 | 자동 테스트 | 통과 | tests/p54-persona-order.test.ts · p54-unset-card.test.tsx · p59-audit(4목적 × 3단지 규칙 8·8·4개) | — |
| D2 | P54 · D184 | 한 줄 요약은 틀에서만 | 자동 테스트 | 통과 | tests/p54-summary-template.test.ts | — |
| D3 | P54 | "기타 규칙 N개" 접기 | 자동 테스트 | 통과 | tests/p54-card-structure.test.tsx | — |
| D4 | P54 · D182 · H-57(계획서 H-55) | 확인 전 규칙의 세율·기간·금액이 화면·복사 글·MCP 어디에도 없음 | 자동 테스트 | 통과 | tests/p54-my-case-text.test.ts · p56-variants · check:persona-rules(숫자 검사) · p59-audit(MCP purpose_view 4목적 × 3단지 숫자 0) | — |
| D5 | P54 | "세금·대출은 개인 상황에 따라 달라요…" 한 줄 | 자동 테스트 | 통과 | tests/p54-card-structure.test.tsx(섹션 맨 아래 고정 한 줄, PURPOSE_VIEW_COPY.footer) | 규칙마다가 아니라 섹션 끝 한 줄(D184 설계 그대로) |
| D6 | P54 | MCP get_complex(purpose) 순서·해당 사실, 돈 값 0 | 자동 테스트 + 운영 | 통과 | tests/p54-mcp-purpose-view.test.ts · mcp:check-remote "get_complex(은마, 목적 원정 투자자)" | — |
| D7 | P54 | "내 AI에게 물어보기" 복사 글에 목적 줄 | 자동 테스트 | 통과 | tests/p53-ai-copy.test.ts · p54-ai-copy-rules.test.ts | — |
| E1 | P55 · D185 | 칩 3개 판정을 단지 5곳에서 손 대조 | 손 확인(엔진 실행) | 통과 | 은마 밖=아님·정비=맞음 / 한양7 아님·맞음 / 디아크리온(PNU 없음) 모름·모름 / 강남블루지움(오피스텔·위치 없음) 맞음·모름·오피스텔 맞음 / 도곡렉슬 아님·아님 — 모두 규칙(P30·planOutlook)대로 | — |
| E2 | P55 | 칩이 조건에 더해지고 충족률에 반영 | 자동 테스트 | 통과 | tests/p55-lens-counts.test.ts · p55-mcp-lenses · mcp:check-remote "count_matching(오피스텔 칩)" | — |
| E3 | P55 · D189 | 칩마다 까닭 1줄·조건·확인 전, 오피스텔 문장 | 자동 테스트 | 통과 | tests/p55-type-lenses-yaml.test.ts · p55-purpose-groups.test.tsx · p55-card-link.test.tsx | — |
| E4 | P55 · D188 · H-58(계획서 H-56) | 경매는 안내 카드 1장·링크만, 목록 가져오는 코드 0 | 자동 테스트 | 통과 | tests/p55-auction-card.test.tsx · p59-audit(경매 사이트 호출 코드 없음) | — |
| E5 | P55 · D186 | unset이면 칩이 "더 보기" 안 | 자동 테스트 | 통과 | tests/p55-purpose-groups.test.tsx | — |
| E6 | P30 | 기한 있는 규칙이 날짜가 지나면 '기한 지남' | 자동 테스트(시계 바꿈) | 통과 | tests/p30-regulation-text.test.ts(expired-unconfirmed — today 인자) | — |
| F1 | P56 · D194 | 목적별 추가 질문 최대 3개·모두 선택 | 자동 테스트 | 통과 | tests/p56-followup-ui.test.tsx(목적마다 2문항, 저절로 열리지 않음) | — |
| F2 | P56 · D195 | 답은 이 기기에만 — 공유 링크·서버 요청에 없음 | 자동 테스트 | 통과 | tests/p56-answers-not-shared.test.ts | 네트워크 기록은 테스트의 fetch 가짜로 확인 |
| F3 | P56 · D195 | 복사 글에 넣지 않는 항목(연·월) | 자동 테스트 | 통과 | tests/p56-ai-copy-answers.test.ts("입력함"만) | — |
| F4 | P56 · D196 | 답에 따라 문장 바뀜, 숫자는 H-57 규칙 | 자동 테스트 | 통과 | tests/p56-variants.test.ts · check:persona-rules | — |
| F5 | P56 | 강요하지 않음(펼쳐야 보이는 섹션 안, 버튼은 [지우기] 하나) | 자동 테스트 | 통과 | tests/p56-followup-ui.test.tsx | — |
| G1 | P57 · D199 | confirmed false 조감도는 출처 카드 + 확인 전 | 자동 테스트 | 통과 | tests/p57-source-card.test.tsx | — |
| G2 | P57 · D204 | "주변 사업 조감도"는 지도에 보이는 사업만(도곡개포한신 숨김) | 자동 테스트 | 통과 | tests/p57-nearby-renderings.test.tsx(자료 대기 사업 제외) | 기록이 있어도 화면에 안 보임 — 부딪히는 쌍 2 |
| G3 | P57 · D200 | [평면도] 버튼은 기록 있을 때만(지금 0개) | 자동 테스트 | 통과 | tests/p57-floorplan-button.test.tsx("기록이 0건이면 버튼 없음") | — |
| G4 | P57 | facts_for_ai.media는 링크만 | 자동 테스트 + 운영 | 통과 | tests/p57-mcp-media.test.ts · mcp:check-remote "get_complex(은마) media" | — |
| G5 | P57 · D140 | 접힌 카드 200자(은마) | 화면 측정 | 통과 | review:screens SUMMARY_P56(은마 예산 25억 189·189·196자) · tests/p57-text-budget.test.tsx | — |
| G5b | D140 · D190 · D220 | 목적 unset 은마 접힌 카드 200자(운영 캡처 I6에서 발견) | 운영 캡처 + 화면 측정 | 실패→고침 | 운영 capture:prod 217자 > 200 → 줄이기를 unset 카드에도(PurposeViewSection `card-budget-probe`) → review:screens P58 198자 · tests/p59-unset-card-budget.test.tsx(P59F에서 .ts → .tsx) | P58 화면 검사가 가상 예시 자료로 재던 것도 실제 자료로 |
| G6 | P56 · D192 | "이 동에 걸린 고시" 링크가 동마다 맞음 — 14개 동 | 자동 테스트 | 통과 | tests/p59-audit.test.ts(14개 동, 근거 ⊆ 그 동 고시) | 새 테스트 |
| H1 | P58 | 펼칠 때만 받음(접힘 요청 0) | 자동 테스트 | 통과 | tests/p58-land-price-ui.test.tsx | — |
| H2 | P58 · D214 | 자료 없음은 null·"자료 없음"(0 아님) | 자동 테스트 + 캡처 | 통과 | p58-land-price-ui · docs/screens/p58-no-data-fixture-1280.png | — |
| H3 | P58 · D208 | 평·시세 비교·비율 0건 | 자동 테스트 | 통과 | p58-land-price-ui(평당·원/평·시세 없음) · review:screens P58 검사 | — |
| H4 | P58 · D215 | '확인 전' 배지 | 자동 테스트 + 캡처 | 통과 | p58-land-price-ui · p58-eunma-collapsed-1280.png | — |
| H5 | P58 · D217 | "n년까지예요" 23곳 | 자동 테스트 | 통과 | tests/p59-audit.test.ts(23곳) · p58-land-price-ui | — |
| H6 | P58 · D210 | MCP land_price 숫자 0 | 자동 테스트 + 운영 | 통과 | tests/p58-mcp-land-price.test.ts · mcp:check-remote "get_complex(은마) land_price" 값 칸 없음 | — |
| H7 | P58 · D213 | 연도별 거른 행 수에 크게 튀는 해 없음(2020 공백 재발 방지) | 자동 테스트 + 표 | 통과 | tests/p59-audit.test.ts(앞뒤 평균에서 10% 넘는 해 0) · 표는 REPORT_P59 8절(719 ~ 875행, 원본 2006년만 63만 행으로 적음 — 거른 행은 820행으로 정상) | — |
| I1 | P58 · D212 | 금지어 공통 목록 하나, 경계 규칙, 임시 예외는 한 곳 | 자동 테스트 | 통과 | tests/p58-words.test.ts · p59-audit(예외 조각은 wording.ts·glossaryTerms.ts에만) | 목록 여러 개를 합칠지는 보고(테스트 파일마다 EXTRA) |
| I2 | 원칙 1·5 | 네트워크로 가져오는 코드 전수 목록 | 코드 확인 | 통과 | REPORT_P59 7절 표(실행 중: 같은 출처 /data·/api + 브이월드 WMTS 타일 / 서버 함수: 브이월드·Upstash / 수동 스크립트 24개) | 허용 밖 없음 |
| I3 | P58 | verify·build 네트워크 0건 | 명령 | 통과 | verify 1회차를 netguard 미리 불러오기(localhost 밖 연결·DNS 기록)로 → 0건 | — |
| I4 | 성능 | 첫 화면(1-1 방식)·전체 크기·줌 13 끌기 | 명령 + 측정 | 통과 | size:compare 내용 같음 · size:report 전체 598.25KB · FAR_P52 끌기 16.68ms | — |
| I5 | 접근성 | 키보드로 조건 패널 → 단지 카드, 흑백, 대비 | 자동 테스트 + 캡처 | 확인 못 함(일부) | tests/a11y.test.tsx(axe) · p53-purpose-a11y · p52-glass-contrast · 흑백 캡처 p59/*-gray | 조건 패널에서 단지 카드까지 키보드로 이어 가는 자동 검사 없음(지도 핀은 마우스 — 키보드는 '동별' 탭 목록으로 카드를 엶). 손 확인 필요 |
| I6 | 운영 | mcp:check-remote 전부 · 운영 캡처 1280·모바일 은마 카드 · basemap:check 알려진 3건만 | 명령 | 실패→보고(P59F: **K2, 영현 확인 대기**) | mcp:check-remote 14/14 · capture:prod 은마 카드 통과 · basemap:check 새 실패(타일 HTML) → P59F 진단: 타일·WMS 6번 모두(Referer 없음·운영·localhost) **302 → www.vworld.kr/notice/serviceNotice.html**, 공지 "브이월드 서비스 중단안내 … 2026년 11월 27일(금) 18:00 ~ 11월 28일(토) 00:00 … 시스템 점검(모든 서비스 중단) … 지도, 포털, API등 브이월드 시스템 전체 중지" — 분류 **서비스 점검**(본문 docs/review/vworld-diagnosis/, git 제외) | 코드 변경 없음. 점검이 끝난 뒤(11-28 00:00 뒤) `npm run basemap:check`로 K1만 남는지 확인 |
| J | 관문 | H-07·H-12·H-52·H-53·H-55·H-56·H-57·H-58·H-59·H-60 현황표 = check:release --preview | 명령 | 통과 | REPORT_P59 6절 표 · `npm run check:release -- --preview` 막는 관문 6/22 | — |
| K | 계획 | P52~P60 원문 위치 | 문서 | 통과 | docs/plan/STEP_INDEX.md | 원문 없음: P58(v4)·P59 본문(v4)·P60 "대표 모델" |
| L1 | V5_PLAN 276줄 | 5색 | 자동 테스트 | 통과 | tests/p46-fit-five.test.ts · p46-fit-ui · p46-colors | — |
| L2 | V5_PLAN 276줄 | 충족률(조건 맞춤순) | 자동 테스트 | 통과 | tests/p47-coverage.test.ts · p47-coverage-ui · p48-coverage-price-groups · p49-coverage-bottom-groups | — |
| L3 | V5_PLAN 276줄 | 자동 레이어 | 자동 테스트 | 통과 | tests/p48-auto-layers.test.ts · p48-auto-layer-session · p51-auto-layers | — |
| L4 | V5_PLAN 276줄 | WMS | 자동 테스트 + 운영 | 실패→보고(알려진) | tests/p51r-*·p51s-* 통과 · 운영 basemap:check WMS 3종 incorrect_key | 키 서비스 URL(영현, H-07) |
| L5 | V5_1_PLAN 121줄 | 2D 영역 표시 | 자동 테스트 + 캡처 | 통과 | tests/p50-*(10파일) · docs/review/AREA_P50.md | — |
| M1 | P59 | 이번 지시 편집 규칙 위반 0 | 훅 + 손 확인 | 통과 | D219 훅 · REPORT_P59 10절 | — |
| M2 | D205 | 화면을 그리는 테스트는 .tsx | 코드 확인 | 실패→고침(P59F) | 옛 .ts 8개(p31-cascade·p37-banned-words·p37-demolish·p37-loading·p37-nearby·p42h-tilt3d-state·p50-area-layers·p56-text-budget) + P59에서 만든 p59-unset-card-budget = 9개를 `git mv`로 .tsx(내용 그대로) · tests/p59f-decisions(D205: .ts 중 jsdom + testing-library 파일 0) | 셸 편집 금지 훅은 git mv를 막지 않음 |
| N1 | D221(D171 ↔ D176) | 목적이 정하는 것은 활용 방식 기본값뿐 · 목적이 정한 값이면 "목적에 맞춰 '○○'로 골랐어요 · 바꾸기" | 자동 테스트 | 실패→고침(P59F) | 줄이 없었음(1.5초 강조만) → 조건 패널 활용 방식 줄 아래 한 줄(src/lib/purposeCopy.ts isPurposePreselected) · 판정 불변 tests/p53-fit-unchanged(4시나리오 × 목적 4종) · 표시 tests/p59f-decisions | — |
| N2 | D222(D204 ↔ D199) | 지도에 없는 사업의 조감도는 숨김 · 목록에 따로 | 자동 테스트 + 목록 | 통과 | docs/review/MEDIA_TODO.md "조감도 기록 있음 · 지도 표시 대기 1곳"(도곡개포한신) · tests/p59f-decisions | 화면은 그대로(D204) |
| N3 | D223(D212) | '스트레스 DSR' 문장 영구 예외 · 사유 없는 예외는 검사 실패 | 자동 테스트 | 실패→고침(P59F) | 임시 예외 → WORDING_EXCEPTIONS(reason·approved_by 영현·approved_on 2026-11-27) · tests/p59f-decisions·p58-words | — |
| N4 | D224 | 배경 타일이 그림이 아니면 한 줄 안내 한 번, 지도·카드 그대로 | 자동 테스트 + 캡처 | 실패→고침(P59F) | 옛 문구가 원인을 사용자에게 떠넘김("이 주소가 … 등록됐는지") → "배경 지도를 잠시 불러오지 못했어요. 단지 정보는 그대로 볼 수 있어요." · review:screens REVIEW_ONLY=p59f 3장(1280·390·은마 카드) 안내 1번 · tests/p59f-basemap | 파일 3개(basemapStatus·screens·runner) |

## 결정 전수 확인(D166~D219)

열: D번호 · 한 줄 요약 · 지키는 코드 · 테스트(대표 3개까지) · 결과. 테스트는 모두 `npm test`에서 통과(verify 3회).

| D | 요약 | 코드 | 테스트 | 결과 |
|---|---|---|---|---|
| D166 | 멀리 보기 묶음 = 초록·파랑·노랑 고정 칸 유리 상자 | src/features/map/map/fitPills.ts | p52-fit-counts, p52-pill-format | 통과 |
| D167 | 유리 모양 = 흐림 없는 흉내, 기호 층 그림 | src/features/map/map/pillImage.ts | p52-glass-contrast, p52-reduced-transparency | 통과 |
| D168 | 줌 15 미만 빨강·회색 숨김 + 범례 스위치 2개 | src/features/map/map/fitPins.ts splitFarPins | p52-red-gray-hidden, p52-legend-switches | 통과 |
| D173 | 회색 영역 = 옅은 채움 + 점선 | src/config/fitPatterns.ts GRAY_AREA | p52-gray-dashed, p50-patterns | 통과 |
| D174 | P51S 결과 = 갈림길 C — 진단 도구만 | scripts/map/vworldDiag.ts | p52-vworld-diag | 통과 |
| D175 | WMS 중계 domain = 필지 조회와 같은 규칙 | api/_lib/vworldDomain.ts | p52-vworld-domain, p51r-wms-api | 통과 |
| D169 | 목적 4종 | src/domain/purpose.ts | p53-purpose-store, p53-mcp-purpose | 통과 |
| D170 | 목적 기능도 원칙 4 | src/lib/wording.ts forbiddenInPurpose | p53-glossary-banned | 통과 |
| D171 | 목적은 판정을 바꾸지 않음 | src/domain/linkCount.ts(목적을 읽지 않음) | p53-fit-unchanged, p55-fit-purpose-unchanged, p56-fit-answers-unchanged | 통과 · 부딪히는 쌍 1 |
| D176 | 목적 → 활용 방식 미리 고르기 | src/lib/purposeStore.ts setPurposeWithPreselect | p53-path-preselect | 통과 · 부딪히는 쌍 1 |
| D177 | 목적은 분석 저장값에(persist v15) | src/store/analysis.ts | p53-purpose-store | 통과 |
| D178 | vworld:diag 결론 보완 | scripts/map/vworldDiag.ts | p52-vworld-diag | 통과 |
| D179 | 작업 기록은 지시의 마지막 커밋 안에 | CLAUDE.md 8절 | 손 확인(P53~P58 기록 모두 마지막 커밋 안) | 통과 |
| D172 | "알아 둘 규칙" → "나에게 중요한 것" | src/domain/purposeView.ts | p54-card-structure, p38-inspector | 통과 |
| D180 | 규제 규칙 쪼개기 | src/domain/purposeView.ts | p54-rule-split | 통과 |
| D181 | 목적별 규칙 순서 | data/rules/persona-rules.yaml · purposeView.ts orderedRules | p54-persona-order, p59-audit | 통과 |
| D182 | 문장에 숫자 없음·모두 확인 전 | scripts/personaRules/check.ts | p54-my-case-text, p54-gate-h57-blocks, p59-audit | 통과 |
| D183 | 카드 안 목적 탭은 미리보기 | src/features/map/inspector/purposeViewData.ts | p54-card-tabs | 통과 |
| D184 | 한 줄 요약은 정해진 틀만 | src/domain/purposeView.ts summaryTemplateOf | p54-summary-template | 통과 |
| D185 | 유형 칩 3개 = P47 방식 | src/engine/typeLens.ts | p55-lens-judge, p55-mcp-lenses | 통과 |
| D186 | 목적은 칩을 켜지 않음 | src/components/conditions/TypeLensSection.tsx | p55-purpose-groups | 통과 |
| D187 | 0곳 칩도 숨기지 않음 | TypeLensSection.tsx | p55-zero-state | 통과 |
| D188 | 경매는 안내 카드 1장, 링크만 | TypeLensSection.tsx · src/data/typeLenses.ts | p55-auction-card, p59-audit | 통과 |
| D189 | 칩 설명은 type-lenses.yaml | scripts/check-release.ts · build:persona-rules | p55-type-lenses-yaml | 통과 |
| D190 | 목적 요약 카드 맨 위 한 줄 | src/features/map/inspector/PurposeViewSection.tsx CardTopSummary | p56-card-top-summary, p56-text-budget | 통과 |
| D191 | 가격 빨강·노랑일 때 2문장째 | src/domain/purposeView.ts | p56-second-sentence | 통과 |
| D192 | 동 단위 고시 규칙 | src/domain/dongNotices.ts | p56-dong-notice, p59-audit(14개 동) | 통과 |
| D193 | 브이월드 INCORRECT_KEY 재시도 | api/_lib/upstreamRetry.ts · wmsProbe.ts | p56-relay-retry, p56-probe-retry | 통과 |
| D194 | 목적별 "더 알려 주기" | src/domain/purposeAnswers.ts | p56-followup-ui, p56-answers-store | 통과 |
| D195 | 답이 나가는 곳(범주만) | src/domain/askAi.ts · src/mcp/tools.ts | p56-answers-not-shared, p56-mcp-answers, p56-ai-copy-answers | 통과 |
| D196 | 답에 따른 문장 my_case_variants | data/rules/persona-rules.yaml | p56-variants | 통과 |
| D197 | 평면도 = 조감도와 같은 권리 3단계·검사 | scripts/media/floorplans.ts | p57-floorplan-schema, p57-floorplan-area-match | 통과 |
| D198 | 이번 기록은 모두 link_only | data-src/manual/renderings.yaml | p57-rendering-claude-rows, check:media | 통과 |
| D199 | Claude 조감도 출처는 공식 기관 페이지만 | src/domain/media.ts CLAUDE_RENDERING_DOMAINS | p57-rendering-claude-rows | 통과 |
| D200 | 평면도는 Claude가 찾아 넣지 않음 | scripts/media/add.ts | p57-add-helpers | 통과 |
| D201 | 단지 카드 "주변 사업 조감도" | src/domain/media.ts nearbyRenderingsOf | p57-nearby-renderings | 통과 |
| D202 | 조감도 필드 이름 그대로·date null 가능 | scripts/future/schema.ts | p57-rendering-claude-rows | 통과 |
| D203 | 조감도는 project로 사업에 연결 | scripts/future/build-core.ts | p57-nearby-renderings | 통과 |
| D204 | "주변 사업 조감도"는 지도에 보이는 사업만 | src/domain/media.ts | p57-nearby-renderings(자료 대기 제외) | 통과 · 부딪히는 쌍 2 |
| D205 | 화면을 그리는 테스트는 .tsx | vite.config.ts projects | (코드 확인) | 통과(P57 뒤) · 옛 .ts 8개 보고(M2) |
| D206 | 평면도 캡처 시험 기록은 JSON 응답만 | scripts/review/screens.ts floorplanFixture | p57-floorplan-button(실제 파일 0건) | 통과 |
| D207 | 공시지가 OA-1180 수동 1회(원칙 5 예외) | scripts/fetch-land-price.ts | p58-land-price-scripts, p58-land-price-data | 통과 |
| D208 | 원/㎡만 | src/lib/landPriceCopy.ts | p58-land-price-ui | 통과 |
| D209 | 판정·충족률·목적 순서에 안 씀 | (판정 코드가 읽지 않음) | p58-land-price-scripts | 통과 |
| D210 | MCP 숫자 없음 | src/mcp/tools.ts landPriceOf | p58-mcp-land-price | 통과 |
| D211 | v3 5-5와 P58 지시 차이 | (문서) | REPORT_P58 1절 | 통과 |
| D212 | 금지어 단어 경계·임시 예외 | src/lib/wording.ts | p58-words, p59-audit | 통과 |
| D213 | 같은 해 두 줄은 1월 1일 줄 | scripts/landPrice/compute.ts mergeYears | p58-land-price-data, p59-audit(연도 표) | 통과 |
| D214 | 필지 여러 개면 대표 필지 값만 | compute.ts complexPnus · LandPriceBody | p58-land-price-data, p58-land-price-ui | 통과 |
| D215 | 접힌 머리 배지는 화면 상수 | src/config/landPrice.ts | p58-land-price-data(SOURCE와 같음) | 통과 |
| D216 | 카드 줄이기 6단계 | purposeViewData.ts · AreaInfoSection | review:screens SUMMARY_P56 | 통과 |
| D217 | 대표 필지 자료 일찍 끝나면 한 줄 | src/lib/landPriceCopy.ts endedEarlyText | p58-land-price-ui, p59-audit | 통과 |
| D218 | 첫 화면 내용 비교 | scripts/review/firstScreenCompare.ts | p59-first-screen-compare | 통과 |
| D219 | 셸 편집 막는 훅 | scripts/guard/noShellEdit.mjs · .claude/settings.json | p59-shell-edit-guard | 통과 |
| D220 | 목적 unset 카드도 200자 줄이기 | src/features/map/inspector/PurposeViewSection.tsx card-budget-probe | p59-unset-card-budget · review:screens P58 | 고침(P59) |
| D221 | 목적은 판정 입력이 아님 · 활용 방식 기본값만 | src/lib/purposeCopy.ts isPurposePreselected · ConditionPanel 줄 | p53-fit-unchanged · p59f-decisions | 고침(P59F) |
| D222 | 지도에 없는 사업 조감도 = 목록에 따로 | scripts/media/gaps.ts | p59f-decisions | 통과(P59F) |
| D223 | 금지어 영구 예외(사유·승인 필수) | src/lib/wording.ts WORDING_EXCEPTIONS | p59f-decisions · p58-words | 고침(P59F) |
| D224 | 배경 실패 한 줄 | src/features/map/map/basemapStatus.ts | p59f-basemap · p42f-basemap · review:screens p59f | 고침(P59F) |

## 부딪히는 결정 쌍(보고만)

(P59F) 세 쌍 모두 영현 결정으로 정리됨 — 1 → D221, 2 → D222, 3 → D223.

1. **D171(목적은 판정을 바꾸지 않음) ↔ D176(목적이 활용 방식을 미리 고름)**: 사용자가 활용 방식을 직접 고른 적이 없을 때 원정 투자자를 고르면 활용 방식이 '전세 놓기'로 바뀌고, 그 결과 신호등이 바뀐다(목적 자체는 판정 입력이 아니지만 간접으로 바뀜). P53이 이렇게 정했고 테스트(p53-fit-unchanged)는 같은 활용 방식에서 목적만 바꿔 비교한다. 선택지: ① 그대로(경로를 미리 고르는 것이 목적 기능의 뜻) ② 미리 고르기를 없앰 ③ 미리 고른 뒤 "목적 때문에 활용 방식을 바꿨어요" 안내를 더 드러냄.
2. **D204(지도에 보이는 사업만) ↔ D199·H-59(Claude가 넣은 조감도 기록)**: 도곡개포한신 조감도 기록은 사업이 자료 대기라 어디에도 보이지 않는다(기록 확인을 해도 화면 변화 없음). 사업 자료가 채워지면 보인다.
3. **D212 임시 예외 ↔ 금지어 '오를'**: 용어 사전 '스트레스 DSR' 설명 한 문장이 예외 목록에 남아 있다(영현 판단 대기).
