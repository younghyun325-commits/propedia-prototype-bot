# 새 직접 고르기 `/profile`(DS3-5)

`npm run build:review` 뒤 `REVIEW_ONLY=ds3-profile npm run review:screens`. 장면 표 scripts/review/ds3Scenes.ts, 폭 402·1440(900 미만은 모바일 흉내). 캡처 docs/screens/ds3/(전체 높이).

| 장면 | 폭 | 결과 | 잰 값 |
|---|---|---|---|
| profile-empty | 402 | 통과 | 주소 /profile · 문서 폭 402/402px · 그림 1/1 · 처음 보이는 글 83자 · 글 검사 화면 1개 |
| profile-empty | 1440 | 통과 | 주소 /profile · 문서 폭 1440/1440px · 그림 1/1 · 처음 보이는 글 82자 · 글 검사 화면 1개 |
| profile-n1c-area | 402 | 통과 | 주소 /profile · 문서 폭 402/402px · 그림 1/1 · 처음 보이는 글 103자 · 글 검사 화면 1개 |
| profile-n1c-area | 1440 | 통과 | 주소 /profile · 문서 폭 1440/1440px · 그림 1/1 · 처음 보이는 글 122자 · 글 검사 화면 1개 |
| profile-must | 402 | 통과 | 주소 /profile · 문서 폭 402/402px · 그림 1/1 · 처음 보이는 글 102자 · 글 검사 화면 1개 |
| profile-must | 1440 | 통과 | 주소 /profile · 문서 폭 1440/1440px · 그림 1/1 · 처음 보이는 글 101자 · 글 검사 화면 1개 |
