# `/pro` 지우기 계획 (DS11 T4, D582 — 준비만, 지우지 않음)

**이 문서는 계획이에요. 실제로 지우는 일은 영현 님이 대화창에 "DS11 /pro 삭제 승인"이라고 붙여 넣었을 때만 해요.**
기준 커밋: DS11 T3 뒤(운영 7d23474 + DS11). 2026-12-04 조사.

## 1. 무엇이 `/pro` 코드인가 — 셈 방법

- esbuild로 import를 따라가 두 묶음을 만들어 견줬어요(스크립트는 임시 폴더에서만 — 저장소에 넣지 않음).
  - **남겨야 하는 것** = 새 앱 입구(`src/main.tsx`, 단 `/pro` 표 `proRoutes`·`proLazyScreens`는 끊고) + MCP 입구(`src/mcp/entry.ts`) + 서버 함수(`api/*.ts`) + 모든 `scripts/` 입구(자료 만들기·검사 도구)에서 닿는 파일.
  - **`/pro` 쪽** = `src/proRoutes.tsx`·`src/router.tsx`에서 닿는 파일.
  - **지울 것** = `/pro` 쪽 − 남겨야 하는 것 = **83개 파일 · 16,526줄**.
- **안 B(더 넓게)**: 개발 전용 화면(`src/pages/dev/` 13개 — `/dev/map`이 옛 지도 대시보드 S13MapPage를 그대로 씀)도 `/pro` 쪽으로 세면 **315개 · 48,028줄**(옛 지도 대시보드 `src/features/map/` 120개 포함).
  지금은 `/dev/map` 같은 개발 화면이 옛 지도를 살려 두고 있어 안 A(83개)만 지우면 옛 지도 코드 대부분이 남아요. 단 `/dev/ui`(부품 전시 — 화면 검사 ds1-ui)·`/dev/ops-call`은 새 화면 도구라 안 B로 갈 때도 남겨야 해요 → **지울 때 개발 화면을 하나씩 골라 정함**(영현 님 승인 범위).
- 그 밖에 어디서도 닿지 않는 파일 43개(대부분 `src/` 안 옛 단위 시험 `*.test.ts`·가상 자료)는 이번 계획 밖(따로 정리).

## 2. 지울 파일 (83개 · 16,526줄)

| 자리 | 파일 | 줄 |
|---|---:|---:|
| src/pages/analyze(S01~S17 화면·질문 3개·자금 구성) | 24 | 9,885 |
| src/components(옛 셸·상단 바·사이드바·요약 패널·검색 창 등 24개) | 24 | 2,375 |
| src/components/conditions(옛 조건 패널·팝업·AI 시트·연결 코드 탭 등) | 10 | 2,191 |
| src/lib(옛 요약·열 선택·자금 보조 등) | 11 | 1,048 |
| src/pages/settings · src/pages/dashboard · src/pages/NotFoundPage | 3 | 560 |
| src/store(example·searchDialog·validation) | 3 | 163 |
| src/proRoutes.tsx · src/proLazyScreens.tsx · src/router.tsx(테스트용 합친 표) | 3 | 180 |
| src/components/fit · src/components/age · src/config/stepInfo · src/data/loadTypeLenses · src/app/routes/ProShell | 5 | 124 |

`src/router.tsx`는 지우지 않고 **새 셸 표만** 돌려주게 바꿔요(아래 시험 16개가 이것을 씀).

## 3. 새 화면이 `/pro` 코드를 가져오는 곳 — **0곳**

- 위 83개 중 새 앱·MCP·서버·스크립트가 가져오는 파일은 없어요(셈 정의상 0 — 시험 tests/ds11/t4-pro-deps가 고정).
- 다만 **옛 폴더에 있는 공용 파일**은 새 화면도 써서 남아요(지우지 않음): `src/features/map/` 144개(새 목록 지도·3D·미래 건물·WMS·영역 경계 — DS9·DS10에서 새 화면이 다시 씀),
  `src/components/` 중 RouteError·RecoveryNotice·Icons·RuleMark·NumMark·Disclaimer·form/ChipGroup. 위치만 옛 폴더라 **옮기지 않았어요**(③ 코드 적음 — D582). 옮기는 것은 지운 뒤 따로 해도 돼요.

## 4. 지울 때 같이 할 일

0. 알려진 연결 3곳을 같이 고침(새 화면은 거치지 않음 — 시험 고정): `src/appRouter.tsx`의 늦은 `/pro` 표, `src/lazyScreens.tsx` `preloadAllScreens`(시험 setup용)의 `/pro` 목록 미리 받기 한 줄,
   `src/components/usePrefetchScreen.ts`(`/pro` 화면·옛 지도 S13만 씀 — 같이 지움), 아무도 안 쓰는 `src/pages/analyze/index.ts`.
1. 옛 주소 넘기기 표(`src/app/routes/legacyRedirects.ts`의 `LEGACY_REDIRECTS`)는 지금 `/pro` 묶음 안에서 붙어요 → 새 셸 표(src/baseRoutes.tsx)로 옮기고 `/pro`·`/pro/*` → `/list`(DS8 D513과 같은 규칙).
2. `src/appRouter.tsx`의 `/pro` 표 늦게 붙이기(patchRoutesOnNavigation)를 지움.
3. 시험: `/pro` 화면 시험 **81개 파일 · 14,608줄**(tests/p*·s06·s10-s11·s12·layout·flow-integration·data-failure·store-corruption 등)을 지우거나 규칙 시험만 새 화면 쪽으로 옮김.
   새 흐름 시험 16개(tests/ds1·ds3·ds4·ds6·ds7·ds9·pivot·listup·app)는 `src/router.tsx`만 쓰므로 그대로 둠(ds9/pro-lazy-routes는 `/pro` → `/list` 넘김 확인으로 바꿈).
4. 화면 검사(review:screens) `/pro` 절과 check:deploy 4번(`/pro` 200)을 "`/pro` → `/list`"로.
5. 끝나면 verify · smoke:server · mcp:smoke · check:deploy, 빠른 확인(지도·목록·상세 360·1280).

## 5. 크기

- `/`(첫 화면)는 **바뀌지 않아요** — `/pro` 표는 이미 처음 그 주소를 열 때만 받는 지연 묶음(D526)이라 첫 화면 묶음에 없어요.
- 줄어드는 것은 `/pro`를 열 때 받는 지연 묶음들뿐: `/pro` 전용 묶음(안 A 83개 파일만 든 묶음) **44개 · gzip 약 128KB**가 dist에서 빠져요(그 밖에 `/pro` 파일이 섞인 공용 묶음 5개는 조금 작아짐). 안 B면 옛 지도 묶음까지 더 줄어요(지울 때 `size:report`로 다시 잼).

## 6. MCP 서버 묶음(`api/_lib/mcpBundle.js`)

- `/pro` 코드에 기대지 않아요. 묶음 안 `src/features/map/` 파일은 future/ids·model·cardModel 3개(공용 — 남김). 지워도 bundleVersion은 바뀌지 않을 것으로 봐요(묶음 입력이 그대로).

## 7. 되돌리기

- 지우기 직전 태그 `pre-pro-delete`(그때 만들고 push), 전에 있던 태그 `pre-ds8-pro-removal`(DS8 지우기 전), `review-full-ds10`(DS10 전체 화면 확인 끝).
- 되돌리기 = 그 태그의 파일을 새 커밋으로 되살림(기록 다시 쓰기 없음).
