# DS8 준비 — `/pro` 지우기 전에 볼 것 (DS5-5, 2026-12-03)

DS5-5가 끝난 시점(새 화면만으로 `/pro`의 쓸모 있는 기능이 모두 됨 — docs/review/PRO_FEATURE_GAP.md 0절)의 조사. **이 문서는 계획이고, 지우는 일은 DS8에서 한다.**
DS8 일정 12/31~1/8, 팀 테스트 2027-01-11~20(그 전에 main 반영 끝 — CLAUDE.md 맨 위 push 규칙).

## 1. 지울 라우트·파일

| 무엇 | 자리 | 크기(.ts·.tsx 줄 · 파일) | 메모 |
|---|---|---|---|
| `/pro` 대시보드·설정·S14~S17 화면 | src/pages/(analyze·settings·dev 일부) | 16,313줄 · 48 | 라우트는 src/router.tsx `/pro…`, 옛 주소 표 src/app/routes/legacyRedirects.ts |
| 지도 대시보드 | src/features/map/ | 21,982줄 · 160 | **새 화면이 쓰는 2개는 남김**: areas/loader.ts(맞는 단지 경계), map/basemapStatus.ts — 먼저 src/app/v2 아래로 옮긴 뒤 지움 |
| 옛 공용 부품 | src/components/ | 9,626줄 · 95 | 새 화면이 쓰는 것: RecoveryNotice 하나(옮기거나 남김). ProBanner·DashTopBar 등은 지움 |
| A07 옛 상세 | src/app/complex/ | 2,002줄 · 18 | `/complex/:id`는 새 상세로 넘기는 ComplexGate만 남음(D435) |
| A05 옛 리스트 | src/app/listup/ | 1,791줄 · 16 | 새 리스트가 같은 규칙을 따로 들고 있음(ListV2 주석 420줄) — 지우기 전에 프리셋·review:listup이 읽는 곳 확인 |
| 옛 조건 화면 | src/app/intake/ | 1,094줄 · 5 | 새 `/start`·`/import`·`/profile`(uiV2Flags 켬) |
| 옛 셸 껍데기 | src/app/shell/ (HomeShellV1) | 197줄 · 6 | 새 화면이 아닌 주소가 남아 있는지 먼저 |
| 화면별 지연 로드 표 | src/lazyScreens.tsx | 166줄 | S01~S17 |
| 원본 지도 비교용 사본 | vendor/map-origin/ | 11,284줄 · 94 | 빌드·린트·시험에서 이미 빠짐 — 지워도 됨 |
| `/pro` 전용 시험 | tests/p*·tests/smoke-all-* 등 | (DS8에서 셈) | `legacyRoutes`로 그리는 시험 전부. 새 흐름 시험(tests/ds*·tests/pivot·tests/a*)은 남김 |

예상: 앱 코드 약 5만 줄 + 시험 약 400파일 중 절반 안팎. **위험**: ① 새 화면이 옛 파일을 간접으로 가져오는 길(엔진·자료 로더는 남기므로 대부분 안전) ② `/pro` 주소로 오는 MCP 조건 링크(`<사이트>/pro#c=2.…`, domain/conditionLink.ts LINK_PATH) — 링크 목적지를 `/import`로 바꾸려면 **MCP 묶음이 바뀐다** ③ check:dist·화면 검사(review:screens)의 `/pro` 절 정리.

## 2. 합칠 위치 자료(D490 — 채운 점이 새 화면에만)

- 지금: 지도 점이 없던 69곳 중 60곳의 점(필지 도형 중심)은 `data-src/derived/complex-points-filled.json` → 새 흐름 빌드만 합쳐 읽는다(scripts/lib/pointsWithFilled.ts — build:life-near·build:stations-near·build:redev·complex-master center).
  `/pro` 지도·신호등·MCP(src/mcp/data.ts `points: 'gangnam/complex-points.json'`)·complex-station.json은 옛 점(69곳 없음)이라 **새 흐름과 역 가까움 판정이 60곳에서 다르다**.
- DS8에서 할 일: `public/data/gangnam/complex-points.json` 하나로 합침(출처 `area_center` 그대로) → `build:station`(complex-station·complex-transit) 다시 → MCP `get_complex`·`count_matching`의 60곳 결과가 바뀜.
- **MCP 영향**: src/data/complexPoints.ts 점 출처 enum을 넓히면 묶음 원본이 바뀌어 **bundleVersion이 바뀐다** — 그 커밋의 D에 까닭(위치 통일)을 적고, tests/helpers/fitBaseline.ts·MCP 기준값(`MCP_GU_BASELINE`)·mcp:smoke 숫자를 다시 잰다.
  fit-agreement 시험의 "area_center는 /pro 모름" 예외도 지운다.

## 3. H-78(b) — 두 곳에서 읽는 조건 칸

- H-78은 안 (a)로 끝남(D447 — 평수는 `regions.bands`만, 옛 표 기준 칸 `regions.band`는 안 읽음). 남은 안 (b) = `/pro`를 지우면서 합치기 코드를 지우고 새 칸만 읽기.
- 새 화면이 아직 읽는 옛 `/pro` 저장 칸(분석 store `propedia-analysis-v1`, v19):
  | 칸 | 읽는 곳 | DS8 할 일 |
  |---|---|---|
  | `conditionProfile`의 같은 칸 4개(활용·집 종류·평형대·꼭 필요한 조건 — `listing.use`·`listing.assetTypes`·`regions.bands`·`preferences`) | src/lib/intakeStore.ts `useIntakeView`/`currentIntakeView` → domain/intakeProfile `mergeIntakeView`·`sharedFieldsFrom` | 새 칸(`profile`)만 읽게. 확인된 값을 `/pro`에 쓰는 다리(`saveIntake` via 'intake')도 지움 |
  | `conditionProfile` | src/app/shell/ConditionChip.tsx(옛 셸 '내 조건' 칩) | 옛 셸과 함께 지움 |
  | `favorites` | 찜(/watch WatchV2·ListV2) | **남김**(새 화면의 찜 — `/pro` 즐겨찾기와 같은 칸, 키 형식 'complex:<id>' 그대로) |
  | `checkCart`·`checkDraft`·`profile`·`profileHistory`·`purpose` | 새 화면 | 남김 |
- 저장 버전: 칸을 지우면 v19 → v20 옮기기가 필요하다(옛 칸은 지우지 말고 읽지 않기만 하면 버전을 안 올려도 됨 — 보수적 안).

## 4. 그 밖

- `/pro` 띠는 DS5-5에서 "예전 화면이에요 · 새 지도에서 보기 →"(`/list`)로 바뀌었고, 새 화면 묶음에는 `/pro` 링크 글자가 없다(check:dist가 셈, tests/ds5-5/pro-entry).
- 홈 바닥 링크 `/sources`(자료 출처)는 옛 셸 화면으로 열린다 — DS8에서 새 디자인으로 옮기거나 남길지 정함(`/pro` 주소는 아님).
- PRO_FEATURE_GAP 0절의 "다음으로" 22줄은 DS8 범위 밖(자료·규칙 대기). 3D(9~12·47·122)는 DS8 이후 검토.
