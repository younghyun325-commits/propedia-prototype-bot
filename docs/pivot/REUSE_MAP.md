# REUSE_MAP — 재사용 지도 (A00)

**조사 기준:** 원본 `propedia-prototype-front - MCP` 커밋 `49a8fda`(P63-2d), 조사일 2026-11-30. 자세한 위치·수치는 같은 폴더 `INVENTORY.md`.

새 제품 흐름: 조건 프로필 → 강남구 단지 리스트업 → 단지 상세 → 확인 요청·통화·리포트.
방식: **그대로**(코드를 거의 안 고침) · **고쳐서**(모양·입력을 바꿈) · **참고**(규칙·생각만 가져옴) · **버림**.

## 1. 계획 표 채우기

| 자산 | 실제 경로 | 새 기능(A 번호) | 방식 | 걸리는 점 | 계획과 다름 |
|---|---|---|---|---|---|
| `finance.ts` (DSR·LTV·가격 구간 한도·최대 매입가) | 상환·반올림 `src/engine/finance.ts` · DSR·LTV·한도 `src/engine/loan.ts`(dsrHeadroom·mortgageLimit·ltvPreview·creditLimit·fundingPlan) · 최대 매입가 `src/engine/maxPrice.ts`(searchMaxPrice·maxAffordablePrice) · 규칙 읽기 `src/engine/rules.ts`(priceBandCap 등) · 파랑용 대출 추정 `src/engine/loanFit.ts` · 화면 묶음 `src/lib/fundingModel.ts` | A02 최대 매입가 구간, A04 하드 필터 | 그대로 | 규칙 48개 모두 `verified: false`(H-01 waived_preview) — 숫자마다 '확인 전' 배지 필수. 소득 입력이 있어야 DSR 단계가 돈다(없으면 LTV·가격 구간만) | **한 파일이 아니다**: DSR·LTV·가격 구간 한도는 `loan.ts`, 최대 매입가는 `maxPrice.ts`. `finance.ts`는 상환 공식·반올림만. `finance.ts`·`maxPrice.ts`는 `src/engine/*.test.ts`로만 직접 테스트됨 |
| `fundingMix.ts` | `src/engine/fundingMix.ts`, 입력 `src/lib/fundingMixModel.ts`, 화면 `src/pages/analyze/FundingMixSection.tsx`(S09, 지금은 `/settings/funding?step=S09` 안) | A07 상세 '살 수 있나'의 대출 금액별 표 | 그대로 | 행 = 대출 0~최대 1,000만 원 간격·최대 30행. 검토 가격 하나를 받으므로 단지 상세에서는 그 단지 추정 중심을 검토 가격으로 넘겨야 함. 표지에 판단 말 금지(D: P15) | 없음 |
| `opportunity.ts` | `src/engine/opportunity.ts`(requiredGrowth·breakEvenRent·opportunityCost) · **`fundsNeeded`는 `src/engine/funding.ts`** | `fundsNeeded`만 A07 '필요한 내 돈'. 필요 상승률·손익분기 임대료는 `/pro`에만 | 일부 | `fundsNeeded`는 취득 부대비용 규칙(null이면 0 + excluded)·받을 보증금을 함께 다룸. 범위판 `fundsNeededRange` 있음 | **`fundsNeeded`가 opportunity.ts가 아니라 funding.ts에 있다** — A07은 opportunity.ts를 가져올 필요 없음 |
| `rentAdjust.ts`, `geoDistance.ts` | `src/engine/rentAdjust.ts`, `src/engine/geoDistance.ts` | 상세 전월세, 학교·역·학원 거리 | 그대로 | 거리는 **직선**(걸어서 재는 거리 아님 문구 필수). 역은 단지 대표점 → 역 대표점 | **역·교육 거리는 화면에서 다시 재지 않고 빌드 때 미리 계산된 파일**을 읽는다: 역 `complex-station.json`·`complex-transit.json`(걷는 시간 = 직선 ÷ 80m/분, P62), 교육 `complex-education.json`. geoDistance는 지도 반경 보기·빌드 스크립트용 |
| `brokersNear.ts` + `bjd-adjacency.json` | `src/engine/brokersNear.ts`, `public/data/gangnam/bjd-adjacency.json`·`brokers.json`·`brokers-detail.json`, 화면 `src/features/interest/InterestFlow.tsx` ②·S15 | A09 통화 대상 사무소 선정 | 그대로 + 선정 규칙 추가 | 단지 안(PNU) → 같은 법정동 → 인접 동(켰을 때만). **반경 규칙 없음**(D97). 점수·평점·순위·추천 금지(원칙 4) — "선정 규칙"은 정렬 하나로 이름을 밝혀야 함 | 없음 |
| `regions.ts`(법정동 집계), `flow.ts` | `src/engine/regions.ts`(1,287줄), `src/engine/flow.ts` | `/pro` S12·진행률에만 | 참고(새 리스트는 단지 단위) | regions.ts는 `fit.ts`가 `rowDeposit`을 가져다 쓰므로 지울 수 없음. flow.ts는 첫 화면 묶음에 허용된 유일한 엔진 파일 | **이미 P38에서 S12·S13은 `/` 대시보드로 흡수, S02~S11은 `/settings`로 숨김**. 단지 단위 목록은 이미 있다(아래 2절 `fitCoverage.ts`) |
| 시세 추정(`estimates.json`, `index.json`, 80% 범위) | `public/data/gangnam/estimates.json`·`index.json`·`officetel-estimates.json`, 빌드 `scripts/estimate/`, 조회 `src/engine/estimate.ts` | A03 사실 묶음, A04 가격 여유, A12 호가 비교 | 그대로 | 범위 = 검증 오차 q10~q90(80%) `range_basis: calibrated`. 범위 있는 단지 아파트 303/713 · 오피스텔 144/218 — **나머지는 '추정 없음'(회색)**. 기준월 2026-10 | 없음 |
| `trades.json`, `rent-*.json`, `officetel-*.json` | `public/data/gangnam/trades.json`·`rents.json`·`rent-compare.json`·`rent-ranges.json`·`presale-trades.json`·`officetel-trades.json`·`officetel-rents.json`·`officetel-rent-compare.json` | 카드·상세 가격 | 그대로 | 기준일 2026-11-14. 오피스텔은 아파트와 합친 숫자를 만들지 않음(P10) | `rent-*.json`은 3개(rents·rent-compare·rent-ranges) |
| 고시·사업 `gosi.json` + pretotype 파이프라인 | `public/data/gangnam/gosi.json`(`import:gosi`가 `../propedia-pretotype-main`에서 읽음), **저장소 안 미래 사업 파이프라인** `scripts/future/`·`data-src/future/*.yaml`·`data-src/manual/gosi-inbox.yaml` → `future-projects.json`, 쉬운 말 `gosi-plain.json`, 원문 쪽 이미지 `public/data/pages/` | 고시 칩·상세 타임라인, A17 확대 | 그대로 + 확대 | `import:gosi`는 상위 폴더의 pretotype 저장소를 찾는다 — **복제본 위치에서도 `../propedia-pretotype-main`이 있어 지금은 동작**. 고시 원문 url 없는 항목 5건(future:check 경고) | 고시 확대(A17)는 pretotype 파이프라인보다 **저장소 안 `gosi-inbox.yaml` + `gosi:fetch`·`gosi:extract`(P36)** 쪽이 이미 있다 |
| 교육(`complex-education.json`, `school-zones.geojson`, 학원 OA-23036) | `public/data/gangnam/complex-education.json`·`school-zones.geojson`, 빌드 `scripts/education/`, 판정 `src/engine/education.ts`, 항목 `src/config/education.ts` | 소프트 조건(초등 도보권·학원가) | 그대로 | "도보권" 단정 금지(직선 n m, P17). 어린이집·유치원 자료 없음. 학원 OA-23036은 SEOUL_OPEN_DATA_KEY 필요 | 학원은 별도 파일이 아니라 `complex-education.json`의 `academies`(r500·r1000·분야별) |
| 중개사무소(`brokers.json`, `brokers-detail.json`, OA-23037) | `public/data/gangnam/brokers.json`·`brokers-detail.json`, 빌드 `scripts/brokers/` | 통화 대상, 상세 사무소 목록 | 그대로(대표자명 비표시 D7 유지) | H-03 confirmed + 결정 D7-a(표시 안 함). H-51(이용 조건) waived_preview | 없음 |
| `rules.yaml` + '확인 전' 배지 + rule-badges 테스트 | `data-src/rules.yaml` → `public/data/rules.json`, 배지 `src/components/RuleMark.tsx`·RuleChip·TraceButton, 테스트 `tests/rule-badges.test.tsx`·`tests/helpers/ruleBadges.ts` | 규제·대출 판정, 카드·리포트 배지 | 그대로(유료 전 H-01 필수) | **verified 0/48**. rule-badges 테스트는 S01~S17 시나리오 4개를 그리는 방식이라 새 화면은 테스트를 새로 붙여야 함 | 없음 |
| [v5] 신호등 판정, 동별 탭 충족률, P47 조건 칩, P49 좋은 점·아쉬운 점 | 신호등 `src/engine/fit.ts`(classifyComplex·classifyAll) · 충족률 `src/engine/fitCoverage.ts` + `src/features/map/panel/CoverageView.tsx` · 칩 `src/config/preferences.ts`·`src/engine/preferenceJudge.ts`·`src/components/conditions/ConditionChipBar.tsx` · 좋은 점 `src/domain/prosConsRules.ts`·`src/features/map/inspector/ProsConsSection.tsx` | A04 리스트업의 하드·소프트 판정 원형 | 고쳐서 | 판정은 앱·MCP 공용(`domain/linkCount.ts`)이라 고치면 MCP 묶음(`build:mcp`)도 다시 만들어야 함. 테스트 54파일이 fit.ts에 묶여 있음. 기준값 `tests/helpers/fitBaseline.ts` | 충족률은 '동별' 탭 안 **[조건 맞춤순] 보기로 이미 단지 단위 목록**(가격 3묶음 + 까닭 3묶음, 번호·순위 없음)이다. "알아 둘 규칙"은 P54에서 '나에게 중요한 것'(`domain/purposeView.ts`)으로 옮겨짐(D172) |
| 지도(MapLibre·VWorld), [v5] 2D 단지 영역 | `src/features/map/`(약 160파일·2.6만 줄), 영역 `src/features/map/areas/` + `src/config/fitPatterns.ts`, 자료 `complex-footprints.json`·`complex-parcels.json`·`complex-points.json`, 배경 키 `api/map-config.ts`, WMS `api/wms.ts` | A07 상세 미니 지도, A03 단지 매칭 | 고쳐서(축소) | 지도 코드는 원본 지도 저장소에서 옮긴 구조(vendor/map-origin 비교용)라 크고 서로 얽혀 있음 — 미니 지도는 새로 작게 만드는 편이 빠를 수 있음. 배경 지도는 브이월드 키·도메인 등록(H-07) 필요 | A03 단지 매칭은 지도보다 **`complexes.json`의 `complex_id`·`pnu`·`kapt_code`·`apt_seqs`와 `scripts/gangnam/match*`**가 원형이다 |
| [v5] MCP 서버(`get_complex`, `facts_for_ai`, 조건 링크) | `src/mcp/`(tools·server·data·connect), `api/mcp.ts`, 묶음 `api/_lib/mcpBundle.js`(`build:mcp`), 링크 `src/domain/conditionLink.ts` | A03 사실 형식 기준, P2 '① 방식 B' | 고쳐서 | 도구 5개(get_condition_form·build_condition_link·count_matching·get_complex·send_conditions). send_conditions는 Upstash 키가 있어야 켜짐(`.env.local`에 없음). src/domain·engine·lib를 고치면 묶음이 오래돼 verify 첫 단계가 멈춤 | `facts_for_ai`가 계획보다 크다: good·short·rules 외에 purpose_view(P54)·media(P57)·land_price(P58)·plan_massing(P60)·transit(P62). 돈 값은 없음 |
| [v5] '내 AI에게 물어보기' 복사 문장 | `src/domain/askAi.ts`, 버튼 `src/features/map/inspector/ProsConsSection.tsx`, 문구 `src/lib/prosConsCopy.ts`·`purposeCopy.ts`·`purposeViewCopy.ts` | A02 가져오기 프롬프트 | 고쳐서 | 600자 안, 돈 값 없음, 목적·"내 답" 줄 포함(P53·P56). A02는 방향이 반대(사용자 AI → 앱)라 **`src/lib/aiFillGuide.ts`(붙여넣기 안내문)가 더 가까운 원형** | A02 원형은 askAi보다 `aiFillGuide.ts` + `src/domain/aiAnswer.ts`(AI 답 읽기) + `AiFillSheet.tsx`(아래 2절) |
| `callScript.ts`, S16 말하기 스위치 | `src/lib/callScript.ts`(speakable·shortBrokerName·splitQuestions·대본), S16 `src/pages/analyze/S16CallPrepPage.tsx`, 대시보드판 `src/features/interest/InterestFlow.tsx` ③·`talkModel.ts` | A09 대본 미리보기, A11 사람 통화, A14 AI 대본 원형 | 고쳐서 | 사용자가 끈 정보(소득·자산·대출·보증금)는 대본에 넣지 않음(기본 끔). 협상 요령·확인 안 된 숫자 금지(P18) | "말하기 스위치"라는 별도 기능은 없다 — 말로 바꾸는 `speakable`과 '돈 정보 넣기' 켬/끔(기본 끔)이 그 역할 |
| S17 통화 기록·호가 비교 | `src/pages/analyze/S17CallLogPage.tsx`, 계산 `src/lib/callLog.ts`, 저장 store `callLogs`(최대 300건) | A11 결과 입력 폼, A12 호가 vs 추정 범위 | 고쳐서 | 호가 위치는 "추정 범위 안 / 범위보다 n% 위·아래"만(면적 다르면 ㎡당). CSV 내보내기(UTF-8 BOM) 있음 | 없음 |
| S01~S09 입력 화면 | `src/pages/analyze/S01~S09*.tsx`, 설정 래퍼 `src/pages/settings/SettingsPage.tsx` | '③ 직접 입력'(`/pro`) | 그대로(주소만 이동) | 옛 흐름 화면은 AppShell(min-w 900px) 안에서만 그려짐 | **이미 이동돼 있다**: S01 → `/`(대시보드 조건 패널·질문 팝업이 대신), S02~S09 → `/settings/funding?step=Sxx`. `/pro` 주소는 없음 |
| S10~S12, S14, S13 전체 지도 화면 | S10·S11 → `/settings/opportunity`, S12·S13 → `/`(대시보드), S14 `S14FavoritesPage.tsx`(그대로) | 새 흐름에 없음 | `/pro`에 숨김 → P2 정리 | S13 지도·S12 표는 대시보드 코드와 같은 지도 코드를 `DashModeContext`로 나눠 씀 — 떼어 내기 어려움 | S12·S13은 이미 대시보드로 흡수돼 '숨김'이 아니라 '합쳐짐'. 관심(S14) 흐름도 대시보드 '관심' 탭·흐름 카드(P43)로 들어가 있음 |
| zustand persist·마이그레이션·손상 복구 | `src/store/analysis.ts`(키 `propedia-analysis-v1`, 버전 16), `src/store/recovery.ts`, `src/store/sections.ts`, `src/store/uiPrefs.ts`(`propedia-ui`) | 조건 프로필·확인 담기·비로그인 지켜보기 | 그대로 | 마이그레이션 v1~v16이 한 store에 쌓여 있음. 새 제품 키로 갈아타면(A01 이름 변경) 옛 저장값 처리 정책을 정해야 함. 최상위 키를 더하면 `salvageState`의 `known`도 고쳐야 함 | 조건 프로필(값 + 출처 + 잠금, `conditionProfile`)은 이미 있다(P31·P40) |
| 금지어, `wordingAllowlist`, `check:dist`, `check:secrets`, `review:screens`, `release-gates.yaml` | `src/lib/wording.ts`·`src/config/wordingAllowlist.ts`·`scripts/check-dist.ts`·`scripts/check-dist-secrets.ts`·`scripts/review/screens.ts`·`data-src/release-gates.yaml`·`scripts/check-release.ts` | 모든 단계 | 그대로 + 항목 추가 | review:screens는 S01~S17·대시보드 장면 기준(폭 1440·1280·900 + 390 일부). 모바일 우선 제품이면 장면·폭을 새로 짜야 함. `tests/docs-links.test.ts`가 문서 속 H 번호를 검사 | 그 밖에 `check:eol`(CRLF 금지)·셸 편집 막는 훅(`.claude/settings.json` → `scripts/guard/noShellEdit.mjs`)·`verify`(13단계)가 있다 |
| `api/map-config.ts`, `api/parcel-at.ts` | `api/map-config.ts`, `api/parcel-at.ts`(+`api/_lib/parcelAt.ts`·`vworld.ts`·`vworldRequest.ts`·`vworldDomain.ts`·`upstreamRetry.ts`·`upstreamDiag.ts`) | 상세 지도·필지 정보 | 그대로 | `parcel-at`은 서울 `icn1` 지역 고정(vercel.json, P51S). 새 Vercel 프로젝트를 만들면 지역·환경 변수(VWORLD_*)를 다시 넣어야 함. 실패 시 저장된 자료로 대신 보여 주는 장치(P63-1) 있음 | `api/wms.ts`(공식 참고 WMS 중계)도 같은 묶음 |
| 데스크톱 셸(사이드바 7단계, 최소 900px) | `src/components/AppShell.tsx`(min-w-[900px], S14~S17만), `src/components/Sidebar.tsx`, 대시보드 셸 `src/components/DashboardShell.tsx`·`DashTopBar.tsx` | `/pro`에만 | 새 모바일 셸로 대체 | — | **대시보드 셸은 이미 900px 미만 모바일 변형이 있다**(P63-2b D261: 상단 바 두 줄·지도 버튼 한 줄·누름 칸 44px, `narrowWindow.ts`). 7단계 사이드바는 S14~S17 옛 흐름에만 남음 |

