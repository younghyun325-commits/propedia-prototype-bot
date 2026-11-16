# 주가지수 비교 기준 출처와 이용 조건 (P16)

확인일: 2026-11-16. 원자료(월별 값)는 `data-src/manual/indices-raw/`(gitignore)에만 두고, 사이트(public/data/indices.json)에는
계산한 통계(연평균 상승률·최대 하락폭·이동 5년 연평균 범위)와 출처 표기만 내보낸다.

## KOSPI — 사용

| 항목 | 내용 |
| --- | --- |
| 출처 | 한국은행 ECOS 통계표 `901Y014` "1.5.1.2. 주식시장(월,년)"(작성기관 한국거래소), 항목 `1070000` KOSPI_종가, 월(M), 2000-02~ |
| URL | https://ecos.bok.or.kr (Open API StatisticSearch) |
| 확인 방법 | Open API `StatisticTableList`(이름에 주가·KOSPI·환율) → `StatisticItemList 901Y014`. 원본 응답 data-src/raw/ecos/items-indices.json |
| 월 기준 | 월 표 종가 = 그 달 마지막 거래일 종가(2024-12 월 값 2,399.49 = 일 표 `802Y001` `0001000` 2024-12-30 값). 일 표는 쓰지 않음 |
| 이용 조건 | **원문 확인 전.** ECOS 이용약관 페이지(ecos.bok.or.kr/api/#/DevGuide/TermsOfUse)는 자바스크립트 화면이라 본문을 읽지 못했고, 한국은행 저작권정책 주소(bok.or.kr …menuNo=200632)는 404였다. 작성기관이 한국거래소라 재배포 조건이 다를 수 있다 |
| 판단 | 조건을 확인하지 못했으므로 월별 값은 public에 넣지 않는다. 통계와 출처만 내보낸다(HUMAN_TODO H-04) |

## 원/달러 환율 — 받아 두기만 함

| 항목 | 내용 |
| --- | --- |
| 출처 | ECOS `731Y004` "3.1.2.1. 주요국 통화의 대원화환율"(평균환율/기말환율, 한국은행), `0000001` 원/미국달러(매매기준율) × `0000200` 말일자료 |
| 기준 | 지수 월말 값에 맞춰 말일자료(평균자료 `0000100` 아님). 2024-12 말일 1,470 = 일 표 `731Y001` 2024-12-31 값(같은 기관 내부 대조) |
| 쓰임 | S&P500이 비활성이라 원화 환산에 쓰지 않음(indices.json `fx.status: not_used`) |

## S&P500 — 쓰지 않음(자료 출처 확인 중)

1. **ECOS**: 주요국 주가지수 표 `902Y002` "9.1.6.2. 국제 주요국 주가지수"(작성기관 OECD)에 'USA 미국'(2015=100, 1957-01~)이 있지만
   지수 이름이 S&P500이라고 적혀 있지 않다. S&P500이라고 부를 수 없어 쓰지 않는다.
2. **FRED SP500**(https://fred.stlouisfed.org/series/SP500, 2026-11-16 읽음): "Copyrighted: Pre-Approval Required",
   "Reproduction of S&P 500 in any form is prohibited except with the prior written permission of S&P Dow Jones Indices LLC."
   일별 종가 10년치만 제공. → 월별 값 재배포 금지, 계산한 통계도 "in any form"에 걸릴 수 있어 불명확.
3. **FRED 약관**(https://fred.stlouisfed.org/legal/): 저작권 표시 시리즈는 "may only be used for non-commercial educational or personal use",
   제3자 콘텐츠 재배포·저장(cache·archive) 금지, "The Bank cannot give you such permission".
4. **S&P Dow Jones Indices 약관**(spglobal.com/spdji/en/terms-of-use/): HTTP 403으로 읽지 못함.

판단: 재배포·파생 통계 공개 조건을 확인한 출처가 없다. S&P500(원화 환산·달러 기준)은 비활성으로 두고 화면에 "자료 출처 확인 중"을 보인다.
허락 요청 창구는 FRED 페이지에 적힌 index_services@spdji.com(사람이 판단).
