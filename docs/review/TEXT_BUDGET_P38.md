# P38 글자 예산(기본 상태)

`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p38`)가 대시보드 1280px·설정 4화면에서 기본 상태(펼치지 않음)로 잰다.
글자 수 = 공백 제외, 데이터 이름(단지·사업·동) 뺀 값. 예산은 src/config/textBudget.ts(DECISIONS D49). "전"은 P37 구조 빌드(VITE_LEGACY_HOME=1)에서 같은 도구로 잰 값(같은 영역의 가장 큰 값).

| 상태 | 영역 | 전 | 후 | 이름 글자 | 항목 수 | 제목 최대 | 요약 최대 |
|---|---|---:|---:|---:|---:|---:|---:|
| 조건 없음·팝업 닫은 뒤 | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 조건 없음·팝업 닫은 뒤 | budget-banner | — | 23 | 0 | 0 | 0 | 21 |
| 조건 없음·팝업 닫은 뒤 | map-controls | 50 | 25 | 0 | 0 | 0 | 0 |
| 조건 없음·팝업 닫은 뒤 | left-panel | 774 | 114 | 43 | 0 | 2 | 0 |
| 조건 없음·팝업 닫은 뒤 | inspector-empty | — | 23 | 0 | 0 | 0 | 0 |
| 조건 있음·빈 인스펙터 | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 조건 있음·빈 인스펙터 | map-controls | 50 | 25 | 0 | 0 | 0 | 0 |
| 조건 있음·빈 인스펙터 | left-panel | 774 | 103 | 9 | 0 | 9 | 2 |
| 조건 있음·빈 인스펙터 | inspector-empty | — | 23 | 0 | 0 | 0 | 0 |
| 레이어 탭 | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 레이어 탭 | map-controls | 50 | 25 | 0 | 0 | 0 | 0 |
| 레이어 탭 | left-panel | 774 | 186 | 0 | 4 | 5 | 0 |
| 레이어 탭 | inspector-empty | — | 23 | 0 | 0 | 0 | 0 |
| 단지 선택(접힌 상태) | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 단지 선택(접힌 상태) | map-controls | 50 | 25 | 0 | 0 | 0 | 0 |
| 단지 선택(접힌 상태) | left-panel | 774 | 103 | 9 | 0 | 9 | 2 |
| 단지 선택(접힌 상태) | interest-flow | — | 147 | 15 | 0 | 8 | 15 |
| 설정 조달 가능한 금액 조회 | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 설정 조달 가능한 금액 조회 | settings-content | — | 43 | 0 | 0 | 8 | 0 |
| 설정 조달 가능한 금액 조회 | settings-content | — | 4486 | 0 | 0 | 9 | 0 |
| 설정 기회비용 비교 | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 설정 기회비용 비교 | settings-content | — | 21 | 0 | 0 | 6 | 0 |
| 설정 기회비용 비교 | settings-content | — | 746 | 0 | 0 | 9 | 0 |
| 설정 화면 설정 | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 설정 화면 설정 | settings-content | — | 7 | 0 | 0 | 4 | 0 |
| 설정 화면 설정 | settings-content | — | 11 | 0 | 0 | 3 | 0 |
| 설정 화면 설정 | settings-content | — | 4 | 0 | 0 | 4 | 0 |
| 설정 화면 설정 | settings-content | — | 9 | 0 | 0 | 5 | 0 |
| 설정 자료 상태 | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 설정 자료 상태 | settings-content | — | 73 | 0 | 0 | 6 | 0 |
| 설정 자료 상태 | settings-content | — | 1697 | 0 | 0 | 4 | 0 |
| 설정 내 AI 연결 | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 설정 내 AI 연결 | settings-content | — | 136 | 29 | 0 | 8 | 0 |
| 설정 내 AI 연결 | settings-content | — | 50 | 0 | 0 | 8 | 0 |
| 사업 선택(가상 예시) | top-regulation | 52 | 12 | 0 | 0 | 0 | 0 |
| 사업 선택(가상 예시) | map-controls | 50 | 25 | 0 | 0 | 0 | 0 |
| 사업 선택(가상 예시) | left-panel | 774 | 135 | 53 | 0 | 9 | 3 |
| 사업 선택(가상 예시) | inspector | 4646 | 145 | 0 | 0 | 7 | 16 |

넘은 곳 없음.
