# screens-map — 파일 → 다시 볼 주소 (화면 검사 빠른 모드)

`npm run review:screens:quick`(`--changed --widths 390,1280`)이 이 표로 마지막 전체 검사 커밋 이후 바뀐 파일에 맞는 주소만 연다.
마지막 전체 검사: 이름이 `review-full-`로 시작하는 가장 최근 로컬 태그(전체 검사가 끝난 커밋에 `review-full-<단계>`). 원본은 `scripts/review/quickRoutes.ts` SCREENS_MAP(이 파일은 `npm run review:screens-map`이 만든 글 — 손으로 고치지 않음).
위에서부터 처음 맞는 줄을 쓴다. '전체'는 빠른 모드로 부족한 파일(공용 부품·라우팅·옛 `/pro`) — `review:screens:full`을 돌리고 보고서에 이유를 적는다.

| 파일 경로 앞부분 | 다시 볼 주소 | 까닭 |
|---|---|---|
| `src/app/v2/HomeV2` | `/` | 새 홈(DS3-1) |
| `src/app/v2/homeGate` | `/` | 새 홈 재방문 갈림 |
| `src/app/v2/home/` | `/` | 새 홈(DS13) |
| `src/content/heroCopy` | `/` | 홈 큰 제목 문장(DS13) |
| `src/app/v2/LoginV2` | `/login` | 새 로그인(DS3-2) |
| `src/app/v2/QuestionsV2` | `/start` | 새 질문(DS3-3) |
| `src/app/v2/ImportV2` | `/import` | 새 가져오기(DS3-4) |
| `src/app/v2/ProfileV2` | `/profile` | 새 직접 고르기(DS3-5) |
| `src/app/v2/req/` | `/check/new` `/me` `/report/demo` | 새 확인 요청·결제·내 결과(DS7) |
| `src/app/v2/` | `/` `/start` `/import` `/profile` `/login` | 새 화면 공용(셸 입구·조각·CSS) |
| `src/ui/` | `/` `/start` `/import` `/profile` `/login` | 새 디자인 부품·셸 |
| `src/copy/` | `/` `/start` `/import` `/profile` `/login` | 새 화면 문구 |
| `public/emoji/` | `/` `/start` | 3D 이모지 그림 |
| `src/app/intake/StartChoicePage` | `/` | 시작 화면 |
| `src/app/intake/QuestionsPage` | `/start` | 질문 7개 |
| `src/app/intake/ImportPage` | `/import` | 내 AI 기억 가져오기 |
| `src/app/intake/ProfilePage` | `/profile` | 조건 프로필 |
| `src/app/intake/` | `/start` `/import` `/profile` | 입력 화면 공용 |
| `src/app/listup/` | `/list` | 리스트 |
| `src/app/complex/` | `/complex/kapt-A13583507` `/complex/kapt-A10027985` `/complex/aptseq-11680-4795` `/complex/OF-1168010100-69ae6031` | 단지 상세(표본 4곳) |
| `src/lib/complexAfford` | `/complex/kapt-A13583507` `/complex/kapt-A10027985` `/complex/aptseq-11680-4795` `/complex/OF-1168010100-69ae6031` | 단지 상세 살 수 있나 |
| `src/app/check/` | `/check/new` | 확인 요청 |
| `src/app/report/` | `/report` `/report/demo` | 확인 결과 |
| `src/app/watch/` | `/watch` | 지켜보기 |
| `src/app/shell/conditionChipSummary` | `/` `/start` `/import` `/profile` `/list` `/complex/kapt%3AA13583507` `/check/new` `/report` `/report/demo` `/watch` | '내 조건' 칩 안쪽 글(셸 구조 아님) |
| `src/app/shell/ConditionChip` | `/` `/start` `/import` `/profile` `/list` `/complex/kapt%3AA13583507` `/check/new` `/report` `/report/demo` `/watch` | '내 조건' 칩 안쪽(셸 구조 아님) |
| `src/app/shell/` | 전체 | 새 셸(공용 부품) — 전체 검사 |
| `src/app/routes/` | 전체 | 라우팅 — 전체 검사 |
| `src/app/` | `/` `/start` `/import` `/profile` `/list` `/complex/kapt%3AA13583507` `/check/new` `/report` `/report/demo` `/watch` | 새 흐름 공용(문구 등) |
| `src/domain/intake` | `/start` `/import` `/profile` | 조건 프로필 값 |
| `src/lib/intake` | `/start` `/import` `/profile` | 조건 프로필 값 |
| `src/data/intake/` | `/start` `/import` `/profile` | 구간·목적지 자료 |
| `data-src/import-prompt.md` | `/import` | 가져오기 질문 글 |
| `data-src/profile-bands.yaml` | `/start` `/import` `/profile` | 돈 구간 |
| `data-src/commute-hubs.yaml` | `/start` `/profile` | 통근 목적지 |
| `data-src/inference-rules.yaml` | `/profile` | 추론 근거 글 |
| `src/router.tsx` | 전체 | 라우팅 — 전체 검사 |
| `src/lazyScreens.tsx` | 전체 | 화면 묶음 — 전체 검사 |
| `src/index.css` | 전체 | 공용 CSS — 전체 검사 |
| `tailwind.config.js` | 전체 | 디자인 토큰 — 전체 검사 |
| `src/components/` | 전체 | 공용 부품(셸·`/pro`) — 전체 검사 |
| `src/features/auth/` | `/login` `/auth/callback` `/me` `/ops` | 로그인·내 계정·운영 콘솔 |
| `src/app/ops/` | `/ops` | 운영 콘솔 통화 결과 입력 |
| `src/lib/supabase/` | `/login` `/auth/callback` `/me` | 브라우저 Supabase(로그인 화면들) |
| `src/features/review/` | `/me` `/ops` | 검사 전용 가짜 자료(a13 절) |
| `src/lib/reviewSession.ts` | `/me` `/check/new` | 검사 전용 가짜 세션 스위치 |
| `src/shared/` | `/check/new` | 화면·서버 공유 함수(대본 해시) |
| `src/features/feedback/` | `/me` `/ops` | 의견 보내기·운영 의견 탭 |
| `src/features/pay/` | `/pay/success` `/pay/fail` | 토스 결제위젯(테스트 키만) |
| `src/features/` | 전체 | 옛 `/pro` 지도 — 전체 검사 |
| `src/pages/` | 전체 | 옛 `/pro` 화면 — 전체 검사 |
| `src/config/` | 전체 | 공용 설정 — 전체 검사 |
| `src/store/` | `/` `/start` `/import` `/profile` `/list` `/complex/kapt%3AA13583507` `/check/new` `/report` `/report/demo` `/watch` | 저장(새 흐름 화면이 읽음, `/pro` 화면은 숫자 테스트가 봄) |

표에 없는 파일(엔진·데이터·서버·스크립트·문서)은 화면 검사 없이 `npm run verify`만.
