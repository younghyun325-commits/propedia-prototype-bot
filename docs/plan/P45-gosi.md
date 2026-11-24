# P45 고시 원문 쪽 이미지·"쉽게 말하면"·화면 검사 실패 세기

기준: 수정 계획 v4 P45(docs/plan/V4_PLAN-excerpt.md), V3_PLAN 5절 표 3번·5-2, 결정 D105~D110(docs/review/DECISIONS.md). 고치기 전 조사는 [P45-gosi-survey.md](P45-gosi-survey.md).
판정(fit.ts)·신호등·나이 기준·규칙 숫자·평형대 경계·gosi.json·public/data/map 스냅샷·MCP 묶음은 바꾸지 않았다(tests/p45-unchanged).

## 1. 화면 검사 실패 세기(D105)

- `scripts/review/failMarkers.ts` 한 곳: `CheckTally`(절마다 통과·실패 수), `scanReport`(보고서 표 결과 칸 `FAIL_COLUMNS` + 늘 실패인 글 `FAIL_TEXT` + 요약 줄 "문제 n건"), `writtenReports`(이번 실행·이 모드가 쓴 보고서), `finalSummary`.
- 끝 요약: `단계 n · 단계 예외 a · 검사 실패 b · 시간 s초`, 종료 코드는 a + b > 0이면 1. 실패면 보고서 파일과 줄을 출력.
- 설명 칸(무엇·내용·캡처·상태·파일·화면)의 글은 실패로 보지 않는다(예: VIEW_P37 "보기 시점 버튼 없음"은 설명). 칸 안 `|` 글이 있으면 결과 칸을 오른쪽부터 맞춘다.

## 2. 원문 쪽 이미지(D106·D107)

- `npm run import:pages`(scripts/import-pages.ts, 계획은 scripts/pages/plan.ts 순수): 원본(PRETOTYPE_DIR → ../propedia-pretotype-main) `public/pages/<doc>/p###.jpg`에서
  이 앱이 가리키는 쪽 ∩ 대상 문서 종류만 `public/data/pages/<doc>/p###.jpg`로 바이트 그대로 복사, `manifest.json`(source·rule·pages[path·bytes·sha256]·skipped·excluded_docs).
- 가리키는 쪽 = gosi.json 항목·사업 사실·기한·이력·검수 대기 + public/data/map 안 `{doc_id, pdf_page}` + 등록함 피드·미래 사업 파일.
- 결과(원본 8ae7582):

| 문서 | 종류 | 쪽 | 바이트 |
|---|---|---|---:|
| D1 | gongram | 1·2·4·5·7·15·18 | 860,586 |
| D5 | designation | 1·4 | 255,433 |
| D6 | designation | 1 | 138,889 |
| D7 | designation | 1·2 | 195,819 |
| D9 | gongram | 1·2·3·6·8·9·10·12 | 1,068,446 |
| D10 | restriction | 1·3 | 204,629 |
| 합계 | | 22쪽 | 2,723,802 |

  건너뜀 22: D2 plan 12 · D3 plan 4 · D4 plan 4 · D8 press 2. missing_in_origin·too_large 0. DI 3건은 가리키는 쪽이 없고 원본에도 이미지가 없다.
- 근거 창(src/features/map/ui/EvidenceModal.tsx): 그림 = 자료 `page_image`(지금 늘 null) → `pageImageUrl(doc_id, pdf_page)`(src/lib/pageImage.ts) → 없음.
  manifest는 근거 창을 처음 열 때 한 번(첫 화면 요청 0). 계획서·보도자료면 "계획서·보도자료는 원문 주소에서 볼 수 있어요." + 원문 주소(있을 때, 새 창).
  `loading="lazy"`, alt "짧은 제목 n쪽 원문". 확대·이동·이전/다음 그대로(칸마다 다시 정함).
- 사업 카드 핵심 숫자(FutureCard CoreStats): 출처 고시 번호 → 문서(gosi-plain.json docs) → 그 쪽 이미지가 있으면 근거 창으로. 없으면 P37 그대로(지금은 모두 url null이라 글만).
- check:dist: 옛 원본 주소 모양 `/pages/D…`(글)·`pages/D…`(파일 위치)는 계속 막고, `data/pages/`는 manifest 목록 파일만 허용(`checkPagesDir`).
- MCP 함수 includeFiles(`public/data/{*.json,products/*.json,gangnam/*.json}`)에 들어가지 않는다.

## 3. "쉽게 말하면"(D108·D109·D110)

