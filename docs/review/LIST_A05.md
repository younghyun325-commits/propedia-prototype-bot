# A05 `/list` 리스트 화면 — 프리셋 장면

`npm run build:review && REVIEW_ONLY=a05 npm run review:screens`(전체 검사에 포함). 프리셋 N1c~N4c는 모든 칸 확인됨 판(scripts/review/intakePreset — 앱 store 저장 함수로 만든 값), 빈 상태는 프로필 없음.
360·390은 `mobile: true` 흉내(기준 기기 폭), 1280은 데스크톱. 검사: 준비 표시·가로 넘침·하단 탭 44px·쓰면 안 되는 말(도보·걸어서·점수·순위·추천·NaN·undefined).

| 장면 | 폭 | 결과 | 잰 값 | 캡처 |
|---|---|---|---|---|
| empty | 360 | 통과 | 문서 폭 360/360px · 카드 10 · 빠진 줄 0 |  |
| N1c-apt-list | 360 | 통과 | 문서 폭 360/360px · 카드 10 · 빠진 줄 0 |  |
| N1c-apt-excluded | 360 | 통과 | 문서 폭 360/360px · 카드 0 · 빠진 줄 20 |  |
| N1c-officetel-list | 360 | 통과 | 문서 폭 360/360px · 카드 10 · 빠진 줄 0 |  |
| N1c-officetel-excluded | 360 | 통과 | 문서 폭 360/360px · 카드 0 · 빠진 줄 5 |  |
| N2c-apt-list | 360 | 통과 | 문서 폭 360/360px · 카드 10 · 빠진 줄 0 |  |
| N2c-apt-excluded | 360 | 통과 | 문서 폭 360/360px · 카드 0 · 빠진 줄 20 |  |
| N2c-officetel-list | 360 | 통과 | 문서 폭 360/360px · 카드 10 · 빠진 줄 0 |  |
| N2c-officetel-excluded | 360 | 통과 | 문서 폭 360/360px · 카드 0 · 빠진 줄 3 |  |
| N3c-apt-list | 360 | 통과 | 문서 폭 360/360px · 카드 10 · 빠진 줄 0 |  |
| N3c-apt-excluded | 360 | 통과 | 문서 폭 360/360px · 카드 0 · 빠진 줄 20 |  |
| N3c-officetel-list | 360 | 통과 | 문서 폭 360/360px · 카드 10 · 빠진 줄 0 |  |
| N3c-officetel-excluded | 360 | 통과 | 문서 폭 360/360px · 카드 0 · 빠진 줄 20 |  |
| N4c-apt-list | 360 | 통과 | 문서 폭 360/360px · 카드 0 · 빠진 줄 0 |  |
| N4c-apt-excluded | 360 | 통과 | 문서 폭 360/360px · 카드 0 · 빠진 줄 20 |  |
| N4c-officetel-list | 360 | 통과 | 문서 폭 360/360px · 카드 10 · 빠진 줄 0 |  |
| N4c-officetel-excluded | 360 | 통과 | 문서 폭 360/360px · 카드 0 · 빠진 줄 20 |  |
| empty | 390 | 통과 | 문서 폭 390/390px · 카드 10 · 빠진 줄 0 | docs/screens/a05/empty-390.png |
| N1c-apt-list | 390 | 통과 | 문서 폭 390/390px · 카드 10 · 빠진 줄 0 |  |
| N1c-apt-excluded | 390 | 통과 | 문서 폭 390/390px · 카드 0 · 빠진 줄 20 |  |
| N1c-officetel-list | 390 | 통과 | 문서 폭 390/390px · 카드 10 · 빠진 줄 0 |  |
| N1c-officetel-excluded | 390 | 통과 | 문서 폭 390/390px · 카드 0 · 빠진 줄 5 |  |
| N2c-apt-list | 390 | 통과 | 문서 폭 390/390px · 카드 10 · 빠진 줄 0 | docs/screens/a05/N2c-apt-list-390.png |
| N2c-apt-excluded | 390 | 통과 | 문서 폭 390/390px · 카드 0 · 빠진 줄 20 |  |
| N2c-officetel-list | 390 | 통과 | 문서 폭 390/390px · 카드 10 · 빠진 줄 0 |  |
| N2c-officetel-excluded | 390 | 통과 | 문서 폭 390/390px · 카드 0 · 빠진 줄 3 |  |
| N3c-apt-list | 390 | 통과 | 문서 폭 390/390px · 카드 10 · 빠진 줄 0 |  |
| N3c-apt-excluded | 390 | 통과 | 문서 폭 390/390px · 카드 0 · 빠진 줄 20 |  |
| N3c-officetel-list | 390 | 통과 | 문서 폭 390/390px · 카드 10 · 빠진 줄 0 | docs/screens/a05/N3c-officetel-list-390.png |
| N3c-officetel-excluded | 390 | 통과 | 문서 폭 390/390px · 카드 0 · 빠진 줄 20 |  |
| N4c-apt-list | 390 | 통과 | 문서 폭 390/390px · 카드 0 · 빠진 줄 0 |  |
| N4c-apt-excluded | 390 | 통과 | 문서 폭 390/390px · 카드 0 · 빠진 줄 20 | docs/screens/a05/N4c-apt-excluded-390.png |
| N4c-officetel-list | 390 | 통과 | 문서 폭 390/390px · 카드 10 · 빠진 줄 0 |  |
| N4c-officetel-excluded | 390 | 통과 | 문서 폭 390/390px · 카드 0 · 빠진 줄 20 |  |
| cart-sheet | 390 | 통과 | 문서 폭 390/390px · 카드 10 · 빠진 줄 0 | docs/screens/a05/cart-sheet-390.png |
| empty | 1280 | 통과 | 문서 폭 1280/1280px · 카드 10 · 빠진 줄 0 |  |
| N1c-apt-list | 1280 | 통과 | 문서 폭 1280/1280px · 카드 10 · 빠진 줄 0 |  |
| N1c-apt-excluded | 1280 | 통과 | 문서 폭 1280/1280px · 카드 0 · 빠진 줄 20 |  |
| N1c-officetel-list | 1280 | 통과 | 문서 폭 1280/1280px · 카드 10 · 빠진 줄 0 |  |
| N1c-officetel-excluded | 1280 | 통과 | 문서 폭 1280/1280px · 카드 0 · 빠진 줄 5 |  |
| N2c-apt-list | 1280 | 통과 | 문서 폭 1280/1280px · 카드 10 · 빠진 줄 0 | docs/screens/a05/N2c-apt-list-1280.png |
| N2c-apt-excluded | 1280 | 통과 | 문서 폭 1280/1280px · 카드 0 · 빠진 줄 20 |  |
| N2c-officetel-list | 1280 | 통과 | 문서 폭 1280/1280px · 카드 10 · 빠진 줄 0 |  |
| N2c-officetel-excluded | 1280 | 통과 | 문서 폭 1280/1280px · 카드 0 · 빠진 줄 3 |  |
| N3c-apt-list | 1280 | 통과 | 문서 폭 1280/1280px · 카드 10 · 빠진 줄 0 |  |
| N3c-apt-excluded | 1280 | 통과 | 문서 폭 1280/1280px · 카드 0 · 빠진 줄 20 |  |
| N3c-officetel-list | 1280 | 통과 | 문서 폭 1280/1280px · 카드 10 · 빠진 줄 0 |  |
| N3c-officetel-excluded | 1280 | 통과 | 문서 폭 1280/1280px · 카드 0 · 빠진 줄 20 |  |
| N4c-apt-list | 1280 | 통과 | 문서 폭 1280/1280px · 카드 0 · 빠진 줄 0 |  |
| N4c-apt-excluded | 1280 | 통과 | 문서 폭 1280/1280px · 카드 0 · 빠진 줄 20 |  |
| N4c-officetel-list | 1280 | 통과 | 문서 폭 1280/1280px · 카드 10 · 빠진 줄 0 |  |
| N4c-officetel-excluded | 1280 | 통과 | 문서 폭 1280/1280px · 카드 0 · 빠진 줄 20 |  |

장면 52개 · 문제 0건.
