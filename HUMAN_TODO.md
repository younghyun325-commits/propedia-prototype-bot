# HUMAN_TODO — 사람이 해야 할 일

## 1. 규칙 원문 대조 (verified: false인 14개)

원문을 확인한 뒤 `data-src/rules.yaml`에서 값·`source_url`·`checked_on`을 고치고 `verified: true`로 바꾼다.
값이 원문과 다르면 고친 값으로 넣는다. 방법은 README.md 참고.

### 10·15 주택시장 안정화 대책 보도자료로 대조

| rule_key                  | 지금 값                                       | 확인할 것                                                                        |
| ------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------- |
| ltv.regulated.no_home     | 40%                                           | 규제지역 무주택·처분조건부 LTV                                                   |
| ltv.regulated.first_buyer | 70%                                           | 규제지역 생애최초 LTV                                                            |
| ltv.regulated.multi_home  | 구입 목적 주담대 제한                         | 1주택 이상 유지 시 제한 범위                                                     |
| ltv.capital_nonregulated  | 값 없음                                       | 수도권 비규제지역 LTV                                                            |
| ltv.non_capital           | 값 없음                                       | 비수도권 LTV                                                                     |
| cap.price_band            | 15억 이하 6억 · 25억 이하 4억 · 25억 초과 2억 | 가격 구간·한도, 경계 "이하" 포함 여부, 적용 지역(수도권 전체인지 규제지역만인지) |
| credit.over_100m          | 1년간 규제지역 주택 구입 제한                 | 신용대출 1억 원 초과 기준과 제한 기간                                            |
| region.regulated          | 서울(11) 전체, 경기 목록 비어 있음            | 경기 규제지역 시군구 목록과 코드(`sgg_extra`)                                    |

효력 시작일(2025-10-16)도 원문으로 확인한다.

### 금융위원회 DSR·스트레스 DSR 자료로 대조

| rule_key                    | 지금 값 | 확인할 것                                  |
| --------------------------- | ------- | ------------------------------------------ |
| dsr.cap.tier1               | 40%     | 1금융권 DSR 한도                           |
| dsr.cap.tier2               | 50%     | 2금융권 DSR 한도                           |
| dsr.stress.capital_variable | +3.0%p  | 수도권·규제지역 변동금리 스트레스 가산금리 |
| dsr.stress.factor.mixed     | 값 없음 | 혼합형 적용 비율                           |
| dsr.stress.factor.periodic  | 값 없음 | 주기형 적용 비율                           |
| credit.income_multiple      | 값 없음 | 1금융권 신용대출 연소득 대비 한도          |

이 6개의 `effective_from`(2025-10-16)은 원문 확인 전 임시값이다. 실제 시행일로 고친다.

## 2. 저장소·배포 (사람이 함)

- [ ] GitHub 저장소 생성 후 `git remote add origin ...`, `git push -u origin main`
- [ ] Vercel 새 프로젝트 연결 (Framework: Vite, Build: `npm run build`, Output: `dist`)
  - SPA 경로를 위한 rewrite는 `vercel.json`에 들어 있다.

## 3. 그 밖에

- [ ] S11 목업이 없다. P7 전에 S11 목업을 준비하거나 S10 디자인을 따를지 정한다.
- [ ] 화면 이전·다음 순서: 지금은 지시대로 표 순서(S03 → S04 → S05 …)다. 실제 흐름(대출 선택 여부에 따른 분기)은 P4에서 정한다.
- [ ] `npm audit`에 개발 도구(eslint 계열 의존성 minimatch) moderate 경고가 있다. 런타임 번들과 무관하며, eslint 쪽 업데이트가 나오면 올린다.
