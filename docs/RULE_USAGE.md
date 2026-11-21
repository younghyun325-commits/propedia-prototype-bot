# 규칙 사용처 지도 (RULE_USAGE)

`npm run report:rules`가 만든다. 사용하는 엔진 함수는 코드 정적 검색(규칙 id 또는 `dsr.cap.tier${…}` 같은 틀), 값이 보이는 화면은
`tests/rule-badges.test.tsx`가 시나리오 1~4 × S01~S17을 렌더해 그 규칙의 "확인 전·반영 안 됨" 표식이 보인 화면이다(표식이 없으면 그 화면에 그 규칙으로 만든 숫자가 없다).
엔진은 규칙 값을 꺼낼 때마다 trace.rules에 남긴다(src/engine/trace.ts). trace 밖에서 읽던 3곳(afterTaxPct·acqCostRateFromRules·assumptionOf)은 P20에서 사용 기록(ruleSpy)을 더했다.

| 규칙 id | 이름 | 값 | 단위 | verified | 사용하는 엔진 함수 | 값이 보이는 화면 | 보류 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| assumption.credit.dsr_calc | 신규 신용대출 DSR 계산 가정 | {"term_months":60,"rate":0.05,"repay":"annuity"} | assumption | 아니오 | src/engine/fundingMix.ts capOf<br>src/engine/loan.ts creditBody<br>src/lib/fundingModel.ts computeFunding | S07, S09, S10, S11, S12, S13, S14 | - |
| assumption.existing.credit | 기존 신용대출 원리금 추정 가정 | {"term_months":60,"rate":0.06,"repay":"annuity"} | assumption | 아니오 | src/engine/loan.ts existingAnnualDebtService | S03, S05, S07, S08, S09, S10, S11, S12, S13, S14 | - |
| assumption.existing.mortgage | 기존 주택담보대출 원리금 추정 가정 | {"term_months":360,"rate":0.045,"repay":"annuity"} | assumption | 아니오 | src/engine/loan.ts existingAnnualDebtService | - | - |
| assumption.existing.other | 기존 기타 대출 원리금 추정 가정 | {"term_months":36,"rate":0.08,"repay":"annuity"} | assumption | 아니오 | src/engine/loan.ts existingAnnualDebtService | - | - |
| assumption.mortgage.default | 신규 주택담보대출 기본 가정 | {"term_months":360,"rate":0.045,"repay":"annuity"} | assumption | 아니오 | src/lib/fundingModel.ts computeFunding | S08, S09, S10, S11, S12, S13, S14 | - |
| building.floor_height_m | 층고 일반값(높이가 없는 건물의 높이 추정 = 지상층수 × 이 값) | {"m":3} | meters | 아니오 | scripts/buildings/build.ts main<br>src/features/map/three/popup.ts (파일 최상위) | - | - |
| building.rebuild_age_years | 공동주택 재건축 검토 연한(준공부터) | {"years":30} | years | 아니오 | src/engine/age.ts (파일 최상위) | - | - |
| building.remodel_age_years | 공동주택 리모델링 검토 연한(사용승인일부터) | {"years":15} | years | 아니오 | src/engine/age.ts (파일 최상위) | - | - |
| future.floor_height_m | 미래 건물 층고 가정값(고시에 높이가 없을 때만 높이 = 최고 층수 × 이 값) | {"m":3} | meters | 아니오 | (코드에서 직접 읽지 않음) | - | 보류(화면 미연결) |
| cap.price_band | 수도권·규제지역 주택 가격 구간별 최대 한도 | {"bands":[{"max_price_man":150000,"cap_man":60000},{"max_price_man":250000,"cap_man":40000},{"max_price_man":null,"cap_man":20000}]} | man_won | 아니오 | src/engine/loan.ts mortgageBody<br>src/pages/analyze/S06MortgagePage.tsx setM | S06, S08, S09, S10, S11, S12, S13, S14 | - |
| cost.jeonse_guarantee | 전세보증금 반환보증 비용 | null | ratio | 아니오 | src/engine/funding.ts acqCostRateFromRules | - | - |
| cost.purchase_brokerage.rate | 매수 중개보수 요율(상한) | null | ratio | 아니오 | src/engine/funding.ts acqCostRateFromRules<br>src/engine/fundingMix.ts fundingMix<br>src/engine/opportunity.ts opportunityCost | S09, S10, S11, S12 | - |
| cost.sale_brokerage.rate | 매도 중개보수 요율(상한) | null | ratio | 아니오 | src/engine/opportunity.ts opportunityCost | S09, S10, S11, S12 | - |
| credit.income_multiple | 신용대출 연소득 대비 한도 | null | ratio | 아니오 | src/engine/loan.ts creditBody | S07, S09, S10, S11, S12, S13, S14 | - |
| credit.over_100m | 신용대출 합계 1억 원 초과 | {"blocked":true,"message":"대출 후 1년간 규제지역 주택 구입 제한"} | blocked | 아니오 | src/engine/loan.ts creditBody<br>src/pages/analyze/S05CreditPage.tsx setC | S05, S07, S09, S10, S11, S12, S13, S14 | - |
| dsr.cap.tier1 | 1금융권 DSR 한도 | {"ratio":0.4} | ratio | 아니오 | src/engine/fundingMix.ts capOf<br>src/engine/loan.ts headroomBody<br>src/pages/analyze/S03LoanCommonPage.tsx setL<br>src/pages/analyze/S07CreditProductsPage.tsx selectedCard<br>src/pages/analyze/S08MortgageProductsPage.tsx left | S03, S05, S07, S08, S09, S10, S11, S12, S13, S14 | - |
| dsr.cap.tier2 | 2금융권 DSR 한도 | {"ratio":0.5} | ratio | 아니오 | src/engine/fundingMix.ts capOf<br>src/engine/loan.ts headroomBody<br>src/pages/analyze/S03LoanCommonPage.tsx setL<br>src/pages/analyze/S07CreditProductsPage.tsx selectedCard<br>src/pages/analyze/S08MortgageProductsPage.tsx left<br>src/pages/analyze/S09FundingResultPage.tsx S09FundingResultPage | S03, S09 | - |
| dsr.stress.capital_variable | 스트레스 DSR 가산금리(수도권·규제지역, 변동금리) | {"pp":3} | pp | 아니오 | src/engine/loan.ts stressRateOf<br>src/pages/analyze/S08MortgageProductsPage.tsx left<br>src/pages/analyze/S09FundingResultPage.tsx maxCard | S08, S09, S10, S11, S12, S13, S14 | - |
| dsr.stress.factor.fixed | 고정형(전 기간 고정) 스트레스 금리 적용 비율 | null | ratio | 아니오 | src/engine/loan.ts stressRateOf | - | - |
| dsr.stress.factor.mixed | 혼합형 스트레스 금리 적용 비율 | null | ratio | 아니오 | src/engine/loan.ts stressRateOf | - | - |
| dsr.stress.factor.periodic | 주기형 스트레스 금리 적용 비율 | null | ratio | 아니오 | src/engine/loan.ts stressRateOf | - | - |
| dsr.stress.non_capital | 스트레스 DSR 가산금리(비수도권) | null | pp | 아니오 | src/engine/loan.ts stressRateOf<br>src/pages/analyze/S08MortgageProductsPage.tsx left<br>src/pages/analyze/S09FundingResultPage.tsx maxCard | - | - |
| loan.with_tenant_deposit | 전세·월세 보증금이 있는 주택의 담보대출 조건 | null | text | 아니오 | src/engine/funding.ts (파일 최상위)<br>src/engine/funding.ts acqCostRateFromRules | - | - |
| ltv.capital_nonregulated | 수도권 비규제지역 LTV | null | ratio | 아니오 | src/engine/loan.ts ltvRuleKey | - | - |
| ltv.non_capital | 비수도권 LTV | null | ratio | 아니오 | src/engine/loan.ts ltvRuleKey | - | - |
| ltv.non_housing.other | 비규제지역 비주택 담보대출 LTV | null | ratio | 아니오 | src/engine/loan.ts ltvRuleKey | - | - |
| ltv.non_housing.regulated | 규제지역 비주택(오피스텔 등) 담보대출 LTV | null | ratio | 아니오 | src/engine/loan.ts ltvRuleKey | - | - |
| ltv.regulated.first_buyer | 규제지역 생애최초 LTV | {"ratio":0.7} | ratio | 아니오 | src/engine/loan.ts ltvRuleKey<br>src/pages/analyze/S06MortgagePage.tsx (파일 최상위) | - | - |
| ltv.regulated.multi_home | 규제지역 1주택 이상 유지 | {"blocked":true,"message":"구입 목적 주택담보대출 제한"} | blocked | 아니오 | src/engine/loan.ts ltvRuleKey<br>src/pages/analyze/S06MortgagePage.tsx (파일 최상위) | S06, S08, S09, S12, S13, S14 | - |
| ltv.regulated.no_home | 규제지역 무주택·처분조건부 LTV | {"ratio":0.4} | ratio | 아니오 | src/engine/loan.ts ltvRuleKey<br>src/pages/analyze/S06MortgagePage.tsx (파일 최상위)<br>src/pages/analyze/S06MortgagePage.tsx owned | S06, S08, S09, S10, S11, S12, S13, S14 | - |
| officetel.housing_count | 오피스텔 주택 수 산정 | null | text | 아니오 | (코드에서 직접 읽지 않음) | - | 보류(화면 미연결) |
| officetel.jeonse_loan | 오피스텔 임차인 전세대출 가능 여부 | null | text | 아니오 | (코드에서 직접 읽지 않음) | - | 보류(화면 미연결) |
| officetel.loan.ltv | 오피스텔 담보대출 LTV·DSR 적용 기준 | null | ratio | 아니오 | (코드에서 직접 읽지 않음) | - | 보류(화면 미연결) |
| officetel.tax.acquisition.rate | 오피스텔 취득세율 | null | ratio | 아니오 | (코드에서 직접 읽지 않음) | - | 보류(화면 미연결) |
| realization.apt.2026 | 2026 공동주택 공시가격 현실화율 | {"ratio":0.69} | ratio | 아니오 | scripts/estimate/build.ts loadInputs | - | - |
| realization.house.2026 | 2026 단독주택 현실화율 | {"ratio":0.536} | ratio | 아니오 | (코드에서 직접 읽지 않음) | - | 보류(화면 미연결) |
| realization.land.2026 | 2026 토지 현실화율 | {"ratio":0.655} | ratio | 아니오 | (코드에서 직접 읽지 않음) | - | 보류(화면 미연결) |
| housing_count.officetel_residential | 주거용 오피스텔의 주택 수 포함 여부 | null | text | 아니오 | (코드에서 직접 읽지 않음) | - | 보류(화면 미연결) |
| region.regulated | 규제지역 범위 | {"sido":["11"],"sgg_extra":[]} | region_codes | 아니오 | src/pages/analyze/S06MortgagePage.tsx setM | - | - |
| cost.stock.trading | 주식 매매 수수료·환전 비용 | null | text | 아니오 | src/engine/opportunity.ts stockRuleKeys | S11 | - |
| tax.stock.dividend | 배당소득세 | null | text | 아니오 | src/engine/opportunity.ts stockRuleKeys | S11 | - |
| tax.stock.domestic_capital_gains | 국내주식 양도소득세 | null | text | 아니오 | src/engine/opportunity.ts stockRuleKeys | S11 | - |
| tax.stock.overseas_capital_gains | 해외주식 양도소득세 | null | text | 아니오 | src/engine/opportunity.ts stockRuleKeys | - | - |
| tax.acquisition.rate | 주택 취득세율(지방교육세·농어촌특별세 포함) | null | ratio | 아니오 | src/engine/funding.ts acqCostRateFromRules<br>src/engine/fundingMix.ts fundingMix<br>src/engine/opportunity.ts opportunityCost | S09, S10, S11, S12 | - |
| tax.capital_gains | 양도소득세 | null | text | 아니오 | src/engine/opportunity.ts opportunityCost | S09, S10, S11, S12 | - |
| tax.holding | 보유세(재산세·종합부동산세) | null | text | 아니오 | src/engine/opportunity.ts opportunityCost | S09, S10, S11, S12 | - |
| tax.interest_income.rate | 예금 이자소득 원천징수 세율(지방소득세 포함) | {"ratio":0.154} | ratio | 아니오 | src/engine/opportunity.ts opportunityCost<br>src/lib/opportunityModel.ts afterTaxPct | S09, S10, S11, S12 | - |
| tax.rental_income | 임대소득 과세 | null | text | 아니오 | src/engine/funding.ts acqCostRateFromRules | - | - |
