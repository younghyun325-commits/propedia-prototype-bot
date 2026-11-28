# '확인 전'·'추정'·'기한 지남' 표시 전수 목록(P63-0 §3)

**모은 방법**: `src/` 전체(.ts·.tsx)에서 표시 문구("확인 전"·"추정·확인 전"·"검토 전"·"(검토 전)"·"기간이 지나"·"준비 중")와 표시를 정하는 칸(`verified`·`confirmed`·`review`·`badge`)을 글자로 찾고(주석 줄 제외),
화면에 그리는 컴포넌트와 MCP 결과(`src/mcp/tools.ts`)까지 따라가 같은 표시를 한 줄로 묶었다. 관문별로 "확인 필드를 true로 한 시험 자료 → 배지가 사라짐"은
`tests/p63-badges.test.tsx`(H-59·H-61·H-53·H-57·H-07)·`tests/p63-badges-mocked.test.tsx`(H-52·H-60)가 본다. 실제 자료는 바꾸지 않았다.

## 1. 관문이 풀리면 사라지는 표시(19종)

| # | 문구 | 나오는 곳 | 코드 위치 | 풀리는 관문 | 풀린 뒤 모습 |
|---|---|---|---|---|---|
| 1 | 확인 전(규칙 배지) | 화면 여러 곳: 숫자 옆 RuleMark·규칙 칩·근거 버튼·요약 패널 | src/components/RuleMark.tsx · src/components/form/RuleChip.tsx · src/lib/ruleMark.ts | H-01·H-02(rules.yaml `verified`, 미리보기 보류) | 그 규칙만 배지 없음, 숫자 그대로 |
| 2 | 반영 안 됨 | 같은 자리(값이 null인 규칙) | RuleMark·RuleChip | H-14 계열 규칙 원문 확인(값을 채워야) | 숫자가 계산에 들어감 |
| 3 | 규칙 한도(확인 전) | 신호등 "왜 이 색이에요?"·대출 더해 보기 | src/components/fit/FitWhy.tsx · src/engine/loanFit.ts | H-01(대출 규칙) | 글자 "(확인 전)" 없음 |
| 4 | 대출 규칙 "확인 전" 배지 | 색 기준 패널 파랑 줄 | src/features/map/panel/FitLegend.tsx · src/lib/fitStore.ts | H-01 | 배지 없음 |
| 5 | 취득 부대비용(규칙 확인 전) | 받는 보증금 반영 근거 | src/engine/funding.ts | H-01 | 이름만 |
| 6 | 연한 숫자 옆 확인 전 | 건물 나이 범례·카드 | src/lib/ageView.ts · src/components/age/AgeCard.tsx | H-01(building.* 규칙) | 배지 없음 |
| 7 | 층고 n m(확인 전) | 미래 사업 카드 높이 줄·범례 | src/features/map/future/cardModel.ts · FutureLayer.tsx · ids.ts | H-01(future.floor_height_m) | 배지 없음 |
| 8 | 확인 전(규제) | 규제 칩 팝오버·규제 인스펙터·필지 패널·지역 목록·신호등 규제 줄·좋은 점 "알아 둘 규칙"·MCP | src/lib/regulationText.ts(`badge`) · regulationImpact.ts · domain/countData.ts | **H-53**(regulations.yaml 항목 `verified`) | 배지 없음, 문장 그대로 |
| 9 | 확인 전(목적별 규칙 줄·요약 점 ●) | 단지 카드 "나에게 중요한 것"·맨 위 요약 | src/domain/purposeView.ts(`verified`·`unverified`) · features/map/inspector/PurposeViewSection.tsx | **H-57**(persona-rules.yaml 규칙 `verified`) | 그 규칙 줄만 배지 없음, 요약 점 없음 |
| 10 | 확인 전(유형 칩 "왜 다른가요?") | 내 조건 패널 유형 칩 | components/conditions/TypeLensSection.tsx | **H-57**(type-lenses.yaml `verified`) | 배지 없음 |
| 11 | MCP `purpose_view.ordered_rules[].verified: false` | MCP get_complex | src/mcp/tools.ts | **H-57** | true |
| 12 | 확인 전(공시지가 추이 머리) | 단지 카드 '공시지가 추이' | src/components/landPrice/LandPriceSection.tsx · src/config/landPrice.ts `LAND_PRICE_VERIFIED` | **H-60**(SOURCE.json `verified` 한 곳 — 상수는 빌드 때 읽음, P63-1 결정 H로 D215를 바꿈) | 배지 없음, 숫자 그대로 |
| 13 | MCP `land_price.verified: false` | MCP get_complex | src/mcp/tools.ts | **H-60** | true |
| 14 | 추정·확인 전(계획 모형) | 계획 보기 사업 카드 | src/features/map/future/FutureCard.tsx `MassingNote` · model.ts `MASSING_COPY.badge` | **H-61**(모형마다 `confirmed`) — 은마·도곡 따로 | 그 사업만 배지 없음 |
| 15 | MCP `plan_massing.confirmed: false` | MCP get_complex | src/mcp/tools.ts | **H-61** | true |
| 16 | 확인 전(조감도 출처 카드) | 사업 카드 '조감도'·단지 카드 "주변 사업 조감도" | src/components/media/SourceCard.tsx · domain/media.ts | **H-59**(기록마다 `confirmed` + 확인 기록, D242) — 은마 확인됨(2026-11-28), 도곡 확인 전 | 그 기록만 배지 없음 |
| 17 | MCP `media.nearby_renderings[].confirmed` | MCP get_complex | src/mcp/tools.ts | **H-59** | true(은마는 운영에서 이미 true) |
| 18 | 쉬운 설명(검토 전) | 용어 설명 창·고시 "쉽게 말하면" 상자·/glossary | src/components/Term.tsx · lib/termCopy.ts · lib/gosiPlainCopy.ts | **H-52**(항목마다 `review`) | "쉬운 설명"만 |
| 19 | 준비 중 / 브이월드 연결 확인 중이에요(준비 중) | 레이어 탭 공식 참고 WMS 3종 | src/features/map/map/wmsProbe.ts · features/map/api/map.ts `applyWmsSwitch` | **H-07**(운영 키·서비스 URL) | 켤 수 있음(그림이 보임) |