- 원고: ① `src/config/gosiExplain.ts` 종류 6줄(plan은 늘 "계획은 바뀔 수 있어요.") ② `data-src/manual/gosi-plain.yaml` 건별 10건(D1·D2·D3·D4·D5·D9·D10·DI 3건). 모두 검토 전(H-52).
- `npm run build:gosi-plain`(predev·prebuild, scripts/build-gosi-plain.ts + scripts/gosiPlain/check.ts) → `public/data/gangnam/gosi-plain.json`(rule·source·docs 13건 머리·plain 10건, 실행 시각 없음).
  검사 5가지: ① 대상 10건(= gosi.json 문서 − regulationLinks) ② 줄 1~2·줄마다 공백 뺀 45자 이하 ③ 숫자는 근거 항목 summary·evidence / 사업 사실(이름·다른 이름·위치·facts) / 문서 제목(doc: true)에 있음
  ④ 금지어(앱 공통 + 호재·유망·오를·예정·전망)·날짜 모양 없음 ⑤ 근거 참조가 gosi.json에 있음(빈 근거 금지, 검토 끝이면 검토자·날짜).
- 화면(src/features/map/ui/GosiPlainBox.tsx, 문구 src/lib/gosiPlainCopy.ts): 머리 "쉽게 말하면" + "쉬운 설명(검토 전)" → ① → ② → ③ 관계(있을 때, link_basis 문구) → ④ "자세한 내용은 원문에서 확인할 수 있어요." + [원문 보기], 최대 4줄.
  D6·D7·D8은 ①·② 대신 `regulationText(reg, 'inspector', today)` "이름 — 범위"(D109). 상자 아래 "참고용 설명이며 투자나 법률 판단의 근거가 아니에요."(바닥 고지가 상자 자리에서 보이지 않아서).
  자료는 상자를 처음 그릴 때 받는다. 못 받으면 "쉬운 설명을 불러오지 못했어요." 한 줄.
- 자리(대시보드만, 옛 흐름 S13은 그대로): 근거 창 오른쪽 위(단추 없음) · 고시 상세 인스펙터(D5·D10) 제목 아래 · 규제 인스펙터(D6·D7·D8) 맨 위 · 사업 카드 '개요' 안 "현재 단계 근거" 아래.
  사업 카드 기본 상태에 두면 인스펙터 180자 > 160자라 근거 줄과 같은 접힌 '개요' 안에 둔다(D-3). 지도 선택이 없던 D2·D3·D4·DI 고시 줄은 누르면 근거 창(src/features/map/ui/openDocEvidence.ts).
- ③ 관계 줄은 지금 상세 자리 넷 모두 "한 단지·필지" 맥락이 없어 실제로 보이는 곳은 없다(함수·테스트만, 필지 패널 고시 층은 목록이라 상자를 넣지 않음).

### 건별 원고 10건(검토 전)

| 문서 | 줄 | 근거 |
|---|---|---|
| D1 | 한양7차 아파트를 다시 짓기 위한 정비구역과 정비계획의 안이에요. | 사업 apgujeong-6-1-hanyang7 |
| D2 | 강남구 생활권의 발전 방향을 정리한 서울시 계획이에요. | 문서 제목 |
| D3 | 정비사업에서 용적률 기준을 어떻게 정할지 적은 서울시 계획이에요. | D3-06·D3-07·D3-08 |
| D4 | 공동주택을 다시 지을 때 경관과 높이를 살피도록 한 서울시 계획이에요. | D4-03 |
| D5 | 압구정 아파트지구를 토지거래허가구역으로 다시 정한 공고예요. | D5-01 |
| D9 | 대청마을 북측을 모아타운으로 함께 정비하려는 관리계획의 안이에요. | 사업 ilwon-daecheong-north-moatown |
| D10 | 대치동 506번지 일대의 개발행위허가 제한을 연장한 고시예요. | D10-01 |
| DI-seoul-2025-655 | 은마아파트 재건축 정비계획을 바꿔 정한 서울시 고시예요. | 문서 제목 |
| DI-gn-2026-80 | 은마아파트 재건축 정비계획의 작은 부분을 바꾼 강남구 고시예요. | 문서 제목 |
| DI-seoul-2026-169 | 도곡개포한신 재건축 정비계획을 바꿔 정한 서울시 고시예요. | 문서 제목 |

## 4. 글자 예산(review:screens P45 절, 공백·이름 제외)

| 자리 | gosi-plain(120) 최대 | 비고 |
|---|---:|---|
| 근거 창 D1 / D9 / D2 / DI | 83 / 84 / 81 / 74 | 1280·900 × 보통·크게 |
| 고시 탭 D1 → 사업 카드 개요 | 83 | 900·1280·1440 × 3단계 |
| 고시 상세 D10 | 80 | |
| 규제 D7 인스펙터 | 38 | regulationText 한 줄 |
| 한양7차 사업 카드 기본(inspector 160) | 101 | 상자는 접힌 '개요' 안이라 기본 상태 그대로 |

상자를 카드 기본 상태(숫자 칸 아래)에 두었을 때 대청마을 카드 inspector는 180자(> 160)였다(tests/p39-project-card) → ③ 관계 줄이 없어 뺄 것이 없어 자리를 '개요' 안으로 옮겼다.

## 5. 보류(D110)

v3 5절 5번 '이 구역은?' 카드(H-06 참고 레이어·WMS 꺼짐), 6번 주변 1km 계획 목록(계획 요약은 사람이 써야 함), 등록함 DI PDF → 쪽 이미지(Node 캔버스 새 패키지 필요, 조사만).
