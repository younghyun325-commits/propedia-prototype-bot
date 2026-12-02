# DS3-1 홈 `/` — 시안 ↔ 구현

구현 캡처: `REVIEW_ONLY=ds3-home npm run review:screens`(npm run build:review 뒤) → `docs/screens/ds3/home-first-402.png` · `home-first-1440.png`(전체 높이). 화면 검사 기록 docs/review/DS3_HOME.md.

| 시안 이미지 | 구현 스크린샷 |
|---|---|
| ![app-01](../figma-v1/app-01-home.png) | ![402](../../screens/ds3/home-first-402.png) |
| ![W1](../figma-v1/web-W1-home.png) | ![1440](../../screens/ds3/home-first-1440.png) |

| 시안 이미지 | 구현 스크린샷 | 다른 점 | 의도한 차이인가 |
|---|---|---|---|
| `app-01-home.png` | `ds3/home-first-402.png` | 제목: 시안 "강남에서 나에게 맞는 / 아파트를 찾아드려요" → 지시 문구 "조건만 말하면 / 강남 아파트를 찾아드려요"(첫 줄 파랑) | 예 — 지시서 문구(plain.home.title) |
| `app-01-home.png` | `ds3/home-first-402.png` | 제목 위 집 이모지 없음, 대신 작은 배지 "강남구 아파트 · 오피스텔" | 예 — 지시서 구성(이모지 6개 자리에 홈 머리 그림 없음, D397) |
| `app-01-home.png` | `ds3/home-first-402.png` | 시작 카드 이모지: 시안 집 든 돋보기·클립보드·서류 가방 → Fluent 3D 돋보기·로봇·클립보드 | 예 — 출처가 분명한 MIT 그림만(D397) |
| `app-01-home.png` | `ds3/home-first-402.png` | 카드 아래 "어떻게 도와주나요? 자세히 ⌄" 더보기 한 줄 | 예 — 지시서(모바일은 아래 영역을 더보기 하나로, D401) |
| `app-01-home.png` | `ds3/home-first-402.png` | 탭 바 '찜' 아이콘이 하트 대신 책갈피 | 예 — DS1 부품(MobileTabBar) 그대로, 바꾸면 공용 부품 변경 |
| `web-W1-home.png` | `ds3/home-first-1440.png` | 오른쪽 그림: 지도 캡처 대신 CSS 격자 + 가격 핀 3개 + 예시 카드('예시' 배지) | 예 — 지시서(지도 라이브러리 로드 금지, 시안 그림 오려 쓰지 않음) |
| `web-W1-home.png` | `ds3/home-first-1440.png` | 예시 카드에 단지 이름 대신 "예시 단지", 태그(직선거리·평형) 없음 | 예 — 실제 단지처럼 보이지 않게 |
| `web-W1-home.png` | `ds3/home-first-1440.png` | "시작하는 방법 3가지" 제목 없음(목록 이름표만) | 예 — 데스크톱 보이는 문장 8개 한도(copy:budget) |
| `web-W1-home.png` | `ds3/home-first-1440.png` | 카드 한 줄: "7가지 질문, 3분이면 끝나요" → "3분이면 끝나요", "ChatGPT·Claude 대화를…" → "붙여 넣기만 하면 돼요", 카드 안 "시작하기 →" 없음(카드 전체가 링크) | 예 — 지시서 문구 표 |
| `web-W1-home.png` | `ds3/home-first-1440.png` | 번호 카드 사이 화살표 없음 | 예 — 작은 장식, 좁은 폭에서 줄바꿈 문제 피함(다음 단계에서 넣어도 됨) |
| `web-W1-home.png` | `ds3/home-first-1440.png` | "점수·순위 없이…" → "줄 세우지 않고, 내 조건과 맞는지만 보여줘요" | 예 — 금지어(점수·순위)는 화면 어디에도 못 씀(D400) |
| `web-W1-home.png` | `ds3/home-first-1440.png` | 요금 카드 "요금 자세히" 버튼 없음 | 예 — 요금 화면이 아직 없음(지시서 구성에도 없음) |
| `web-W1-home.png` | `ds3/home-first-1440.png` | 묻는 질문 첫 줄 "추천해 주는 서비스인가요?" → "골라 주는 서비스인가요?", 모두 닫힘 | 예 — 금지어(추천, D400), 지시서(기본 모두 닫힘) |
| `web-W1-home.png` | `ds3/home-first-1440.png` | 푸터 '이용약관'·'개인정보처리방침'이 링크 아님 | 예 — 문서가 아직 없음(D404, 열린 일 H-75) |
