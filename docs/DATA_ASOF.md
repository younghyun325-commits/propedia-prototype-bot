# 데이터 기준일·현황 (DATA_ASOF)

`npm run report:data`가 public/data·evals에서 읽어 만든 문서다(새로 계산한 숫자 없음, 크기만 잼). 만든 시각 2026-11-25T05:12:10.172Z.
같은 내용을 개발 서버 `/dev/status`에서 볼 수 있다.

## 1. 자료 파일

| 경로(public/data) | 크기 | gzip | generated_at | 기준일(필드) | 건수(필드) | 제외 |
| --- | ---: | ---: | --- | --- | ---: | --- |
| gangnam/estimates.json | 869.4KB | 73.4KB | 2026-11-15T04:14:36 | 2026-10 (base_month) | 742 (rows) | - |
| gangnam/index.json | 12.5KB | 2.7KB | 2026-11-15T04:14:36 | 2026-10 (base_month) | - | - |
| gangnam/rent-compare.json | 628.6KB | 55.9KB | 2026-11-15T04:14:38 | 2026-11 (period.to) | 804 (rows) | - |
| gangnam/rent-ranges.json | 66.6KB | 5.8KB | 2026-11-15T05:41:48 | 2026-11-13 (base_date) | 120 (rows) | - |
| gangnam/gosi.json | 41.8KB | 8.7KB | 2026-11-14T19:16:39 | 2026-11-15 (built_on) | 13 (documents) | 25: evidence_fail 0, needs_review 13, background_unranked 12, manual_rejected 0 |
| gangnam/officetel-estimates.json | 417.4KB | 28.2KB | 2026-11-14T19:13:43 | 2026-10 (base_month) | 281 (rows) | - |
| gangnam/officetel-rent-compare.json | 201.9KB | 17.3KB | 2026-11-15T04:14:38 | 2026-11 (period.to) | 243 (rows) | - |
| gangnam/officetel-trades.json | 107.3KB | 9.6KB | 2026-11-14T14:13:47 | 2026-11 (period.to) | 177 (groups) | 56: 해제 거래(최근 12개월) 56 |
| gangnam/officetels.json | 83.6KB | 9.7KB | 2026-11-14T14:13:47 | 2026-11 (period.to) | 223 (buildings) | - |
| gangnam/officetels-complexes.json | 93.4KB | 13.7KB | 2026-11-15T04:04:06 | 2026-11 (period.to) | 218 (complexes) | - |
| gangnam/complex-education.json | 609.0KB | 45.7KB | 2026-11-16T03:10:43 | 2026-11-15 (sources.*.as_of(가장 늦은 날)) | 862 (complexes) | 20,079: schools_not_operating 0, schools_no_coord 0, libraries_no_coord_nationwide 111, academies_outside_area 19968, zones_without_school_link 0, complexes_in_two_or_more_zones 0 |
| gangnam/school-zones.geojson | 49.0KB | 11.8KB | - | - | 41 (features) | - |
| gangnam/brokers.json | 535.1KB | 80.5KB | 2026-11-16T12:24:58 | 2026-11-16 (source_as_of) | 2,947 (brokers) | 36: not_open 16, disposition 0, outside_sgg 19, no_address 0, duplicate_reg_no 1 |
| gangnam/brokers-detail.json | 335.9KB | 40.8KB | 2026-11-16T12:24:58 | - | 2,947 (details) | - |
| gangnam/bjd-adjacency.json | 1.0KB | 0.3KB | 2026-11-16T12:24:58 | - | 14 (adjacency) | - |
| gangnam/complexes.json | 376.9KB | 34.9KB | 2026-11-14T14:13:47 | 2026-11 (period.to) | 713 (complexes) | - |
| gangnam/trades.json | 261.6KB | 22.8KB | 2026-11-14T14:13:47 | 2026-11 (period.to) | 510 (groups) | 133: 해제 거래(최근 12개월) 133 |
| rates.json | 21.5KB | 1.9KB | 2026-11-13T17:43:16 | 2026-09 (series[].latest.month(가장 늦은 달)) | 7 (series) | - |
| indices.json | 2.9KB | 1.3KB | 2026-11-15T17:10:13 | 2026-09 (base_month) | 3 (series) | - |
| rules.json | 31.3KB | 4.3KB | 2026-11-21T03:10:45 | - | 48 (rules) | - |
| regulations.json | 4.8KB | 1.3KB | - | 2026-11-20 (regulations[].asOf(가장 늦은 날)) | 3 (regulations) | - |
| gangnam/complex-points.json | 68.0KB | 10.5KB | - | - | - | - |
| gangnam/complex-footprints.json | 542.9KB | 112.6KB | - | 2026-11-09 (source.as_of) | 699 (features) | - |
| gangnam/complex-parcels.json | 410.8KB | 77.0KB | - | 2026-11-25 (source.fetched_on) | 926 (features) | - |
| map/** | 16085.5KB | 2295.6KB | 2026-11-15T15:18:09 | 2026-11-16 (snapshot-summary.json as_of) | 1,405 (파일 수) | 제외 사유는 SNAPSHOT.json(/dev/map-status) |

- `regulations.json`(원본 `data-src/regulations.yaml`, P30): 규제 지정 정보 3건, 출처는 언론 보도라 모두 확인 전. **다음 확인: 2026년 12월 정부 결정 발표 직후**(validUntil·pending·verified 갱신, HUMAN_TODO H-53).
- `complex-buildings.json`·`complex-units.json`(P34, `npm run build:register`): 건축물대장은 서비스키 활용 신청 전이라 받지 못함(register.status unavailable). 대표 사용승인일은 GIS건물통합정보(2026-11-09 파일) → 공동주택 단지 정보 → 실거래 건축연도로 채움, 평형 구성은 비어 있음. 동별 건물 파일 `buildings/`는 git 제외·배포 안 함(HUMAN_TODO H-54).

## 2. 규칙

**검증된 규칙 0 / 전체 48** (미검증 중 값 있음 22 — HUMAN_TODO H-01, 값 없음 26 — HUMAN_TODO H-15, 화면에 "반영 안 됨")

| rule_key | 분류 | 이름 | 검증 | 값 | 확인일 | 보류 |
| --- | --- | --- | --- | --- | --- | --- |
| assumption.credit.dsr_calc | assumption | 신규 신용대출 DSR 계산 가정 | 미검증 | 있음 | 2026-11-14 | - |
| assumption.existing.credit | assumption | 기존 신용대출 원리금 추정 가정 | 미검증 | 있음 | 2026-11-14 | - |
| assumption.existing.mortgage | assumption | 기존 주택담보대출 원리금 추정 가정 | 미검증 | 있음 | 2026-11-14 | - |
| assumption.existing.other | assumption | 기존 기타 대출 원리금 추정 가정 | 미검증 | 있음 | 2026-11-14 | - |
| assumption.mortgage.default | assumption | 신규 주택담보대출 기본 가정 | 미검증 | 있음 | 2026-11-14 | - |
| building.floor_height_m | building | 층고 일반값(높이가 없는 건물의 높이 추정 = 지상층수 × 이 값) | 미검증 | 있음 | 2026-11-21 | - |
| building.rebuild_age_years | building | 공동주택 재건축 검토 연한(준공부터) | 미검증 | 있음 | 2026-11-21 | - |
| building.remodel_age_years | building | 공동주택 리모델링 검토 연한(사용승인일부터) | 미검증 | 있음 | 2026-11-21 | - |
| cap.price_band | cap | 수도권·규제지역 주택 가격 구간별 최대 한도 | 미검증 | 있음 | 2026-11-14 | - |
| cost.jeonse_guarantee | cost | 전세보증금 반환보증 비용 | 미검증 | 없음(반영 안 됨) | 2026-11-15 | - |
| cost.purchase_brokerage.rate | cost | 매수 중개보수 요율(상한) | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| cost.sale_brokerage.rate | cost | 매도 중개보수 요율(상한) | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| cost.stock.trading | stock | 주식 매매 수수료·환전 비용 | 미검증 | 없음(반영 안 됨) | 2026-11-16 | - |
| credit.income_multiple | credit | 신용대출 연소득 대비 한도 | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| credit.over_100m | credit | 신용대출 합계 1억 원 초과 | 미검증 | 있음 | 2026-11-14 | - |
| dsr.cap.tier1 | dsr | 1금융권 DSR 한도 | 미검증 | 있음 | 2026-11-14 | - |
| dsr.cap.tier2 | dsr | 2금융권 DSR 한도 | 미검증 | 있음 | 2026-11-14 | - |
| dsr.stress.capital_variable | dsr | 스트레스 DSR 가산금리(수도권·규제지역, 변동금리) | 미검증 | 있음 | 2026-11-14 | - |
| dsr.stress.factor.fixed | dsr | 고정형(전 기간 고정) 스트레스 금리 적용 비율 | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| dsr.stress.factor.mixed | dsr | 혼합형 스트레스 금리 적용 비율 | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| dsr.stress.factor.periodic | dsr | 주기형 스트레스 금리 적용 비율 | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| dsr.stress.non_capital | dsr | 스트레스 DSR 가산금리(비수도권) | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| future.floor_height_m | building | 미래 건물 층고 가정값(고시에 높이가 없을 때만 높이 = 최고 층수 × 이 값) | 미검증 | 있음 | 2026-11-21 | 보류(화면 미연결) |
| housing_count.officetel_residential | region | 주거용 오피스텔의 주택 수 포함 여부 | 미검증 | 없음(반영 안 됨) | 2026-11-14 | 보류(화면 미연결) |
| loan.with_tenant_deposit | loan | 전세·월세 보증금이 있는 주택의 담보대출 조건 | 미검증 | 없음(반영 안 됨) | 2026-11-15 | - |
| ltv.capital_nonregulated | ltv | 수도권 비규제지역 LTV | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| ltv.non_capital | ltv | 비수도권 LTV | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| ltv.non_housing.other | ltv | 비규제지역 비주택 담보대출 LTV | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| ltv.non_housing.regulated | ltv | 규제지역 비주택(오피스텔 등) 담보대출 LTV | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| ltv.regulated.first_buyer | ltv | 규제지역 생애최초 LTV | 미검증 | 있음 | 2026-11-14 | - |
| ltv.regulated.multi_home | ltv | 규제지역 1주택 이상 유지 | 미검증 | 있음 | 2026-11-14 | - |
| ltv.regulated.no_home | ltv | 규제지역 무주택·처분조건부 LTV | 미검증 | 있음 | 2026-11-14 | - |
| officetel.housing_count | officetel | 오피스텔 주택 수 산정 | 미검증 | 없음(반영 안 됨) | 2026-11-15 | 보류(화면 미연결) |
| officetel.jeonse_loan | officetel | 오피스텔 임차인 전세대출 가능 여부 | 미검증 | 없음(반영 안 됨) | 2026-11-15 | 보류(화면 미연결) |
| officetel.loan.ltv | officetel | 오피스텔 담보대출 LTV·DSR 적용 기준 | 미검증 | 없음(반영 안 됨) | 2026-11-15 | 보류(화면 미연결) |
| officetel.tax.acquisition.rate | officetel | 오피스텔 취득세율 | 미검증 | 없음(반영 안 됨) | 2026-11-15 | 보류(화면 미연결) |
| realization.apt.2026 | realization | 2026 공동주택 공시가격 현실화율 | 미검증 | 있음 | 2026-11-14 | - |
| realization.house.2026 | realization | 2026 단독주택 현실화율 | 미검증 | 있음 | 2026-11-14 | 보류(화면 미연결) |
| realization.land.2026 | realization | 2026 토지 현실화율 | 미검증 | 있음 | 2026-11-14 | 보류(화면 미연결) |
| region.regulated | region | 규제지역 범위 | 미검증 | 있음 | 2026-11-14 | - |
| tax.acquisition.rate | tax | 주택 취득세율(지방교육세·농어촌특별세 포함) | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| tax.capital_gains | tax | 양도소득세 | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| tax.holding | tax | 보유세(재산세·종합부동산세) | 미검증 | 없음(반영 안 됨) | 2026-11-14 | - |
| tax.interest_income.rate | tax | 예금 이자소득 원천징수 세율(지방소득세 포함) | 미검증 | 있음 | 2026-11-14 | - |
| tax.rental_income | tax | 임대소득 과세 | 미검증 | 없음(반영 안 됨) | 2026-11-15 | - |
| tax.stock.dividend | stock | 배당소득세 | 미검증 | 없음(반영 안 됨) | 2026-11-16 | - |
| tax.stock.domestic_capital_gains | stock | 국내주식 양도소득세 | 미검증 | 없음(반영 안 됨) | 2026-11-16 | - |
| tax.stock.overseas_capital_gains | stock | 해외주식 양도소득세 | 미검증 | 없음(반영 안 됨) | 2026-11-16 | - |

## 3. 꺼 둔 기능과 이유

| 기능 | 화면 | 이유 | 켜는 조건 | HUMAN_TODO |
| --- | --- | --- | --- | --- |
| S&P500 비교 기준(원화·달러) | S10 비교 기준 주가지수 탭, S11 비교 기준별 표 | 재배포·저장을 허락하는 출처를 확인하지 못함(FRED·S&P DJI 약관) | 출처 허락 또는 다른 이름의 지수로 결정 | H-25 |
| 어린이집·유치원 가까움(교육 항목) | S01 선호 조건, S12·S13 교육 판정 | 좌표가 있는 최신 공개 자료가 없음(2019년 표준데이터·공공누리 4유형·인증키 필요) | 어린이집정보공개포털·유치원알리미 키 발급 | H-26 |
| 공시가격 방식(배수법 M1b·현실화율 역산 M2) | 추정 시세(S06·S12), 추정 없음 행 | 공시가격 파일 열 배치 미확정(official-apt-layout.yaml confirmed: false) | 공시가격 3호 직접 대조 | H-16 |
| 진짜 흐림(지도 동 강조 backdrop-filter) | S13 동네 지도 | 성능 확인 전, 운영 빌드는 늘 꺼짐 | 실제 브라우저 확인 뒤 결정 | H-24 |
| 참고 WMS 3종·기준일 타임라인·버스 노선·반경 보기 | S13 레이어 패널 | 서버 프록시가 필요하거나 이식 범위 밖 | 다시 넣기로 결정 | H-43 |
| 매물 유형 빌라·단독·재건축, 선호 조건 세대·주거 환경·가격·권리·입주 | S01 매물 조건 | 자료·판정 기준이 없음 | 항목 정의와 자료 출처 결정 | H-44 |
| 건축물대장(동별 사용승인일·높이·평형 구성) | S13 건물 나이·인스펙터(대장 대신 GIS·단지 정보 날짜) | 건축HUB 서비스키 활용 신청 전(403). 동별 건물 파일(3D)은 P42h-2에 H-54 확정으로 켬(FEATURES.buildingFiles true) | 활용 신청 승인 | H-54 |

## 4. 추정 현황

| 유형 | 기준월 | A | B | C | 추정 없음 | 전체(단지×평형대) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 아파트 | 2026-10 | 114 | 123 | 223 | 282 | 742 |
| 오피스텔 | 2026-10 | 0 | 57 | 166 | 58 | 281 |

- 아파트 롤링 백테스트(evals/price_backtest.json(공시가격 미사용, rolling), 2026-08~2026-10, 314건): 전체 중앙 절대오차율 5.98% · A등급 4.95% · 범위 안 비율 77.71%
- 오피스텔 롤링 백테스트(officetel-estimates.json backtest, 2026-08~2026-10, 134건): 중앙 절대오차율 5.64% · 범위 안 비율 69.40%
