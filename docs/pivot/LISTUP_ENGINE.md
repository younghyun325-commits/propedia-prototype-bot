# LISTUP_ENGINE — 리스트업 엔진(A04)

## 0. 기존 칩 기준값(A04-0 조사, 2026-12-01 — `listup-conditions.yaml`을 정하기 전)

| 칩(id) | 기존 기준값 | 정의한 곳 | 읽는 자료 | 비고 |
|---|---|---|---|---|
| 역 가까움(`station_near`) | 500m(칩 300·500·700·1,000, 직선) | `src/config/station.ts` `STATION_DEFAULT_M` | complex-station.json(가장 가까운 역 대표점) | P47 D119 |
| 신축(`new_5y`) | 5년 | `src/engine/preferenceJudge.ts` `PREF_JUDGE_PARAMS.new_5y` | complex-buildings.json 대표 사용승인일 + as_of | P47 D122 |
| 준신축(`semi_new_10y`) | 10년 | 같은 곳 `semi_new_10y` | 같음 | 계획서 '새 아파트' 기본 15년과 다름 |
| 대단지(`large_complex`) | 1,000세대 이상 | 같은 곳 `large_complex` | complexes.json households | 계획서 기본 500세대와 다름 |
| 초품아(`elementary`) | 300m(칩 200·300·400) | `src/config/education.ts` `EDU_ITEMS` | 통학구역 학교까지(못 찾으면 가장 가까운 초등학교) | P17 |
| 초등학교 가까움(`elementary_walk`) | 500m(칩 300·500·800·1,000) | 같은 곳 | **가장 가까운** 초등학교까지 | 사실 `edu.school.dist_m`(통학구역 학교)과 뜻이 다름 |
| 중학교 가까움(`middle_walk`) | 800m | 같은 곳 | 가장 가까운 중학교 | |
| 학원가(`academy`) | 1km 안 100곳 이상(칩 30·50·100·200) | 같은 곳 | complex-education.json academies.r1000 | 계획서 기본과 같음 |
| 도서관(`library`) | 800m | 같은 곳 | 가장 가까운 도서관 | |
| 토지거래허가구역 밖(`outside_land_permit`) | (기준값 없음 — 판정) | `src/engine/typeLens.ts` | 신호등 규제 입력의 토지거래허가 상태(P30 landPermitStatus) | P55 |
| 정비사업 진행 단지(`in_redevelopment`) | (기준값 없음 — 판정) | 같은 곳 | 대표점 × 계획 사업 구역(planOutlook) | P55 |
| 오피스텔(`officetel_only`) | (판정) | 같은 곳 | 집 종류 | P55 |
