# DS8 보고 — `/pro`·옛 코드 제거 · 위치 자료 하나로 · H-78(b) · 최종 전체 화면 검사 (2026-12-03)

## 0. 맨 위 세 줄

- **끝남**: `/pro`·옛 화면·`ui.v2` 스위치를 지우고(파일 792개 · 약 10만 3천 줄), 옛 주소는 넘기기 표 한 곳으로. 위치 점은 complex-points.json 하나(채운 점 60곳 합침), MCP 링크는 `/import`, 새 화면은 새 조건 칸만 읽음(H-78 닫힘). `/` 첫 화면 92.7 → **82.4KB**, 상한도 새 값 + 10%로 낮춤(90.7KB).
- **남은 것**: 새 화면이 남기는 팀 테스트 이벤트가 6가지뿐(시작·목록·상세·담기 단계 없음 — D519, 이번 범위 밖이라 기록만).
- **영현 님 할 일**: 없음(USER_TODO 6번에 알아 둘 것만). 되돌림 태그 `pre-ds8-pro-removal`이 원격에 있음.

## 1. P0 — 지우기 전

| 항목 | 결과 |
|---|---|
| 되돌림 태그 | `pre-ds8-pro-removal` = 4af9d208(DS5-5 끝), push함 |
| 지운 기능 요약 | docs/review/PRO_REMOVED_SUMMARY.md(커밋 ① 03e46dbf) |
| 원격 | `gh repo view --json visibility` = PRIVATE |

## 2. 지운 것 (D511~D520)

- **화면**: `/pro` 대시보드·지도·인스펙터·설정·S01~S17 분석 화면, 옛 리스트·상세·요청·결과·결제·보고서·로그인 화면, 옛 셸 껍데기(HomeShellV1), `ui.v2` 스위치(uiV2Flags·`?ui=v1`), 개발 확인 화면 11개(남은 것 `/dev/ui`·`/dev/ops-call`).
- **코드·패키지**: 아무도 부르지 않는 src 파일 412개(앱·MCP·서버·스크립트 입구에서 import 그래프로 셈), 자료 로더 7개·React Query 훅, 패키지 7개(@tanstack/react-query · d3-scale · d3-shape · lucide-react · react-map-gl · @types/d3-scale · @types/d3-shape).
- **남긴 것**: src/engine·domain·data·mcp·server·shared·copy(MCP·서버·스크립트·새 화면이 씀), 새 지도가 쓰는 src/features/map 일부(영역 로더·배경 상태·미래 사업 모형 등).
- **시험**: 지운 화면만 그리던 시험 약 265개 파일. 규칙별로 남은 시험 수는 docs/review/DS8_TEST_COVERAGE.md(금지어 35 · 대표자명 · 개인 돈 값 12 + 새 화면 묶음 · H-67 9 · 확인 전 50).
- **화면 검사 절**: `/pro` 절(p28~p632b)·옛 리스트(a05)·p42map을 지우고 a01·a07·a13·ds1-ui·ds 절·quick만(docs/review/DS8_SCREEN_SECTIONS.md). verify는 `review:expected --check`가 빠져 18단계(D518).

## 3. 넘기기 표 (D513 — src/app/routes/legacyRedirects.ts 한 곳)

| 옛 주소 | 새 주소 |
|---|---|
| `/pro`, `/pro/*` | `/list`(지도 선택 `sel=cx:<id>` → `/list?c=<url_id>`) |
| `/complex/:id` | `/list?c=<url_id>&d=1`(새 상세) |
| `/settings…`, `/analyze/conditions·funding·opportunity·required-return` | `/profile` |
| `/analyze/regions·map·agents` | `/list` |
| `/analyze/favorites` | `/watch` |
| `/analyze/call-prep·call-log` | `/me` |
| 조건 링크 `#c=…`·목적 `#purpose=…`가 붙은 주소 | `/import`(해시째 — 적용은 사람이 누를 때) |

화면 검사 a01 절에 넘기기 장면 13개(넘어간 주소·준비 표시·가로 넘침).

## 4. 위치 자료 하나로 (D521·D522)

