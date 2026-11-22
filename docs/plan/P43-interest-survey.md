# P43 조사: 관심 단지 · 근처 중개사 · 대화 준비 (고치기 전, 391b7d7 기준)

P43 B절. 고치기 전 코드를 읽고 적었다. 숫자는 2026-11-23 저장소 파일 기준.

## 1. 관심 단지(코드 이름: 즐겨찾기)

| 항목 | 지금 |
|---|---|
| 저장 위치 | Zustand store `favorites`(src/store/analysis.ts) → persist localStorage `propedia-analysis-v1`, **persist 버전 11** |
| 형식 | `Favorite { key: 'complex:<id>' \| 'officetel:<id>' \| 'parcel:<pnu>', kind, id, bjd_code, area_band?, added_at(ISO), memo?(200자), order }` (src/store/favorites.ts) |
| 최대 개수 | 30(`FAVORITES_MAX`), 차면 "즐겨찾기는 30개까지예요" |
| 담은 시각 | **있음**(`added_at`, ISO). 새 칸이 필요 없다 |
| 담는 곳 | `FavoriteStar`(★/☆ 버튼): 대시보드 단지 카드 머리(DashAppCard), 옛 S13 단지·필지 카드, S12 단지 행, Ctrl K 단지 요약 |
| 지도 표시 | MapView `favPoints` — 핀 위 작은 ★ HTML 마커(`map-fav-star`, P14). appLayer.favoriteIds는 S13MapPage가 대시보드에서도 채운다 |
| 대시보드에서 보이는 곳 | 카드 머리 ☆만. 목록은 없다(대시보드 왼쪽 탭은 동별·사업·고시·레이어) |
| 레거시 홈에서 보이는 곳 | S13 왼쪽 '즐겨찾기' 탭(이 동만/전체), S14 즐겨찾기 정리(카드·메모·순서·빼기·상태 칸·"왜 이 색이에요?") |
| 발견 | 대시보드 구 전체·줌 14 미만(핀 없이 동 배지만)에서도 ★ 마커는 그려진다(`favPoints`가 핀 표시 여부를 보지 않음) |

## 2. 중개사 자료

| 항목 | 지금 |
|---|---|
| 파일 | public/data/gangnam/brokers.json(이름·전화·연결 값) + brokers-detail.json(주소·상태 사전) + bjd-adjacency.json(인접 동) |
| 건수 | 영업 중 2,947곳(강남구 원자료 2,983행, 휴업 13·업무정지 3·다른 구 19·등록번호 중복 1 제외), 전화 2,196곳, 좌표 2,919곳, PNU 2,945곳 |
| 출처 | 서울시 부동산 중개업소 정보(서울 열린데이터광장 OA-23037), 받은 날 2026-11-15, **기준일 2026-11-16** |
| 권리 | "공공누리 1유형 출처표시 (상업적 이용 및 변경 가능)"(파일 `terms`), 원문 재확인은 관문 H-51(waived_preview) |
| 칸 | id(=등록번호) · name(사무소명) · phone(원문, 메모 섞일 수 있음) · bjd_code · pnu · lon · lat + 사전의 address · status. **대표자 없음**(H-03 '표시하지 않음') |
| 단지와 잇는 법 | src/engine/brokersNear.ts: ① 단지 안(사무소 PNU ∈ 단지 PNU 목록) ② 같은 법정동 ③ 인접 동(켰을 때만). 거리는 단지 위치·사무소 좌표가 둘 다 있을 때 직선거리(m) |
| **반경 규칙** | **없다.** config·rules.yaml 어디에도 중개사 반경 숫자가 없다. 묶음(단지 안·같은 동·인접 동)으로 잇는다 |
| 정렬 | "단지 안 먼저, 그다음 이름순"(기본) / "거리순(직선거리, 거리 모르는 곳은 뒤)" — 같은 거리는 이름순(`sortNearBrokers`) |
| 지금 화면에 보이는 칸 | S15: 이름 · "단지 안"/"인접 동" 표시 · 직선거리 · 전화(tel: 첫 번호) · 전화 메모 안내 · 주소 · 등록번호 · [등록 정보 확인] · [연락할 곳에 담기] |
| 대시보드 | 없음 |

## 3. 대화 준비

| 항목 | 지금 |
|---|---|
| 물어볼 것 규칙 | src/lib/callScript.ts `defaultQuestions({use, hasProject, assetType})` = 기본 9개(`BASE_QUESTIONS`) + 조건별(전세·월세 4개 · 계획·사업 고시가 연결된 단지 2개 · 오피스텔 2개). 숫자 기준 없음 |
| hasProject | `complexGosiLines(gosi.json, 단지 id)`가 1건 이상(계획·사업 고시 연결). 미래 사업 파일과는 따로 |
| 통화 대본 | `buildCallScript(ctx, toggles, questions)` 인사 → 켠 조건 → 물어볼 것 → 마무리. 사무소 이름이 없으면 "안녕하세요." 기본은 소득·자산·대출 상품·보증금 끔(`DEFAULT_SPEAK`) |
| 저장 | `callPrep[brokerId_complexKey] = { speakToggles, moveInWhen, budgetText, questions[{id,text,checked,custom}], updatedAt }`. 여기 `checked`는 **"대본에 넣기"** 뜻이고 '물어봤음'이 아니다. 사무소 × 단지 쌍마다 |
| 대화 기록 | `callLogs[]`(최대 300): `{ id, brokerId, complexKey, callDate, listing, askingMan, unitDong·Floor·Facing, areaM2, moveIn, maintenanceMan, tenant…, lien, memo(1,000자), nextContactDate, createdAt }` — S17에서 입력 |
| 복사·인쇄 | S16 대본 [복사](클립보드). S17 CSV 내려받기(Blob). **인쇄 기능은 없다** |
| 예산 | S16 `budgetText` 기본값 = 고른 검토 가격 → 최대 매입가를 "n억 n천만 원 안팎"으로(정확한 금액에 가까움). 금액 구간 config는 lib/quickStart `ASSET_RANGES`(1·7·10·20·35억)가 있다 |

## 4. 서로 잇는 곳(지금 흐름)

```
S13 지도 단지 ☆ → favorites
  → S14 즐겨찾기 정리(카드) → S15 중개사무소 찾기(단지마다 brokersNear, [연락할 곳에 담기] → contactPlan)
  → S16 통화 준비(contactPlan 쌍 하나 → callPrep) → S17 통화 기록(callLogs)
flow.ts 완료 조건: favorites ≥ 1 · contactPlan ≥ 1 · callPrep 연 적 · callLogs ≥ 1
```

대시보드(`/`)에서 아직 안 보이는 기능: 관심 단지 목록, 단지별 근처 중개사, 물어볼 것·대본, 대화 기록, 관심 단지만 보기.
S14~S17 화면은 주소로만 열린다(P38 SCREEN_HANDLING '그대로').

## 5. 쉬운 말·금지어

- 금지어 검사(wording.ts)에 걸리는 문구는 없다(P18·P19 테스트가 막음).
- '즐겨찾기'는 V4 계획서 이름 '관심 단지'와 다르다 → 대시보드 화면 이름은 '관심'(코드 이름 favorites는 그대로).
- '통화' 중심 이름("통화 준비", "통화 기록")은 대시보드에서 "대화 준비"·"대화 기록"으로(전화 말고 방문도 있어서). S15~S17 문구는 바꾸지 않는다.
- 물어볼 것 중 "중개보수는 어느 범위에서 협의하시나요?"는 숫자 없이 묻기만 해 그대로 둔다.
