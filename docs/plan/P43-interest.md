# P43 관심 단지 → 근처 중개사 → 대화 준비 (대시보드 카드)

계획서 v4 P43. 결정 D90~D97(docs/review/DECISIONS.md), 고치기 전 조사는 [P43-interest-survey.md](P43-interest-survey.md),
화면 검사·캡처는 [docs/review/INTEREST_P43.md](../review/INTEREST_P43.md). **판정(fit.ts)·신호등·나이 기준·규칙 숫자는 바꾸지 않았다**(tests/p43-counts-unchanged).

## 1. 구조

```
왼쪽 탭: 동별 → 관심(InterestTab) → 사업·고시 → 레이어
  관심 탭 줄 누르기 ─┐
지도에서 관심 단지 ─┴→ 인스펙터 DashComplexBody
                         ├ 관심 단지  → InterestFlow(지연 묶음) ① 단지 확인 ② 근처 중개사 ③ 대화 준비
                         └ 관심 아님 → 지금 단지 카드(DashAppCard) 그대로 — 카드 머리 ☆로 담으면 그 자리에서 흐름 카드로
```

| 파일 | 하는 일 |
|---|---|
| src/lib/interestCopy.ts | 문구 한 곳 + 순수 함수(정렬·한 줄 요약·복사 글·자산 구간) |
| src/features/interest/InterestTab.tsx | 왼쪽 '관심' 탭(지연 묶음) |
| src/features/interest/InterestFlow.tsx | 흐름 카드 3장, ② `AgentsBody`, ③ 대화 준비 |
| src/features/interest/useInterestData.ts | P18 `useContactData` + `brokersNear`(인접 동 없음) → 가까운 순 |
| src/features/interest/talkModel.ts | ③ 계산(순수): P18 `defaultQuestions`·`buildCallScript` + conditionForm 이름 요약 |
| src/features/interest/interestNav.ts | 줄 누르기(범위·선택·지도 이동) |
| src/features/map/map/interestPins.ts | "관심 단지만 보기"·핀 위 별(순수) |
| inspector/Inspector.tsx `DashComplexBody`·`PlannedProject` | 흐름 카드로 바꾸기, ① 계획된 사업(ActionCard) |
| pages/analyze/S13MapPage.tsx `DashAppCard flow` | ① 모양: 나머지 섹션을 접힌 "더 보기"로(지우지 않음) |

대시보드 부품: StatTile(관심 탭 숫자·① 숫자), ListRow(관심 목록·중개사 목록), DashPanel(카드 3장 — 이번에 `open`·`onOpenChange`·`badge`를 더함),
Accordion("왜 이 색이에요?"·"더 보기"·통화 대본), ActionCard(① 계획된 사업). SourceBadge는 조건 출처(5가지) 전용이라 중개사 자료 출처는 글 한 줄(이름 · 기준일 · 권리)로 적었다.

## 2. 왼쪽 '관심' 탭

- 비었을 때: "단지 카드의 ☆을 누르면 여기에 모여요." · "관심 단지마다 근처 중개사와 물어볼 것을 정리해 드려요." (단추 없음)
- 있을 때: StatTile 3(관심 단지 · 조건에 맞아요 · 확인이 필요해요 = `selectComplexFitMap`) · [담은 순 | 가나다] · ListRow(이름 · 동 · 신호등 점 · 한 줄)
- 한 줄(사실만): 대화 기록이 있으면 "대화 기록 n건 · MM-DD"(마지막 통화일) → 물어봤음 체크가 있으면 "물어본 것 n개" → 아니면 "중개사 n곳"(단지 안 + 같은 동)
- 줄 누르기: 지금 다른 동 범위면 그 단지의 동으로(P39 동 들어가기, push) → 선택 → 지도 이동(줌 15 미만이면 15). 강남구 전체 범위는 그대로.
- [⋯] → 관심에서 빼기, 10초 [되돌리기](`restoreFavoriteIn`: 자리·담은 시각·메모 그대로)
- 자료에서 사라진 단지: "자료에서 찾을 수 없어요" + [빼기]만. 필지 즐겨찾기는 목록 밖 + 수 한 줄.
- 지도: 핀 위 ★(P14 마커)는 대시보드에서 핀이 그려진 단지에만(구 전체·줌 14 미만 동 배지 화면에서 별만 떠 있던 것을 고침). 레이어 탭 "관심 단지만 보기"(기본 끔, 화면 메모리 `appLayer.interestOnly`).