- `npm run build:points`가 complex-points-filled.json의 60곳(필지 중심, 출처 `area_center`)을 complex-points.json에 합침. MCP·신호등·새 화면·build:station이 같은 파일.
- 역 판정 단지 862 → 922, 2 km 밖 6 → 14. **사실 파일 931개·마스터·생활·2km 안 역은 바이트 그대로**(이미 채운 점을 쓰고 있었음).
- MCP: `get_complex` `point_basis`에 `area_center`, 골든 두 곳이 위치 칸만 바뀜(tests/mcp/golden-ds8, 전 출력 golden/pre-ds8/), count_matching 강남구 0·183·240·290 · 역삼동 0·21·45·53 = 앱(mcp:smoke), bundleVersion **ad629e65e386**.
- 조건 링크 경로 `/pro#c=` → `/import#c=`(LINK_PATH).

## 5. H-78(b) (D523)

- `mergeIntakeView`·`sameSharedValue`·`sharedChanges` 지움. 새 화면(`/profile`·`/list`·`/check/new`·찜)은 store `profile`만 읽는다. 새 칸 값을 옛 조건 프로필에 쓰는 다리도 지움.
- 옛 조건 프로필 같은 칸 4개(활용·집 종류·평수·꼭 필요한 조건)는 **새 칸이 비었을 때만 한 번** 옮김(`copyLegacySharedOnce` — 화면을 처음 그린 뒤·저장 직전).
- 시험(tests/ds8/h78b-store · tests/pivot/intake-profile): 옛 값만 → 옮김 · 새 값 있음 → 그대로(같은 객체) · 둘 다 없음 → 빈 값 · 옮긴 뒤 옛 값이 바뀌어도 안 따라감 · 저장 키·버전 19 그대로. GATES H-78 **닫힘**.

## 6. 크기 (D524 — 상한 = 측정값 + 10%, 최소 1KB, 0.1KB 올림)

| 묶음 | 전(DS5-5 끝, 태그 빌드) | DS8 | 전 상한 → 새 상한 |
|---|---:|---:|---|
| `/` 첫 화면 | 92.7KB(파일 5) | **82.4KB**(파일 4) | 102.8 → **90.7** |
| `/list` 새 화면 묶음 | 42.5 | 19.1 | 60 → 21.1 |
| 상세 + 담기 시트 | 9.3 | 8.8 | 11 → 9.7 |
| 상세 아래쪽 덩어리 | 9.1 | 8.6 | 11 → 9.5 |
| 근처 중개사무소 펼침 | 3.2 | 1.8 | 4 → 2.8 |
| 상세 펼침(가격 흐름·전월세·평수) | 3.6 | 3.6 | 12 → 4.6 |
| `/watch` | 2.8 | 2.8 | 8 → 3.8 |
| `/check/new` 첫 그림 | (새 화면 상한 없었음) | 9.9 | 15 → 10.9 |
| `/check/new` 요청 엔진 지연 | — | 12.9 | 25 → 14.2 |
| `/pay/*` | — | 4.3 | 8 → 5.3 |
| `/me` + 요청 상세 | — | 10.7 | 12 → 11.8 |
| `/report/:id` | — | 3.5 | 10 → 4.5 |
| `/ops` 자기 몫 · 전체 · 합친 | 18.0 · 45.9 · 45.9 | 13.0 · 43.2 · 43.2 | 20·80·140 → 14.3·47.6·47.6 |
| dist JS 전체 | 315파일 · 3,821.7KB · gzip 1,269.0KB | 74파일 · 2,132.1KB · gzip 641.3KB | — |

`/pro` 첫 묶음(전 257.0KB)·옛 화면 묶음(S01~S17 70~230KB)은 없어짐. 첫 화면에는 React·라우터·CSS·셸 자리·넘기기 표만 남아 따로 늦출 것 없음. "전" 열은 태그를 따로 작업 트리에 받아 같은 check:dist로 잼(전 빌드에는 DS7 요청·결제 화면 상한 줄이 아직 없었음).

## 7. 문구 정리 (D525)

