# A01 셸·화면 주소·지운 주소 넘기기 — 가로 넘침

`npm run build:review && REVIEW_ONLY=a01 npm run review:screens`. 새 흐름 프리셋 N2c 저장값, 360·390은 `mobile: true` 흉내(기준 기기 폭), 1280은 데스크톱.
가로 넘침 = 문서 폭(`scrollWidth`·`innerWidth` 중 큰 값) > 기기 폭. DS8(D513): 지운 주소(`/pro`·`/pro/*`·`/analyze/…`·`/settings`·`/glossary`·옛 조건 링크·옛 지도 쿼리)는 넘어간 주소까지 본다. 캡처는 `/`·`/start`·`/list`만(docs/screens/a01/).

| 주소 | 폭 | 결과 | 잰 값 | 캡처 |
|---|---|---|---|---|
| /?home=1 | 360 | 통과 | 문서 폭 360/360px | docs/screens/a01/start-choice-360.png |
| /start | 360 | 통과 | 문서 폭 360/360px | docs/screens/a01/start-360.png |
| /import | 360 | 통과 | 문서 폭 360/360px | - |
| /profile | 360 | 통과 | 문서 폭 360/360px | - |
| /list | 360 | 통과 | 문서 폭 360/360px | docs/screens/a01/list-360.png |
| /complex/kapt%3AA13583507 | 360 | 통과 | 문서 폭 360/360px | - |
| /check/new | 360 | 통과 | 문서 폭 360/360px | - |
| /report | 360 | 통과 | 문서 폭 360/360px | - |
| /report/demo | 360 | 통과 | 문서 폭 360/360px | - |
| /watch | 360 | 통과 | 문서 폭 360/360px | - |
| /pro | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /list | - |
| /pro?sel=cx%3Akapt%3AA13583507&z=16 | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /list?c=kapt-A13583507 | - |
| /pro#c=2.e30 | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /import#c=2.e30 | - |
| /pro/settings/funding | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /list | - |
| /pro/analyze/favorites | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /list | - |
| /analyze/favorites | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /watch | - |
| /analyze/call-log | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /me | - |
| /analyze/map?bjd=1168010600 | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /list | - |
| /analyze/funding/result | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /profile | - |
| /settings | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /profile | - |
| /glossary | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /list | - |
| /?bjd=1168010600&layers=schools | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /list | - |
| /#c=2.e30 | 360 | 통과 | 문서 폭 360/360px · 넘어간 주소 /import#c=2.e30 | - |
| /?home=1 | 390 | 통과 | 문서 폭 390/390px | docs/screens/a01/start-choice-390.png |
| /start | 390 | 통과 | 문서 폭 390/390px | docs/screens/a01/start-390.png |
| /import | 390 | 통과 | 문서 폭 390/390px | - |
| /profile | 390 | 통과 | 문서 폭 390/390px | - |
| /list | 390 | 통과 | 문서 폭 390/390px | docs/screens/a01/list-390.png |
| /complex/kapt%3AA13583507 | 390 | 통과 | 문서 폭 390/390px | - |
| /check/new | 390 | 통과 | 문서 폭 390/390px | - |
| /report | 390 | 통과 | 문서 폭 390/390px | - |
| /report/demo | 390 | 통과 | 문서 폭 390/390px | - |
| /watch | 390 | 통과 | 문서 폭 390/390px | - |
| /pro | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /list | - |
| /pro?sel=cx%3Akapt%3AA13583507&z=16 | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /list?c=kapt-A13583507 | - |
| /pro#c=2.e30 | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /import#c=2.e30 | - |
| /pro/settings/funding | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /list | - |
| /pro/analyze/favorites | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /list | - |
| /analyze/favorites | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /watch | - |
| /analyze/call-log | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /me | - |
| /analyze/map?bjd=1168010600 | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /list | - |
| /analyze/funding/result | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /profile | - |
| /settings | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /profile | - |
| /glossary | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /list | - |
| /?bjd=1168010600&layers=schools | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /list | - |
| /#c=2.e30 | 390 | 통과 | 문서 폭 390/390px · 넘어간 주소 /import#c=2.e30 | - |
| /?home=1 | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a01/start-choice-1280.png |
| /start | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a01/start-1280.png |
| /import | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /profile | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /list | 1280 | 통과 | 문서 폭 1280/1280px | docs/screens/a01/list-1280.png |
| /complex/kapt%3AA13583507 | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /check/new | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /report | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /report/demo | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /watch | 1280 | 통과 | 문서 폭 1280/1280px | - |
| /pro | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /list | - |
| /pro?sel=cx%3Akapt%3AA13583507&z=16 | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /list?c=kapt-A13583507 | - |
| /pro#c=2.e30 | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /import#c=2.e30 | - |
| /pro/settings/funding | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /list | - |
| /pro/analyze/favorites | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /list | - |
| /analyze/favorites | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /watch | - |
| /analyze/call-log | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /me | - |
| /analyze/map?bjd=1168010600 | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /list | - |
| /analyze/funding/result | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /profile | - |
| /settings | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /profile | - |
| /glossary | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /list | - |
| /?bjd=1168010600&layers=schools | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /list | - |
| /#c=2.e30 | 1280 | 통과 | 문서 폭 1280/1280px · 넘어간 주소 /import#c=2.e30 | - |

장면 69개 · 문제 0건.