## 3. 흐름 카드

| 카드 | 내용 | 기본 |
|---|---|---|
| ① 단지 확인 1/3 | 기존 카드 머리(이름·동·색 배지·☆) · StatTile 3(준공 연도·세대수·조건 비교) · "왜 이 색이에요?" · 계획된 사업(구역 안일 때만, [사업 카드 보기]) · "더 보기"(시세·관련 사업·건물·교육·위치·주변 미래 사업·실거래) | 펼침 |
| ② 근처 중개사 2/3 | "단지 안·같은 동 중개사무소 n곳(단지 안 m곳)" · 출처 한 줄 · 가까운 순 7곳 + [더 보기] · [전화]·[복사] · 등록 정보 안내. 펼친 동안만 지도 회색 점 | 접힘(머리 오른쪽 "n곳") |
| ③ 대화 준비 3/3 | 물어볼 것 7 + [더 보기](체크 = 물어봤음) · 내 조건 요약 · "내 예산 범위 넣기"(끔) · 통화 대본(접힘·[복사]) · 대화 기록 + [기록 남기기](S17) · [전체 복사] | 접힘(머리 오른쪽 "물어봤음 n") |

- 잠금 없음, 펼친 상태는 단지별 uiPrefs `interestOpen`(최근 30곳). 주소(`?sel=`)는 지금 그대로, 펼침은 주소에 넣지 않는다.
- 900px: 인스펙터가 펼쳐지면 왼쪽 패널을 아이콘 줄로 접는 지금 규칙 그대로.
- **인쇄용 보기는 만들지 않았다**(지금 인쇄 기능이 없음 — S17 CSV만 있음).

## 4. 중개사 자료(출처·권리)

서울 열린데이터광장 OA-23037 "서울시 부동산 중개업소 정보", 받은 날 2026-11-15, **기준일 2026-11-16**, "공공누리 1유형 출처표시 (상업적 이용 및 변경 가능)"
(원문 재확인 관문 H-51 waived_preview). 영업 중 2,947곳, 전화 2,196곳, 좌표 2,919곳. 대표자는 넣지 않는다(H-03). 새 자료를 받지 않았고 웹을 긁지 않았다.
연결 규칙은 P18 그대로(단지 안 → 같은 법정동). **반경 규칙은 저장소에 없다**(D97 확정).

## 5. 저장

| 무엇 | 어디 | 비고 |
|---|---|---|
| 관심 단지(담은 시각 포함) | store `favorites` | P14 형식 그대로(`added_at`이 원래 있음) |
| 물어봤음 체크 | store `interestAsked`(관심 key → 질문 id, 50개까지) | **persist v11 → v12**(옛 값은 빈 값, 손상 복구도 앎). "전부 지우기"(연락 준비)가 같이 지움 |
| 대화 기록 | store `callLogs` | P18 형식 그대로(읽기만, 입력은 S17) |
| 카드 펼침 | uiPrefs `interestOpen` | 화면 설정 |
| 관심 단지만 보기 · 예산 범위 켬 | 화면 메모리 | 저장 안 함 |

서버로 보내지 않는다(tests/p43-no-network: 요청은 /data/·/assets/만, 본문 없음). 조건 링크(#c=)·공유·연결 코드에는 관심 단지·체크를 담지 않는다(조건 프로필만).

## 6. 글자 예산 결과(1280·보통, 공백·이름 제외 — 3폭 × 글자 3단계 같음)

| 영역 | 한도 | 결과 |
|---|---:|---:|
| interest-tab 비었을 때 | 80 | 41 |
| interest-tab 5곳 | 120 | 85 |
| interest-flow 기본(①만 펼침) | 200 | 88 |

## 7. 은마 철거(D90)

`demolish` 35 → 48동(13개 추가, inside_ratio ≥ 0.97). 계획 보기 3D(동 파일 있음, P42h-2): 화면 도형 52개·건물 48동, 그중 높이 자료(height_basis none)가 없는 18동은 바닥 면만
(13개 + 원래 목록의 높이 없는 부속 건물). 결과 파일 future-projects.json만 바뀌었고 후보 파일·도형·숫자·검토 상태는 그대로.
