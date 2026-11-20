# P34 건축물대장·GIS건물통합정보 — 필드 대응·규칙

코드: `scripts/register/`(받기·가공), `scripts/buildings/`(동별 건물 파일), `src/data/buildings.ts`(결과 스키마), `src/engine/age.ts`(나이 구분).
관문 H-54(이용 조건·기준), 결정 D21~D25(잠정, docs/review/DECISIONS.md).

## 1. 필드 대응

### 건축물대장(건축HUB, 활용가이드 이름 — 실제 응답으로는 아직 확인 못 함)

| 결과 필드 | 표제부 `getBrTitleInfo` | 전유공용면적 `getBrExposPubuseAreaInfo` |
|---|---|---|
| dongName | `dongNm` | `dongNm` |
| approvedDate | `useAprDay`(YYYYMMDD → YYYY-MM-DD, 형식이 틀리면 null) | — |
| heightM | `heit` | — |
| groundFloors | `grndFlrCnt` | — |
| householdCount | `hhldCnt` | — |
| 주·부속 | `mainAtchGbCd`('1' 부속은 뺌) | — |
| 용도 | `mainPurpsCdNm` + `etcPurps` | `mainPurpsCdNm` + `etcPurps` |
| 호 | — | `mgmBldrgstPk` + `dongNm` + `hoNm` |
| 전유·공용 | — | `exposPubuseGbCd`('1' 전유, '2' 공용) |
| 지상·지하 | — | `flrGbCd`('10' 지하) |
| 면적 | — | `area`(㎡) |

요청 변수: PNU 19자리 → `sigunguCd` 앞 5 · `bjdongCd` 다음 5 · `platGbCd`(11번째 1 → '0', 2 → '1') · `bun` 4 · `ji` 4(scripts/register/pnu.ts).

### GIS건물통합정보(AL_D010, 열 이름이 A0~A28뿐이라 값 분포로 판단)

| 결과 필드 | 열 |
|---|---|
| pnu | A2 |
| 법정동 | A3 |
| 용도 코드(02 공동주택, 14 업무시설) | A8 |
| approvedDate | A13 |
| heightM | A16 |
| dongName | A25 |
| groundFloors | A26 |

## 2. 대표 사용승인일

1. 단지의 주건축물 중 단지 용도(아파트 = 공동주택, 오피스텔 = 업무시설·오피스텔)인 동만 본다(없으면 주건축물 전부).
2. 날짜별로 세대수를 더해 가장 많은 날짜, 같으면 이른 날짜(세대수가 없는 GIS는 동 수로 센다).
3. 날짜가 둘 이상이면 가장 이른·늦은 날짜를 `approvedRange`로 남기고 화면에 "1998~2001년 사용승인(동마다 다름)".
4. 근거 순서: 건축물대장 → GIS건물통합정보 → 공동주택 단지 정보 사용승인일 → 실거래 신고 건축연도(연도만) → 없음(`dateBasis`).
5. GIS를 대체 근거로 쓸 때, 다른 자료(단지 정보 → 건축연도)의 준공 연도보다 **1년 넘게 이른 날짜의 건물은 뺀다**. GIS 파일에는 재건축으로 철거된 옛 건물이 남은 필지가 있다
   (예: 2026년 사용승인 래미안 레벤투스 PNU에 1984년 건물). 원자료는 고치지 않고 건수만 보고한다(2026-11-09 파일: 단지 100곳·건물 255개).
6. 대표 날짜가 공동주택 단지 정보와 1년 넘게 다르면 `otherDate`에 남기고 인스펙터에 "자료마다 날짜가 달라요"(어느 쪽을 쓸지는 바꾸지 않음).

## 3. 공급면적

같은 호(관리번호·동·호)의 전유면적 합 + 지상 공용 중 주거 공용. 용도에 주차·기계·전기·관리·경비·노인·보육·어린이집·근린·판매·상가·창고가 들어간 공용(기타 공용)과
지하 공용은 뺀다. 그 호에 공용 줄이 없으면 그 호의 공급면적은 계산하지 않는다(평형대 안에 공급면적이 하나도 없으면 null). 평형대는 engine/areaBand.ts
`areaBand`(아파트)·`officetelBand`(오피스텔) 그대로.

## 4. 높이(동별 건물 파일, P35에서 씀)

1. 단지 건물: 건축물대장 높이(같은 동 이름)
2. GIS건물통합정보 높이(A16)
3. 지상층수 × `building.floor_height_m`(rules.yaml, 3m, 확인 전) → `height_basis: 'floors'`
4. 둘 다 없으면 `'none'`(P35에서 그리지 않음)

값 0은 "없음"으로 본다(원자료는 고치지 않음). 계획서의 `height_basis`는 `'register' | 'floors' | 'none'` 세 값이었지만 2단계(GIS 높이)를 구분하려고 `'gis'`를 더했다.

## 5. 단지 건물 연결

건물 PNU가 단지 PNU 목록(대표 PNU + 단지 PNU 목록)에 있으면 `complex_id`. 한 PNU에 용도가 섞이면 단지 용도(공동주택 02·업무시설 14) 건물만,
건축물대장이 있으면 대장 동 이름에 있는 건물만 연결한다. 아파트·오피스텔이 같은 PNU면 용도로 나눈다.

## 6. 나이 구분(src/engine/age.ts)

경과 연수 = 자료 기준일(`complex-buildings.json` `as_of`, 오늘이 아님) − 대표 사용승인일(만 나이, 기념일 당일부터 한 해 더함). 연도만 있으면 기준 연도 − 그 연도.
리모델링 연한(`building.remodel_age_years`) 미만 / 이상·재건축 연한(`building.rebuild_age_years`) 미만 / 이상 / 날짜 없음. 연한 정각은 위 구간.
문장은 사실만("준공 32년 · 재건축 연한(30년, 확인 전)이 지났어요"), '재건축 가능'·'재건축 확정'·'투자 가치'는 금지어.
