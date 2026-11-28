# P59F 배경 타일 실패 화면(D224)

`npm run build:review && REVIEW_ONLY=p59f npm run review:screens`. 실행기가 `/api/map-config`에 검사용 자리표 키를 주고, 브이월드 배경 타일 요청은 보내지 않고 200 text/html로 답한다(2026-11-27 브이월드 점검 때 받은 응답과 같은 모양). 캡처 docs/screens/p59f/.

| 캡처 | 장면 | 결과 |
|---|---|---|
| p59f/p59f-basemap-html-1280.png | 구 전체 · 배경 타일 56장 모두 200 text/html: 안내 1번 · 동 배지 14 | 통과 |
| p59f/p59f-basemap-html-390.png | 구 전체 · 배경 타일 47장 모두 200 text/html: 안내 1번 · 동 배지 14 | 통과 |
| p59f/p59f-basemap-html-card-1280.png | 대치동 · 은마 카드 · 안내 1번 | 통과 |

캡처 3장 · 문제 0건.