## 2. 표에 없지만 쓸 만한 자산 (추가한 행)

| 자산 | 실제 경로 | 새 기능(A 번호) | 방식 | 걸리는 점 |
|---|---|---|---|---|
| 조건 양식 한 곳(항목 34개 이름·묶음·질문·선택지) | `src/domain/conditionForm.ts`(`toFormSchema`), 출처 5가지 `src/domain/conditionSources.ts`, 자동 채움 `src/domain/deriveConditions.ts`, 빈 칸 질문 `src/domain/pickQuestions.ts`·`src/components/conditions/QuestionPopup.tsx`, 패널 `ConditionPanel.tsx` | A02 조건 프로필 | 고쳐서 | 돈·대출 칸은 AI 경로로 받지 않음(D67). 화면 코드에 조건 이름 글자를 박으면 테스트가 막음 |
| 조건 가져오기 세 길(링크·붙여넣기·6자리 연결 코드) | 링크 `src/domain/conditionLink.ts`(`#c=2.`)·`src/lib/linkApply.ts`·`LinkPreview.tsx`, 붙여넣기 `src/lib/aiFillGuide.ts`·`src/domain/aiAnswer.ts`·`src/lib/pasteFlow.ts`·`AiFillSheet.tsx`, 연결 코드 `src/mcp/connect.ts`·`api/connect/*`·`src/lib/connectClient.ts`·`ConnectCodeTab.tsx` | A02 가져오기 | 그대로(입구만 고쳐서) | 연결 코드는 Upstash 환경 변수가 있어야 켜짐. AI 값은 basis said/inferred + why(60자), user·said를 덮지 못함 |
| 목적 4종(`purpose`) | `src/domain/purpose.ts`, 화면 `src/components/conditions/PurposeCards.tsx`·`PurposeChip.tsx`, 저장 store `purpose`(v15), 활용 방식 미리 고르기 `src/lib/purposeStore.ts` | A02 질문 1·4로 흡수 | 고쳐서 | **목적은 판정을 바꾸지 않는다**(D171·D221) — 정하는 것은 활용 방식 기본값뿐. 이 원칙을 유지할지 A02에서 정해야 함 |
| 목적별 규칙 `persona-rules.yaml`·유형 칩 `type-lenses.yaml` | `data/rules/persona-rules.yaml`·`type-lenses.yaml` → `public/data/persona-rules.json`·`type-lenses.json`(`build:persona-rules`, 검사 `check:persona-rules`), 화면 `src/domain/purposeView.ts`·`PurposeViewSection.tsx`, 유형 칩 `src/engine/typeLens.ts`·`TypeLensSection.tsx` | A04 소프트 조건으로 흡수, A07 상세 '나에게 중요한 것' | 고쳐서 | 문장 39개 H-57 '영현 일괄 승인(프로토타입)'으로 confirmed — 원문 대조·전문가 검토 생략 상태. 숫자 없는 문장만(검사가 막음) |
| "더 알려 주기" 범주 답 | `src/domain/purposeAnswers.ts`, `src/features/map/inspector/PurposeFollowUp.tsx`, store `purposeAnswers`(v16) | A02 질문 흡수 | 참고 | 이 기기에만 저장, 링크·프로필·판정에 안 들어감(P56) |
| 유리 상자(멀리 보기 묶음 수) | `src/features/map/map/fitPills.ts`·`pillImage.ts`, 빨강·회색 숨김 `fitPins.ts` `splitFarPins` | 새 흐름에 없음(지도 축소) | 버림(참고) | 캔버스 그림으로 그리는 방식(글꼴 없음)이 특이 — 미니 지도에서는 필요 없을 것 |
| 동별 집계 | `src/domain/dongCounts.ts` `selectDongCounts`, `src/features/map/panel/DongTab.tsx` | A04 리스트 묶음(동 필터) | 참고 | 순위·크기 차이 표시 금지 |
| 관심 단지 → 중개사 → 대화 준비 흐름 카드 | `src/features/interest/`(InterestFlow·InterestTab·talkModel·useInterestData), 체크 store `interestAsked` | A08~A11 확인 요청·통화 흐름 | 고쳐서 | 돈 정보 기본 끔. 관심 단지·체크는 링크·요청에 담지 않음 |
| 계획 사업·계획 모형·조감도 | `src/domain/planOutlook.ts`, `src/features/map/future/`(massing 포함), `data-src/future/`, `data-src/manual/massing/`, `data-src/manual/renderings.yaml`, `src/domain/media.ts` | A07 상세 '계획대로 되면', A17 | 고쳐서(필요한 부분만) | H-55(조감도 권리)·H-56(미래 건물 검토) open. 은마·도곡 2곳만 모형 있음. 원자료 `_sources/`는 git 밖·재배포 금지 |
| 공시지가 추이 | `public/data/gangnam/complex-land-price.json`, `data-src/land-price/`, `src/components/landPrice/` | A07 상세 | 그대로 | 원/㎡만, 시세 비교·비율 금지(D208·D209). H-60 confirmed(일괄 승인) |
| 가까운 역·걷는 시간 | `public/data/gangnam/complex-transit.json`·`complex-station.json`, `src/components/transit/TransitSection.tsx`, `src/config/station.ts` | A04 소프트 조건(역 가까움), A07 상세 | 그대로 | 직선 ÷ 80m/분 어림(우회 계수 없음) |
| 평형 정보·K-apt 세대 구성 | `public/data/gangnam/complex-areas.json`, `src/engine/areaInfo.ts`, `src/components/area/` | A07 상세 | 그대로 | 평 환산·"인기 평형" 금지(D100) |
| 건물 나이 | `src/engine/age.ts`, `public/data/gangnam/complex-buildings.json`, `src/components/age/` | A04 소프트 조건(신축·준신축), A07 상세 | 그대로 | 연한 규칙 `building.*` 확인 전. '재건축 가능' 금지 |
| 단지 대표점·위치 없음 처리 | `public/data/gangnam/complex-points.json`(`build:points`), `src/features/map/joinComplexes.ts` | A03 단지 매칭, A04 | 그대로 | 위치 없음 69곳(아파트 19·오피스텔 50) |
| 면책 문구·옛 주소 처리 | `src/lib/disclaimerCopy.ts`(영현 승인 문장 그대로), `src/lib/hostMeta.ts`(canonical·옛 주소 noindex) | 모든 단계 | 고쳐서 | 면책 문장은 승인 초안과 글자 대조 테스트(`tests/p63-2-disclaimer`) — 새 제품 문장은 다시 승인 필요. hostMeta의 기준 주소는 새 Vercel 프로젝트 주소로 바꿔야 함 |
| 숫자 일치 표식·전 화면 스모크 | `src/components/NumMark.tsx`·`tests/cross-screen-numbers.test.tsx`, `tests/smoke-all-1~4`·`tests/helpers/smokeHarness.tsx` | 모든 단계 | 참고 | S01~S17 기준이라 새 화면에 맞게 다시 짜야 함 |
| verify·공개 절차 | `scripts/verify.ts`, `docs/review/RELEASE_RUNBOOK.md`·`POST_RELEASE_CHECK.md`, `npm run release:rehearse`, `scripts/review/myTodo.ts`(영현 할 일) | 모든 단계 | 그대로 | verify 약 4~6분. 운영 주소·프로젝트 이름이 문서·코드(`DEFAULT_PUBLIC_ORIGIN` = `propedia-prototype-mcp.vercel.app`)에 박혀 있어 A01에서 바꿔야 함 |

