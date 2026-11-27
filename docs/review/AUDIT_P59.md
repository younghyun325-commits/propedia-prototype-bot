# P59 점검 캡처(멀리 보기)

`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p59`)가 찍는다. 캡처는 docs/screens/p59/(git에 넣음). 장면: 시나리오 1 + 보유 자산 25억, 1280×800, 대치동 범위. 대출 끔 = 가격 기준 25억 고정(D115).

| 캡처 | 장면 | 결과 |
|---|---|---|
| p59/p59-far-z12-noloan-1280.png | 대치동 줌 12 · 대출 더해 보기 끔: 유리 상자 8 · 핀 {"yellow":2} | 통과 |
| p59/p59-far-z12-loan-1280.png | 대치동 줌 12 · 대출 더해 보기 켬: 유리 상자 6 · 핀 {"yellow":4} | 통과 |
| p59/p59-far-z12-loan-gray-1280.png | 같은 화면 흑백(지도 캔버스 grayscale(1)) | 통과 |
| p59/p59-far-z13-noloan-1280.png | 대치동 줌 13 · 대출 더해 보기 끔: 유리 상자 11 · 핀 {"green":4,"yellow":9} | 통과 |
| p59/p59-far-z13-loan-1280.png | 대치동 줌 13 · 대출 더해 보기 켬: 유리 상자 12 · 핀 {"green":4,"yellow":12,"blue":1} | 통과 |
| p59/p59-far-z13-loan-gray-1280.png | 같은 화면 흑백(지도 캔버스 grayscale(1)) | 통과 |
| p59/p59-far-z14-noloan-1280.png | 대치동 줌 14 · 대출 더해 보기 끔: 유리 상자 3 · 핀 {"yellow":19,"green":2} | 통과 |
| p59/p59-far-z14-loan-1280.png | 대치동 줌 14 · 대출 더해 보기 켬: 유리 상자 3 · 핀 {"yellow":20,"green":2,"blue":3} | 통과 |
| p59/p59-far-z14-loan-gray-1280.png | 같은 화면 흑백(지도 캔버스 grayscale(1)) | 통과 |
| p59/p59-far-z15-noloan-1280.png | 대치동 줌 15 · 대출 더해 보기 끔: 유리 상자 0 · 핀 {"red":3,"gray":3} | 통과 |
| p59/p59-far-z15-loan-1280.png | 대치동 줌 15 · 대출 더해 보기 켬: 유리 상자 0 · 핀 {"red":3,"gray":3} | 통과 |
| p59/p59-far-z15-loan-gray-1280.png | 같은 화면 흑백(지도 캔버스 grayscale(1)) | 통과 |
| p59/p59-exception-dongtab-z12-1280.png | '동별' 탭 빨강 묶음에서 누른 단지(kapt:A13528105) → 줌 12: 고른 단지 핀이 보임 | 통과 |
| p59/p59-exception-search-z12-1280.png | 검색(Ctrl K → 은마 → 지도에서 보기)으로 고른 은마(빨강) → 줌 12: 보임 | 통과 |

캡처 14장 · 문제 0건.
