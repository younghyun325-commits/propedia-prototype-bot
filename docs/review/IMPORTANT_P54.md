# P54 단지 카드 "나에게 중요한 것" — 목적 탭·한 줄 요약·규칙 순서

`npm run build:review && npm run review:screens`(또는 `REVIEW_ONLY=p54`)가 찍는다. 캡처는 docs/screens/p54-*.png(git에 넣음).

| 캡처 | 장면 | 결과 |
|---|---|---|
| p54-card-first-home-eunma-1280.png | 은마, 목적 first_home(활용 방식 live, 예산 없음): 요약 7번 · 앞 규칙 loan_limit, reg_land_permit, reg_redevelopment | 통과 |
| p54-card-move-up-eunma-1280.png | 은마, 목적 move_up(활용 방식 live, 예산 없음): 요약 3번 · 앞 규칙 tax_acquisition_count, reg_land_permit, loan_limit | 통과 |
| p54-card-remote-eunma-1280.png | 은마, 목적 remote_investor(활용 방식 jeonse, 예산 없음): 요약 2번 · 앞 규칙 reg_land_permit, tax_acquisition_count, reg_member_transfer | 통과 |
| p54-card-remote-officetel-1280.png | 오피스텔 1곳(OF-1168010100-c672ba7f), 원정 투자자: 앞 규칙 tax_acquisition_count, reg_speculation_area, reg_adjusted_area | 통과 |
| p54-card-green-first-home-1280.png | 초록 단지(OF-1168010100-9cd4006a), 무주택 실수요자: 요약 4번 | 통과 |
| p54-card-unset-1280.png | 목적 unset: 요약 상자 없음·안내 한 줄·기존 순서 | 통과 |
| p54-card-expanded-others-1280.png | 은마 원정 투자자 "기타 규칙 n개" 펼침 | 통과 |
| p54-card-eunma-3up.png | 은마 무주택 실수요자 · 갈아타기 1주택자 · 원정 투자자 인스펙터를 나란히 | 통과 |

## 목적별 요약·앞 규칙

| 장면 | 한 줄 요약 | 처음 펼친 규칙 |
|---|---|---|
| 은마 · first_home | 조건 일부가 맞지 않아요. 아래에서 어떤 조건인지 보세요. 대출 한도 규칙도 확인할 점이에요. | loan_limit → reg_land_permit → reg_redevelopment |
| 은마 · move_up | 갈아타는 동안 집이 두 채가 되는 기간을 먼저 확인하세요. | tax_acquisition_count → reg_land_permit → loan_limit |
| 은마 · remote_investor | 지금 규칙으로는 세를 끼고 사기 어려워요. 예외가 있는지 원문을 확인하세요. | reg_land_permit → tax_acquisition_count → reg_member_transfer |
| 오피스텔 · remote_investor | 조건 일부가 맞지 않아요. 아래에서 어떤 조건인지 보세요. 집 수에 따른 취득세도 확인할 점이에요. | tax_acquisition_count → reg_speculation_area → reg_adjusted_area |
| 초록 오피스텔 · first_home | 내 돈으로 맞아요. 남은 건 규제 조건이에요. | price → loan_limit → band |
| 은마 · unset | (상자 없음) | reg_land_permit → reg_adjusted_area → reg_speculation_area |

캡처 8/8장, 문제 0건.