## 3. 정리 — '계획과 다름' 요약

1. DSR·LTV·가격 구간 한도는 `finance.ts`가 아니라 **`loan.ts`**, 최대 매입가는 **`maxPrice.ts`**.
2. `fundsNeeded`는 `opportunity.ts`가 아니라 **`funding.ts`**.
3. 역·교육 거리는 화면 계산이 아니라 **빌드 때 만든 파일**(`complex-station`·`complex-transit`·`complex-education`).
4. 고시 확대는 pretotype 파이프라인 말고 **저장소 안 미래 사업 파이프라인**(`gosi-inbox.yaml`·`gosi:fetch`·`gosi:extract`)이 이미 있다.
5. 단지 단위 목록은 **이미 있다** — '동별' 탭 [조건 맞춤순](`fitCoverage.ts`·`CoverageView.tsx`).
6. "알아 둘 규칙"은 P54에서 **'나에게 중요한 것'(`purposeView.ts`)**으로 옮겨졌다.
7. `facts_for_ai`가 계획보다 크다(purpose_view·media·land_price·plan_massing·transit).
8. A02 원형은 askAi보다 **붙여넣기 안내·AI 답 읽기·링크·연결 코드**다.
9. S16 "말하기 스위치"는 따로 없다(`speakable` + 돈 정보 켬/끔).
10. S01~S13은 이미 P38에서 대시보드·설정으로 **합쳐지거나 숨겨져** 있고, `/pro`는 없다.
11. 대시보드 셸은 이미 **900px 미만 모바일 변형**이 있다.
12. P52~P56(유리 상자·목적 4종·`persona-rules.yaml`·유형 칩·더 알려 주기)이 **원본에서 이미 진행·공개됐다** — 새 계획의 "원본에서 P52~P56 진행 안 함"과 다르다.

