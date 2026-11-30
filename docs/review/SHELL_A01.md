# A01 새 모바일 셸·빈 화면·`/pro` — 가로 넘침

`npm run build:review && REVIEW_ONLY=a01 npm run review:screens`. 시나리오 1(기준) 저장값, 360·390은 `mobile: true` 흉내(기준 기기 폭), 1280은 데스크톱.
가로 넘침 = 문서 폭(`scrollWidth`·`innerWidth` 중 큰 값) > 기기 폭. 새 셸은 하단 탭 높이 44px 이상도 본다. 캡처는 `/`·`/start`·`/list`·`/pro`만(docs/screens/a01/).

| 주소 | 폭 | 결과 | 잰 값 | 캡처 |
|---|---|---|---|---|
| / | 360 | 통과 | 문서 폭 360/360px | docs/screens/a01/start-choice-360.png |
| /start | 360 | 통과 | 문서 폭 360/360px | docs/screens/a01/start-360.png |
| /import | 360 | 통과 | 문서 폭 360/360px | - |
| /profile | 360 | 통과 | 문서 폭 360/360px · 지금 탭 조건 | - |
| /list | 360 | 통과 | 문서 폭 360/360px · 지금 탭 리스트 | docs/screens/a01/list-360.png |
| /complex/kapt%3AA13583507 | 360 | 통과 | 문서 폭 360/360px | - |
| /check/new | 360 | 통과 | 문서 폭 360/360px | - |
| /report | 360 | 통과 | 문서 폭 360/360px · 지금 탭 확인 결과 | - |
| /report/demo | 360 | 통과 | 문서 폭 360/360px · 지금 탭 확인 결과 | - |
| /watch | 360 | 통과 | 문서 폭 360/360px · 지금 탭 지켜보기 | - |
| /pro | 360 | 통과 | 문서 폭 360/360px | docs/screens/a01/pro-360.png |
| / | 390 | 통과 | 문서 폭 390/390px | docs/screens/a01/start-choice-390.png |
| /start | 390 | 통과 | 문서 폭 390/390px | docs/screens/a01/start-390.png |
| /import | 390 | 통과 | 문서 폭 390/390px | - |
| /profile | 390 | 통과 | 문서 폭 390/390px · 지금 탭 조건 | - |
| /list | 390 | 통과 | 문서 폭 390/390px · 지금 탭 리스트 | docs/screens/a01/list-390.png |
| /complex/kapt%3AA13583507 | 390 | 통과 | 문서 폭 390/390px | - |
| /check/new | 390 | 통과 | 문서 폭 390/390px | - |
| /report | 390 | 통과 | 문서 폭 390/390px · 지금 탭 확인 결과 | - |
| /report/demo | 390 | 통과 | 문서 폭 390/390px · 지금 탭 확인 결과 | - |
| /watch | 390 | 통과 | 문서 폭 390/390px · 지금 탭 지켜보기 | - |
| /pro | 390 | 통과 | 문서 폭 390/390px | docs/screens/a01/pro-390.png |
| / | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a01/start-choice-1280.png |
| /start | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a01/start-1280.png |
| /import | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /profile | 1280 | 통과 | 문서 폭 1280/1280px · 지금 탭 조건 | - |
| /list | 1280 | 통과 | 문서 폭 1280/1280px · 지금 탭 리스트 | docs/screens/a01/list-1280.png |
| /complex/kapt%3AA13583507 | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /check/new | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /report | 1280 | 통과 | 문서 폭 1280/1280px · 지금 탭 확인 결과 | - |
| /report/demo | 1280 | 통과 | 문서 폭 1280/1280px · 지금 탭 확인 결과 | - |
| /watch | 1280 | 통과 | 문서 폭 1280/1280px · 지금 탭 지켜보기 | - |
| /pro | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a01/pro-1280.png |

장면 33개 · 문제 0건.