관문별 개수(위 표 기준): H-57 3 · H-60 2 · H-61 2 · H-59 2 · H-53 1 · H-52 1 · H-07 1 · H-12 0(화면 배지 없음) · 미리보기 보류 관문(H-01·H-02·H-14 계열) 7.
나오는 자리 수로 세면 규칙 배지(1)는 화면마다 여러 번 나온다(rule-badges 테스트가 시나리오 4 × 17화면을 본다).

## 2. 관문과 무관하게 날짜로 바뀌는 표시

| 문구 | 나오는 곳 | 코드 | 언제 |
|---|---|---|---|
| 지정 기간이 지났어요. 연장 여부 확인 전 · (기간이 지나 다시 확인이 필요해요) | 규제 칩·인스펙터·판정 문장 | src/lib/regulationText.ts `EXPIRED_SUFFIX` | 오늘(서울)이 validUntil 다음 날 이후 — H-53 때 regulations.yaml 갱신 |
| 데이터 기준일이 오래되었어요 | 사이드바 데이터 기준일 | src/lib/dataDates.ts | 기준일 61일째부터 |
| 검토 전(미래 사업) · 검토 전 자료 포함 | 사업 카드 머리 배지·계획 보기 고지·계획대로 되면 | features/map/future/FutureCard.tsx · ids.ts `REVIEW_PENDING_BADGE` · PlanOutlookSection.tsx | H-56(미리보기는 조건 통과 — 사업 파일 `review` 검토 끝이면 사라짐, 도곡·모아타운 검토 전) |

## 3. 관문이 풀려도 남아야 하는 표시(지우지 않음)

| 문구 | 까닭 |
|---|---|
| 계획 도면을 보고 만든 추정 모형이에요. 실제와 다를 수 있어요. | 모형은 늘 추정(H-61 확인 뒤에도 — 테스트 p63-badges H-61) |
| 배치도는 고시 이전 안일 수 있어요. · 계획 단계를 확인하지 못했어요. · 구상 단계의 예시 배치예요. | 자료의 성격(배치도 버전·계획 단계) — 확인과 무관 |
| 용역사가 그린 초안이라 실제와 다를 수 있어요 · 이미지는 원문에서 보세요 | 조감도의 성격·권리 |
| 직선 거리로 어림한 시간이에요 · 걸어서 재는 거리가 아니에요 · (직선 기준) | 걷는 시간·역 거리의 계산 방식 |
| 추정 범위·신뢰도 A/B/C | 시세 추정 방식 |
| 단지 전체 땅의 값이에요(공시지가 주의) · n년까지예요 | 공시지가 자료의 성격 |
| (검수 전) 지도 대조 연결 · 포함될 수 있음(점선) | 고시 단지 연결 근거 수준(link_basis map_reading) |
| 이 구간은 평형대와 경계가 달라요(원문 확인 전) | K-apt 구간 명세 대조 전(D101) — 관문 없음, 사람이 명세를 대조하면 문구를 고침 |
| 참고·비상업 | 원본 지도 참고 레이어 표시 |

## 4. 안 사라지는 곳·주의

- **(P63-1 결정 H) H-60은 SOURCE.json 한 곳만 바꾸면 사라진다.** 접힌 머리의 배지는 자료 파일을 받기 전에도 보여야 해서 코드 상수(`LAND_PRICE_VERIFIED`)로 정하지만, 그 값은 빌드 때 `data-src/land-price/SOURCE.json` `verified`에서 읽는다(D215의 "둘 다 바꿈"을 바꿈). `check:land-price`는 verified: true면 checked_on(오늘 뒤 불가)·checked_by "영현"을 검사한다.
- H-12는 화면 배지가 없다(배포 연결).
- 그 밖에 시험 자료로 안 사라지는 곳은 없었다.