## A07 결과 — 단지 상세가 다시 쓴 것 (docs/pivot/COMPLEX_SCREEN.md)

`/pro` 화면 부품은 **하나도 고치지 않았다**(`/pro` 모양 변화 없음 — 전체 화면 검사 `/pro` 절로 확인).

| 상세 섹션 | 원래 부품·함수 | 결과 | 까닭 |
|---|---|---|---|
| 추정 범위 | 인스펙터는 글자 `formatRange`뿐(그림 부품 없음) | 글자 그대로 + 막대 그림 새로(RangeBar) | 지시의 "추정 범위 그림 부품"이 원본에 없음 |
| 실거래 차트 | `features/map/inspector/AptChart` | **그대로**(지연 묶음) | 자료는 `/pro`의 원본 지도 스냅샷 대신 사실 `trade.{band}.sales_36m`(D314 — 읽기 훅이 react-query라 지도 밖에서 못 씀) |
| 전월세·공시가격 | 인스펙터 전용 부품 없음(단지별 표는 계산에만 쓰임) | 사실 파일 값으로 새 표 | — |
| 살 수 있나 | `computeListupMoney`·`computeFunding`·`fundsNeeded`·`computeFundingMix` | **그대로**(감싸서 — lib/complexAfford·app/complex/affordModel) | `FundingMixSection` 화면은 DSR %를 보여 결과 금액만 새 표로 |
| 내 조건으로 보면 | `/list` 카드 `CondRows`·`excludeSentence` | **그대로**(내보내기만 더함) | — |
| 나에게 중요한 규칙 | P54 `domain/purposeView purposeViewOf` | **함수 그대로**, 부품(`PurposeViewSection`)은 감싸지 못함 | 부품이 지도 화면이 계산한 FitResult를 받아야 함 |
| 교육 | `EduCard`(S13 안, 내보내지 않음) | 사실 `edu.*`로 새 줄 | 원래 부품이 지도 store를 읽음 |
| 교통 | `components/transit/TransitSection` | 자료·로더(`transitLoader`)만 그대로, 줄은 새로 | 원래 부품이 "걸어서 약 n분"을 보임(새 흐름 금지) |
| 고시 타임라인 | `domain/projectStages PROJECT_STAGES`·`stageIndex` | **그대로** | `StageLine`은 내보내지 않음 |
| 중개사무소 | `engine/brokersNear` + brokers.json | **그대로**(거리순) | S15 `BrokerRow`는 대표자를 보여 쓰지 않음 |
| 미니 지도 | `MapView`(지도 store·react-query에 묶임) | 새 작은 지도(MiniMap, 같은 배경 키·`basemapTileSources`) | REUSE_MAP 2행 예상대로 |
