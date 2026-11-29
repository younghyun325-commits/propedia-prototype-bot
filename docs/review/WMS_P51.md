# P51 공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도)

`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p51`)가 잰다. 캡처는 docs/screens/review/p51-*.png(git에 넣지 않음).
**그림은 가짜다**: (P51R) 브라우저는 같은 출처 그림 전달 함수 /api/wms를 부르는데, 화면 검사 빌드(미리보기)에는 그 함수가 없다. 실행기가 /api/wms 요청을 가로채 레이어마다 다른 가짜 그림으로 답한다 — 브이월드에는 요청하지 않는다.
(P51R) 운영은 FEATURES.wmsLayers true이고, 실제로 켜지는지는 실행 때 시험 그림 1장으로 정한다(docs/review/WMS_P51R.md).
검사: 세 레이어 켬 3건 + 줌 모자람 안내 1건 + 자동 켜기·되돌리기 1건 + 실패·다시 시도 1건 + 레이어 탭 1건, 모두 7건.

| 상태 | 값 | 가로 넘침 | 문제 |
|---|---|---|---|
| ref-zoning 줌 14 | 그림 18장 | 없음 | - |
| ref-district 줌 15 | 그림 24장 | 없음 | - |
| ref-cadastral 줌 17 | 그림 24장 | 없음 | - |
| 지적도 줌 15: 더 확대하면 보여요 | - | 없음 | - |
| 단지 선택 → 자동 켜짐 → Esc 되돌림 | 켬 {"zoning":true,"district":true,"cadastral":true,"seoulplan":false,"uije":false} → 해제 {"zoning":false,"district":false,"cadastral":false} | 없음 | - |
| 실패 → 안내 → 다시 시도 | - | 없음 | - |
| 레이어 탭 WMS 3종 준비됨 | - | 없음 | - |

## 캡처

| 캡처 | 내용 | 가로 넘침 |
|---|---|---|
| p51-zoning-z14-1280.png | ref-zoning 켬(주소 layers=) 줌 14: 그림 요청 18장(가짜 그림), 층 순서 배경 -1 < 이 층 1 < 사업 12, 출처 줄 "국토교통부 브이월드 · 색은 브이월드 지도 그대로예요" | 없음 |
| p51-district-plan-z15-1280.png | ref-district 켬(주소 layers=) 줌 15: 그림 요청 24장(가짜 그림), 층 순서 배경 -1 < 이 층 2 < 사업 12, 출처 줄 "국토교통부 브이월드 · 색은 브이월드 지도 그대로예요" | 없음 |
| p51-cadastral-z17-1280.png | ref-cadastral 켬(주소 layers=) 줌 17: 그림 요청 24장(가짜 그림), 층 순서 배경 -1 < 이 층 3 < 사업 12, 출처 줄 "국토교통부 브이월드 · 색은 브이월드 지도 그대로예요" | 없음 |
| p51-auto-on-1280.png | 은마 선택 → 자동으로 켬: 용도지역 true · 지구단위계획구역 true · 지적도 true(서울플랜+·의제처리구역 false·false) | 없음 |
| p51-failure-row-1280.png | 용도지역 그림만 실패(가짜 오류 응답): 그 줄 "지금 불러올 수 없어요 [다시 시도]"·그 층만 숨김(none), 지구단위계획구역은 그대로(visible) | 없음 |
| p51-layer-tab-1280.png | 레이어 탭 공식 참고 묶음: WMS 3종 켤 수 있음(준비 중 배지 0개), 투명도·"더 확대" 안내·출처 줄 | 없음 |