- 화면에 보이는 "예전 화면"·"새 지도에서"·"옛"·`/pro` 글 0개(②에서 띠 지움). 지운 화면을 가리키던 마지막 링크 — `/sources` "분석 화면으로 돌아가기" → "처음으로"(`/`).
- 글 검사(copy:plain·copy:budget·copy:sentence)는 새 화면 12개 주소 + 셸 안 자리 화면 두 개(`/report` 목록·없는 주소)를 봄. 밖에 남은 것: `/auth/callback`(세션 필요 — a13/p00-auth-ui 시험)·운영자 `/ops`.
- 문서: CLAUDE.md 작업 규칙·0절, docs/design/PROGRESS.md, docs/pivot/GATES.md·SCHEDULE.md·USER_TODO.md(6번)·TEAM_TEST_GUIDE.md(흐름 한 줄).

## 8. 최종 전체 화면 검사

- `npm run build:review`(새로) → `npm run review:screens:full`: **305단계 · 단계 예외 0 · 검사 실패 0 · 580.6초**, CSP 위반 0, 브이월드 실제 요청 0(바꿔 끼운 필지 응답 2), 토스 실제 요청 0(검사 빌드는 가짜 결제 공급자, 외부 요청 CSP 위반 0), 시간 제한 실패 0.
  절: a01(넘기기 장면 13개 포함 — 예: `/pro?sel=cx:kapt:A13583507` → `/list?c=kapt-A13583507`, `/pro#c=2.e30` → `/import#c=2.e30`) · a07 · a13 · ds3-* · ds4-list · ds5-1~5 · ds6-detail · ds7-request. DS 절은 장면마다 누름 칸 44px·콘솔 오류 0을 본다.
- 첫 실행은 검사 실패 2(DS5-5 `pro-banner` 장면이 지운 `/pro` 띠를 기대) → 장면을 "`/pro` → `/list` 넘김"으로 고치고 옛 띠 캡처 두 장을 지운 뒤 처음부터 다시 돌려 위 결과.
- 빠른 모드 준비 표시도 옛 화면 표식(start-choice·지도 준비) 대신 새 홈·새 리스트 표식으로(조건이 있는 `/`·`/pro`가 `/list`로 넘어가서 실패하던 것).
- 로컬 태그 `review-full-ds8`(이 커밋). 캡처 docs/screens/ds8/(시작·리스트·`/pro` 넘김·`/complex/:id` 넘김·확인 요청·내 결과 × 390·1280).

## 9. 배포 관문 표

| 항목 | 결과 |
|---|---|
| lint | 통과(경고만 — 기존 react-refresh) |
| typecheck(`tsc`) | 통과 |
| test | 390파일 · 3,748개 통과(전 5,970 + 1 건너뜀 — 지운 화면 시험 빠짐, 건너뜀 0) |
| verify | 18단계 모두 통과(131.2초, 부하 1.3코어) |
| smoke:server | 10단계 통과(게이트웨이 12경로 포함) |
| check:functions | 서버 함수 8개(상한 10) |
| mcp:smoke | 통과(④) |
| 저장 버전 | v19 그대로 |
| 첫 화면 | 82.4KB / 90.7 |
| 운영(push 뒤) | `/api/health` build = **9f8bdf3**, `npm run check:deploy` 15개 통과, 헤드리스로 운영 `/pro` → `/list` · `/pro?sel=cx:kapt:A13583507` → `/list?c=kapt-A13583507` · `/complex/kapt-A13583507` → 새 상세(은마) 3장면 실패 0(캡처 docs/screens/prod/quick/, git 제외) |

## 10. 커밋·결정

- 커밋: ① 03e46dbf P0 요약 · ② baa5ed0a `/pro`·옛 화면 지우기 + 넘기기 표 · ③ 11484a62 안 쓰는 파일·패키지 · ④ bb4629ec 위치 하나·MCP `/import` · ⑤ ff38d628 H-78(b) · ⑥ 08b9178b 크기·문구 · ⑦ 문서·검사 결과.
- 결정 D511~D525(DECISIONS.md). 새 관문 없음, H-78 닫힘.
- 편집 규칙: 큰 덩어리 지우기에 지우기만 담은 패치를 한 번 썼고(D515) 그 뒤 모두 편집 도구. 셸 `>>`로 DECISIONS 덧붙이기를 한 번 시도했다가 훅이 막아 편집 도구로(D523 기록).
