# P53 목적 고르기 — 첫 방문 목적 단계·칩·팝오버·파랑 안내·목적 링크

`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p53`)가 찍는다. 캡처는 docs/screens/p53-*.png(git에 넣음).

| 캡처 | 장면 | 결과 |
|---|---|---|
| p53-first-visit-purpose-1280.png | 저장값 없는 첫 방문, 1단계 "어떤 목적으로 보세요?"(아무것도 안 고름, [다음] 꺼짐) | 통과 |
| p53-first-visit-purpose-selected-1280.png | "원정 투자자"를 고른 상태(테두리 2px + 체크, [다음] 켜짐) | 통과 |
| p53-first-visit-budget-1280.png | 2단계 예산(P46 팝업 그대로): "집 사는 데 쓸 수 있는 돈(보유 자산 합계)은 얼마쯤인가요?" | 통과 |
| p53-first-visit-purpose-390.png | 390px 폭: 카드 4개 세로, [다음]은 아래에 고정 | 통과 |
| p53-purpose-chip-1280.png | 내 조건 패널 맨 위 칩: "내 목적: 원정 투자자 ✎" | 통과 |
| p53-purpose-popover-1280.png | 칩 팝오버(카드 4개, 지금 목적 골라져 있음) | 통과 |
| p53-blue-note-1280.png | 투자 경로(원정 투자자·전세 놓기)의 파랑 안내 한 줄: "투자 목적 경로에서는 '대출을 더하면 맞아요'(파랑) 판정을 하지 않아요. 대출 규칙이 실거주를 기준으로 되어 있어서예요." | 통과 |
| p53-share-link-purpose-1280.png | purpose=move_up 링크로 첫 방문: `/import`에 링크가 채워지고 [읽기] 뒤 목적이 "갈아타기 1주택자"로 저장됨 | 통과 |

캡처 8/8장, 문제 0건.
