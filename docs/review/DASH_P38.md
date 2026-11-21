# P38 지도 대시보드·설정 캡처

`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p38`)가 찍는다. 캡처는 docs/screens/review/p38-*.png(git에 넣지 않음).
겹침: 늘 떠 있는 요소(지도 버튼 묶음·첫 방문 카드·계획 보기 고지 ↔ 패널·인스펙터·서로)가 겹치면 실패. 팝오버가 잠시 덮는 것은 정보로만 적는다(닫으면 사라짐).

| 캡처 | 내용 | 가로 넘침 | 겹침 | 팝오버가 덮음 |
|---|---|---|---|---|
| p38-dashboard-first-1280.png | 조건 없음: 첫 방문 카드(질문 팝업 자동으로 안 뜸) | 없음 | 없음 | — |
| p38-question-modal-1280.png | [질문으로 채우기] → 지도 위 질문 3개 모달 | 없음 | 없음 | — |
| p38-dashboard-cond-1280.png | 조건 있음: 신호등 핀, 첫 방문 카드 없음 | 없음 | 없음 | — |
| p38-inspector-empty-1280.png | 인스펙터 빈 상태 2줄 | 없음 | 없음 | — |
| p38-layers-1280.png | 레이어 탭: 그룹만, 모두 접힘, 켜진 수 | 없음 | 없음 | — |
| p38-regulation-popover-1280.png | 규제 칩 → 팝오버(긴 문구·출처·기준일) | 없음 | 없음 | 규제 팝오버 아래 지도 버튼 묶음 |
| p38-mycond-popover-1280.png | '내 조건' → P31 칩 바 팝오버 | 없음 | 없음 | 내 조건 팝오버 아래 지도 버튼 묶음 |
| p38-inspector-complex-1280.png | 단지 카드: 머리 + 숫자 3개 + 접힌 섹션 | 없음 | 없음 | — |
| p38-map-controls-inspector-open-1280.png | 인스펙터 열림: 지도 버튼 묶음은 인스펙터 왼쪽 끝 기준 | 없음 | 없음 | — |
| p38-inspector-complex-open-1280.png | "왜 이 색이에요?" 펼침 | 없음 | 없음 | — |
| p38-settings-funding-1280.png | 설정 > 조달 가능한 금액 조회 | 없음 | 없음 | — |
| p38-settings-opportunity-1280.png | 설정 > 기회비용 비교 | 없음 | 없음 | — |
| p38-settings-data-1280.png | 설정 > 자료 상태 | 없음 | 없음 | — |
| p38-dashboard-900-x1.25.png | 900px × 글자 아주 크게: 인스펙터 기본 접힘, 가로 넘침 없음 | 없음 | 없음 | — |
| p38-map-controls-900.png | 900px 지도 버튼 묶음 | 없음 | 없음 | — |
| p38-3d-1280.png | 대시보드에서 3D | 없음 | 없음 | — |
| p38-3d-plan-1280.png | 가상 예시 계획 보기(A-4 구도: 가상 사업 전체 범위에 맞춤) | 없음 | 없음 | — |
| p38-inspector-project-1280.png | 가상 예시 사업 카드(대시보드 레이아웃) | 없음 | 없음 | — |
| p38-real-hanyang7-plan-1280.png | 실제 자료: 한양7차 계획 보기(압구정동, 3D) | 없음 | 없음 | — |
