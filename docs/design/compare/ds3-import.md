# DS3-4 AI 대화 가져오기 · 바로 연결 `/import` — 시안 ↔ 구현

구현 캡처: `REVIEW_ONLY=ds3-import npm run review:screens`(npm run build:review 뒤) → `docs/screens/ds3/import-paste-*.png` · `import-understood-*.png` · `import-connect-*.png`(402·1440). 기록 docs/review/DS3_IMPORT.md.

| 시안 이미지 | 구현 스크린샷 |
|---|---|
| ![02e](../figma-v1/app-02e-ai-paste.png) | ![paste](../../screens/ds3/import-paste-402.png) |
| ![02f](../figma-v1/app-02f-ai-result.png) | ![und](../../screens/ds3/import-understood-402.png) |
| ![02g](../figma-v1/app-02g-mcp.png) | ![connect](../../screens/ds3/import-connect-402.png) |
| ![W7](../figma-v1/web-W7-ai-import.png) | ![und-d](../../screens/ds3/import-understood-1440.png) |

| 시안 이미지 | 구현 스크린샷 | 다른 점 | 의도한 차이인가 |
|---|---|---|---|
| `app-02e-ai-paste.png` | `ds3/import-paste-402.png` | 칸에 예시 대화 대신 빈 칸 + "질문 복사"·"붙여 넣기" 작은 버튼 + 더보기 "AI에게 먼저 물어볼 질문이 있어요" | 예 — 엔진은 자유 대화가 아니라 가져오기 질문의 답 묶음(```propedia-profile)·조건 링크를 읽음(옛 엔진 그대로, D410) |
| `app-02e-ai-paste.png` | `ds3/import-paste-402.png` | "붙여 넣은 글은 저장하지 않고 이 기기에서만 읽어요" 한 줄 | 예 — 옛 화면 약속 그대로(원문 비저장·비전송, 시험이 고정) |
| `app-02f-ai-result.png` | `ds3/import-understood-402.png` | 줄: 질문 일곱 개 + 집 종류·평수(시안: 집 종류·예산·평수·자주 가는 곳·학교·입주 시기) | 예 — 질문 정의를 따르고, 추론 규칙이 채우는 칸(집 종류·평수)을 덧붙임(D410) |
| `app-02f-ai-result.png` | `ds3/import-understood-402.png` | '추측' 배지는 추론 규칙(INF)이 채운 값만(예: 아이 있는 부부 → 평수) | 예 — 지시서(사용자가 말하지 않은 값), AI 답에 있던 값은 '추측' 아님(D410) |
| `app-02f-ai-result.png` | `ds3/import-understood-402.png` | 버튼 "입주 시기 고르기" → "못 찾은 것 고르기"(첫 ? 줄로) | 예 — 지시서 문구, '입주'는 쉬운 말 사전 대상 |
| `app-02f-ai-result.png` | `ds3/import-understood-402.png` | 머리 클립보드 이모지 없음 | 예 — 이모지 6개 자리 밖(D397) |
| `app-02g-mcp.png` | `ds3/import-connect-402.png` | 제목 "쓰던 AI 앱에서 바로 찾아요" → 두 탭 공통 제목 "AI와 나눈 대화로 조건을 채워요" | 예 — 지시서(공통 제목 + 탭) |
| `app-02g-mcp.png` | `ds3/import-connect-402.png` | ChatGPT·Claude "✓ 연결됨 / 연결하기" 줄 없음 | 예 — 앱별 연결 상태를 확인할 저장소가 없어 보이지 않음(지시서, D409) |
| `app-02g-mcp.png` | `ds3/import-connect-402.png` | 주소가 실제 연결 주소(사이트 주소 + /api/mcp — 화면 검사에서는 미리보기 주소) | 예 — lib/mcpUrl(하드코딩 없음) |
| `web-W7-ai-import.png` | `ds3/import-understood-1440.png` | 아래 "쓰던 AI 앱에서 바로 찾기" 띠 없음(바로 연결 탭에 있음) | 예 — 지시서(탭 둘), 데스크톱 문장 수 한도 |
