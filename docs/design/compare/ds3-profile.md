# DS3-5 직접 고르기 `/profile` — 시안 ↔ 구현

구현 캡처: `REVIEW_ONLY=ds3-profile npm run review:screens`(npm run build:review 뒤) → `docs/screens/ds3/profile-empty-*.png` · `profile-n1c-area-*.png` · `profile-must-*.png`. 기록 docs/review/DS3_PROFILE.md.
전체 높이 캡처라 화면 아래 고정 띠("지금 조건에 맞는 단지 N곳" · "N곳 보기")가 창 높이(874px) 자리에 찍힌다 — 실제 화면에서는 늘 맨 아래.

| 시안 이미지 | 구현 스크린샷 |
|---|---|
| ![02d](../figma-v1/app-02d-direct.png) | ![area](../../screens/ds3/profile-n1c-area-402.png) |

| 시안 이미지 | 구현 스크린샷 | 다른 점 | 의도한 차이인가 |
|---|---|---|---|
| `app-02d-direct.png` | `ds3/profile-n1c-area-402.png` | 줄: 시안 예산·평수·역까지·지은 지·세대수·학교 → 지금 `/profile` 칸(질문 일곱 개 순서 + 집 종류·평수·꼭 필요한 것) | 예 — 지시서(지금 다루는 칸 그대로). 역 가까움·지은 지·세대수·학교는 "꼭 필요한 것" 칩 안 |
| `app-02d-direct.png` | `ds3/profile-n1c-area-402.png` | 평수 칩 10평대·20평대·30평대·40평대 이상(여러 개 고르기) | 예 — 기존 평형대 네 칸(전용면적 기준 areaBand) |
| `app-02d-direct.png` | `ds3/profile-must-402.png` | "꼭 필요한 것" 칩 이름을 쉬운 말로(초품아 → 초등학교 품은 곳, 토지거래허가구역 밖 → 허가 없이 사는 곳 등) | 예 — 쉬운 말 사전·버튼 10자 한도(plain.profile.must) |
| `app-02d-direct.png` | `ds3/profile-n1c-area-402.png` | 펼친 줄 아래 "맞아요"(확인 전 값일 때)·"비우기" 칩 | 예 — 확인 전 값은 거르기에 쓰지 않음(D278), 비우면 '상관없음'(D411) |
| `app-02d-direct.png` | `ds3/profile-n1c-area-402.png` | 추론 칸("오래 걸리는 곳 빼기")은 회색 줄·누를 수 없음 | 예 — 옛 화면처럼 추론으로만 생기는 칸은 고치지 않음 |
| `app-02d-direct.png` | `ds3/profile-empty-402.png` | 위 "‹ 홈" 대신 셸 "‹ 뒤로" | 예 — 흐름 화면 셸 공통 |
