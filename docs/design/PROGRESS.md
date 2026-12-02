# 새 디자인 적용 진행

「Propedia 디자인 적용 개발 계획」(Claude 문서) 단계별 진행 표시. 결정은 docs/review/DECISIONS.md(D387~).

| 단계 | 내용 | 상태 | 커밋 |
|---|---|---|---|
| DS0 | Figma 시안 기준 그림 33장(docs/design/figma-v1) · 로고(public/brand) · 비교 표 틀(docs/design/compare) | **끝남** 2026-12-02 | c27d316d |
| DS1 | 토큰(src/ui/tokens.css) · 부품 12개(src/ui) · `/dev/ui` 전시(개발 전용) · `ui.v2` 스위치(FEATURES.uiV2, 모두 false) | **끝남** 2026-12-02 | d6cd524e · 6a2e454a |
| DS2 | 쉬운 말 사전(src/copy/glossary.ts) · 문구 틀(src/copy/plain.ts) · `copy:plain`·`copy:budget`(verify 마지막 두 단계) | **끝남** 2026-12-02 | ea199809 |
| DS3 | 첫 화면부터 한 화면씩 새 디자인으로(스위치 뒤) | 다음 | |
| DS4 | 나머지 화면 + 전체 화면 검사 | | |
| DS5 | `/pro` 기능을 `/list` 지도로 옮기고 메뉴에서 뺌(D387) | | |

## 지금 상태(DS2 끝)

- 기존 화면은 하나도 바뀌지 않았다: 어떤 화면도 src/ui·src/copy를 import하지 않음(tests/ds1/guard), 첫 화면 JS 내용 = A13d 끝(`size:compare`, 102.3KB).
- 부품·토큰 스타일은 `[data-ui="v2"]` 범위에만 붙는다. 운영 빌드에는 `/dev/ui`·전시 코드가 없다(check:dist).
- 글 검사는 ui.v2가 켜진 화면만 본다 — 지금은 `/dev/ui` 예시 하나(src/copy/v2Screens.tsx).

## DS3 범위(다음 지시문 메모)

- **바꿀 화면(순서 제안)**: 홈 W1(`/` — 첫 방문, D389) → 조건 넣기(`/start` 질문, 시안 app-02a~02d·web-W4) → AI 가져오기(`/import`, app-02e~02g·web-W7) → 지도·목록(`/list`, app-03a~03c·web-W2). 상세(`/complex`)·확인 요청(`/check/new`)·결과(`/report`)는 DS4.
- 화면마다: `FEATURES.uiV2[route] = true` · 최상위 `uiV2Attr` · 문구는 `plain.<화면>` · V2_SCREENS에 등록(copy:plain·copy:budget이 봄) · 비교 표 `docs/design/compare/DS3-<화면>.md`.
- **첫 방문/재방문 분기(D389)**: 조건을 한 번이라도 확인한 사람(store `profile`의 확인된 칸 ≥ 1, 돈 값은 보지 않음)은 `/`에서 `/list`로. 첫 화면 크기 상한(102.8KB)을 넘지 않게 판정은 지금 RootGate 자리에서.
- **3D 이모지 6개**(시안의 집·돈·지도·버스·학교·확인 그림 자리): 홈 세 갈래 카드 3개(내 AI 기억·질문·직접 입력) + 조건 질문 3개(집 종류·예산·통근). 출처·이용 조건을 확인한 그림만 public/brand/emoji/에(DS3에서 고름).
- 로고·파비콘을 index.html에 거는 일(D394).
- 팀원 테스트(H-69)는 12/19까지 끝난 화면만 새 디자인(D388).
