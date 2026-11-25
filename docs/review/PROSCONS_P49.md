# P49 단지 카드 좋은 점·아쉬운 점·계획대로 되면·내 AI에게 물어보기

`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p49`)가 잰다. 캡처는 docs/screens/review/p49-*.png(git에 넣지 않음).
검사: 은마(시나리오 1 + 역 가까움 꼭) 좋은 점·아쉬운 점 펼침 → [내 AI에게 물어보기] → 계획대로 되면 펼침 × 1280·900 × 글자 3단계 = 6건(1280×1은 계획대로 지어지면 단추까지) + 래미안 레벤투스 이전 단지 기록·사업 없음 2건 + 조건 없음·예산 없음 2건 + 조건 맞춤순 까닭 묶음 1건, 모두 11건.
글자 예산: pros-cons 160자 · plan-outlook 120자 · 단지 카드 inspector-complex 200자(D140) · 흐름 카드 interest-flow 200자(이름·숫자·출처 줄 제외). 복사 글 600자 이내·돈 값 없음.

| 상태 | 폭 | 글자 | 값 | 가로 넘침 | 문제 |
|---|---:|---:|---|---|---|
| 은마 좋은 점·아쉬운 점·계획대로 되면 | 1280 | 1 | pros-cons 146자 · plan-outlook 105자 · 카드 interest-flow 175자 | 없음 | - |
| 은마 좋은 점·아쉬운 점·계획대로 되면 | 1280 | 1.125 | pros-cons 146자 · plan-outlook 105자 · 카드 interest-flow 175자 | 없음 | - |
| 은마 좋은 점·아쉬운 점·계획대로 되면 | 1280 | 1.25 | pros-cons 146자 · plan-outlook 105자 · 카드 interest-flow 175자 | 없음 | - |
| 은마 좋은 점·아쉬운 점·계획대로 되면 | 900 | 1 | pros-cons 146자 · plan-outlook 105자 · 카드 interest-flow 175자 | 없음 | - |
| 은마 좋은 점·아쉬운 점·계획대로 되면 | 900 | 1.125 | pros-cons 146자 · plan-outlook 105자 · 카드 interest-flow 175자 | 없음 | - |
| 은마 좋은 점·아쉬운 점·계획대로 되면 | 900 | 1.25 | pros-cons 146자 · plan-outlook 105자 · 카드 interest-flow 175자 | 없음 | - |
| 레벤투스 이전 단지 기록 | 1280 | 1 | - | 없음 | - |
| 사업 없는 단지(레벤투스): 계획대로 되면 섹션 없음 | 1280 | 1 | - | 없음 | - |
| 조건 없음 안내 | 1280 | 1 | - | 없음 | - |
| 예산 없음 안내 | 1280 | 1 | - | 없음 | - |
| 조건 맞춤순 까닭 묶음 | 1280 | 1 | no_band_trades 240 · no_estimate 79 · no_data 211 | 없음 | - |

## 캡처

| 캡처 | 내용 | 가로 넘침 |
|---|---|---|
| p49-proscons-eunma-1280.png | 은마(시나리오 1 + 역 가까움 꼭) 좋은 점·아쉬운 점 펼침: 줄 pref.station_near, band, price, regulation | 없음 |
| p49-ask-ai-copied-1280.png | [내 AI에게 물어보기] 누른 뒤 "복사했어요. AI 대화창에 붙여 넣으세요."(복사 글 388자, 돈 값 없음) | 없음 |
| p49-plan-outlook-eunma-1280.png | 은마 "계획대로 되면" 펼침: 은마아파트 재건축 · 3/9단계 | 없음 |
| p49-plan-outlook-3d-1280.png | "계획대로 지어지면" 단추를 누른 뒤(plan-3d → 보기 plan · 3d) | 없음 |
| p49-900-x1.25.png | 900px·아주 크게: 은마 좋은 점·아쉬운 점 펼침 | 없음 |
| p49-raemian-leventus-fixed-1280.png | 래미안 레벤투스 '실거래·단지 정보': "이 단지의 원본 지도 실거래 기록이 아직 없어요." + 접힌 줄 "같은 자리의 이전 단지 기록(삼호, 1984년)"(옛 기록은 지우지 않음) | 없음 |
| p49-proscons-no-conditions-1280.png | 조건이 하나도 없을 때: "조건을 넣으면 비교해 드려요 조건 넣기" | 없음 |
| p49-coverage-bottom-groups-1280.png | 시나리오 1 조건 맞춤순 맨 아래 까닭 묶음 no_band_trades 240 · no_estimate 79 · no_data 211(모두 기본 접힘) | 없음 |
