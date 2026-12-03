# 배포 관문 결정 시트 (P25, 2026-11-16)

## 번호 바뀐 기록 (DS5-5 P0-3, D501)

지시서·계획서가 부른 번호와 이 저장소 번호가 달랐던 경우를 이 표 한 곳에 모은다. **앞으로 지시서는 이 저장소 번호(HUMAN_TODO.md·release-gates.yaml)를 따른다.**
번호는 한 번 정하면 바꾸지 않는다(P23) — 지시서 번호가 이미 쓰인 번호면 저장소의 "가장 큰 번호 다음"을 쓴다.

| 언제 | 지시서·계획서가 부른 번호 | 이 저장소 번호 | 무엇 | 까닭 |
|---|---|---|---|---|
| P22 | 14번(새 관문) | H-14 · 옛 14~49번을 한 칸씩 밀어 15~50번 | 은행 로고 상표 | 그때는 연속 번호 검사가 있어 밀었다(P23에서 "번호 고정"으로 바꿈, 이후 밀지 않음) |
| P29 | 계획서 v3 8장의 예정 번호 | H-52 | 쉬운 설명 원고 검토 | 예정 번호가 이미 쓰임 → 가장 큰 번호 다음 |
| P30 | 계획서 v3 8장의 규제 관문 예정 번호 | H-53 | 규제 정보 원문 대조 | 같은 까닭 |
| P34 | 계획서 v3 8장의 52번 | H-54 | 건축물대장·GIS 건물 자료 | 52번은 P29에서 씀 |
| P52 | 계획서 v5.2 3-4절의 55번 | H-57 | 목적별 규칙 확인 | 55번은 P36(조감도 권리)에서 씀 |
| P52 | 계획서 v5.2 3-4절의 56번 | H-58 | 경매 정보 쓰는 방법 | 56번은 P36(미래 건물 검토)에서 씀 |
| DS5-3 | 지시서의 80번·81번 | (열지 않음) | — | 그 단계에서 관문이 필요 없게 끝남 |
| DS5-4 | 지시서의 82번 | H-80 | 주소 → 좌표 키(점 없는 3곳) | 80·81번을 열지 않아 다음 번호가 80 |

열린 배포 관문(`data-src/release-gates.yaml`)마다 **영현님이 무엇을, 어디서, 어떻게 확인하면 닫히는지** 적었다. 번호는 HUMAN_TODO.md와 같다(`H-nn`, 바꾸지 않음).
이 시트는 결정을 돕는 문서다. 이 문서를 고쳐도 관문 상태는 바뀌지 않는다 — 상태는 영현님 답을 받은 뒤 `release-gates.yaml`에 옮긴다(다음 작업).

- 확인할 곳은 **저장소 문서에 이미 적힌 주소만** 썼다. 주소가 저장소에 없으면 "기관명 + 찾을 말"로 적었다.
- 이용 조건(권리) 관문에는 "허용됨"이라고 적지 않았다. 원문에서 확인할 문장 유형만 체크 칸으로 두었다.
- 미리보기 배포 = 정식 공개 전에 Vercel 미리보기 주소로 올려 보는 것. 미리보기에서 보류하려면 관문이 `preview_waivable: true`여야 하고, 영현님이 `status: waived_preview`·`waived_on`·`waived_by`·`reason`을 채운다
  (`npm run check:release -- --preview`가 읽는다, [DEPLOY_PREP.md 8](../DEPLOY_PREP.md#8-미리보기-배포--정식-공개-두-단계)).
- **공개 범위가 링크를 아는 사람으로 한정되어도 배포는 배포다.** 미리보기 주소도 인터넷에서 열리고, 받은 사람이 다시 전할 수 있다.

## 요약

> **P26(2026-11-16) 답 반영**: H-08 confirmed, 미리보기 보류 9건(H-01·H-02·H-04·H-05·H-06·H-09·H-10·H-14·H-51 → `waived_preview`), H-13 (a)+bundle(P26에서 실행, confirmed), H-12 GitHub push 대기(이력 검사 멈춤 조건 `.env.example`)·Vercel 연결 대기. 미리보기에서 남은 막힘은 H-07·H-12.

H-03(P24)·H-11(P25)은 끝났다. 열린 관문은 13개.

| 관문 | 종류 | 미리보기에 필요 | 정식 공개에 필요 | 예상 시간 |
| --- | --- | --- | --- | --- |
| H-01 규칙 18개 원문 대조 | 내용 | 보류 가능 | 필요 | 120분 |
| H-02 "확인 전" 표시 점검 | 내용 | 보류 가능 | 필요 | 20분 |
| H-04 ECOS 이용 조건 | 권리 | 영현님 판단(보류 가능으로 둠) | 필요 | 20분 |
| H-05 교육 자료 이용 조건 | 권리 | 영현님 판단(보류 가능으로 둠) | 필요 | 30분 |
| H-06 참고 레이어 공공누리 4유형 | 권리 | 영현님 판단(보류 가능으로 둠) | 필요 | 20분 |
| H-07 브이월드 주소 등록·환경 변수 | 기술 | **필요**(보류 불가) | 필요 | 30분 |
| H-08 원칙 1 예외 승인 | 운영 | **필요**(보류 불가) | 필요 | 10분 |
| H-09 요청 제한 방식 | 운영 | 보류 가능(지금 방식 (a)) | 필요 | 20분 |
| H-10 골드셋 53개 | 내용 | 보류 가능 | 필요 | 90분 |
| H-12 저장소·Vercel 연결 | 기술 | **필요**(보류 불가) | 필요 | 30분 |
| H-13 백업 브랜치·이력(D6) | 운영 | **필요**(보류 불가) | 필요 | 10분(+ 이력 정리 시 20분) |
| H-14 은행 로고 상표 | 권리 | 보류 가능(또는 `bankLogos=false`) | 필요 | 40분 |
| H-51 OA-23037 이용 조건 | 권리 | 영현님 판단(보류 가능으로 둠) | 필요 | 20분 |
| H-52 쉬운 설명 원고 검토(P29) | 내용 | 보류 가능("쉬운 설명(검토 전)" 표시) | 필요 | 60분 |
| H-53 규제 정보 원문 대조(P30) | 내용 | 보류 가능("확인 전" 표시) | 필요 | 40분 |
| H-54 건축물대장·GIS 건물 자료(P34) | 권리·내용 | **끝남 2026-11-23**(영현 결정 "전부 허용", 건물 파일 배포) | — | — |
| H-55 조감도·이미지 권리(P36) | 권리 | 조건부 통과(이미지 파일 0개면 막지 않음, 기계 확인) | 필요 | 건당 10분 |
| H-56 미래 건물 검토(P36) | 내용 | 조건부 통과(결과 파일에 검토 상태가 있으면 막지 않음, 기계 확인) | 필요 | 사업당 30분 |
| H-57 목적별 규칙 확인(P52 문서 등록, 계획서 v5.2의 "H-55") | 내용 | **막음**(확인 전 규칙이 남아 있으면 — `check:release` 동작은 P53) | 필요 | 60분 |
| H-58 경매 정보 쓰는 방법(P52 문서 등록, 계획서 v5.2의 "H-56") | 권리 | 막지 않음(기록만) | 막지 않음(기록만) | 15분 |
| H-60 공시지가 데이터 확인(P58, 원칙 5 예외) | 권리·내용 | **막음**(SOURCE.json verified true + checked_on 전까지) | 필요 | 25분 |

> **번호(P52)**: 계획서 v5.2 3-4절은 새 관문을 "H-55·H-56"이라 불렀지만 그 번호는 P36에서 이미 썼다(번호 고정 규칙, P23). 이 저장소에서는 다음 새 번호 **H-57·H-58**이다.
> 둘 다 `data-src/release-gates.yaml`에는 아직 없다(P53에서 H-57을 넣고 막는 동작을 붙인다). → P53: H-57을 넣었다(H-58은 기록만이라 넣지 않음).

"보류 가능"은 `preview_waivable: true`라는 뜻이다. 보류할지는 영현님이 정하고, 보류하지 않으면 확인해서 닫는다.

### 미리보기 배포까지 영현님이 꼭 할 일 (최소 집합, 순서대로)

1. **H-08** 원칙 1 예외(배경 타일·필지 조회 서버 함수)를 받아들일지 정한다 — 받아들이지 않으면 S13 배경·필지 조회를 끈 채로 올려야 해서 다른 작업이 필요하다.
2. **H-13 + D6** 백업 브랜치를 지울지, 이력을 그대로 올릴지(a) 정리된 새 이력으로 올릴지(b) 정한다 — 첫 push 전에 정해야 한다.
3. **H-12** GitHub 로그인(`gh auth login`) → 비공개 저장소 → push(H-13 결정대로) → Vercel 프로젝트 연결, `vercel.json`에 초안(적어도 `X-Robots-Tag: noindex`)을 반영할지 정한다.
4. **H-07** 미리보기 주소가 정해지면 브이월드 두 키에 그 주소를 등록하고 Vercel 환경 변수 3종을 넣는다.
5. 보류 가능 관문 9개(H-01·H-02·H-04·H-05·H-06·H-09·H-10·H-14·H-51)마다 이 문서의 답 칸에 "확인 / 미리보기 한정 보류 / 막음"을 적는다.
   권리 관문 4개(H-04·H-05·H-06·H-51)는 미리보기도 배포라는 점을 보고 정한다.
6. 다음 작업에서 답을 `release-gates.yaml`에 옮긴 뒤 `npm run build` → `npm run check:release -- --preview`가 통과해야 미리보기 배포를 한다.

---

## H-01 숫자를 내는 미검증 규칙 18개 원문 대조

- 종류: 내용
- 닫는 방법: [docs/RULE_VERIFICATION.md](../RULE_VERIFICATION.md) 카드를 **민감도 큰 순서**대로 본다:
  `tax.interest_income.rate` → `cap.price_band` → `dsr.stress.capital_variable` → `dsr.cap.tier1` → `assumption.credit.dsr_calc` → `assumption.existing.credit` → `assumption.existing.mortgage` →
  `assumption.existing.other` → `assumption.mortgage.default` → `credit.over_100m` → `dsr.cap.tier2` → `ltv.regulated.first_buyer` → `ltv.regulated.multi_home` → `ltv.regulated.no_home` →
  `realization.apt.2026` → `realization.house.2026` → `realization.land.2026` → `region.regulated`.
  카드마다 `source_hint`(찾을 법령·기관 이름과 말)가 있다. 원문 찾을 곳(HUMAN_TODO H-01): 10·15 주택시장 안정화 대책 보도자료, 금융위원회 DSR·스트레스 DSR 자료, 소득세법·지방세법.
  가정 5개(`assumption.*`)는 원문이 아니라 Propedia 계산 가정이라 근거(왜 이 만기·금리인지)를 적는다. 고치는 법은 HUMAN_TODO H-01의 3줄(값이 다르면 새 version 행).
  P46부터 지도 신호등 파랑("대출을 더하면 맞아요")이 이 규칙에 기댄다(`ltv.regulated.no_home`·`cap.price_band`, 연소득을 넣으면 + `dsr.cap.tier1`·`dsr.stress.capital_variable`·`assumption.existing.*` — docs/plan/P46-fit-five.md 2절).
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "18개 원문 대조 끝, rules.yaml verified·verified_on·source_url·verified_by 채움(값이 바뀐 규칙: …)"
  ```
- 미리보기 보류: **가능**. 18개는 화면에서 숫자 옆·같은 카드에 "확인 전" 배지가 붙고(P20 A, P23 D5), 그 표시가 빠지지 않는다는 것은 H-02가 보장한다.
- 걸리는 시간: 약 120분(전문가 확인 포함하면 더)
- 영현님 답: `확인 / 미리보기 한정 보류 / 막음` → **미리보기 한정 보류 — 화면에 확인 전 표시 (2026-11-16, 대화로 결정 → P26에서 waived_preview로 옮김)**

## H-02 미검증 규칙이 화면에 "확인 전"으로 보이는지 점검

- 종류: 내용
- 근거(지금까지 한 것):
  - `tests/rule-badges.test.tsx` 시나리오 4개 × 17화면 = **68건 통과**(`npm run verify`에 포함). 숫자 표식이 있는 카드에 맞는 배지가 있어야 하고, 그 화면에서 읽힌 미검증·null 규칙은 표식이 있거나
    `tests/helpers/ruleBadges.ts` `NOT_SHOWN`에 이유가 있어야 통과한다. 사용처 지도는 [docs/RULE_USAGE.md](../RULE_USAGE.md).
  - 2026-11-16 영현님이 REVIEW_CHECKLIST 전체 검토를 끝냈고 ISSUES.md에 적을 문제가 없었다(H-11). 검토 중 "확인 전" 표시가 빠진 곳을 찾지 못했다.
- 닫는 방법: 위 두 근거로 닫을지 영현님이 정한다. 더 보려면 개발 서버 `/dev/preset` → S03~S13에서 배지가 눈에 잘 띄는지 본다.
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "rule-badges 68건 통과 + H-11 검토에서 빠진 곳 없음"
  ```
- 미리보기 보류: **가능**. 자동 검사가 매 커밋 돈다. 다만 H-01을 보류하려면 이 표시가 근거이므로 H-02는 가능하면 닫는 쪽이 낫다.
- 걸리는 시간: 0분(근거로 닫음) ~ 20분(눈으로 다시 봄)
- 영현님 답: `확인 / 미리보기 한정 보류 / 막음` → **미리보기 한정 보류 — rule-badges 테스트 통과, 검토에서 누락 없음 (2026-11-16, P26 waived_preview)**

## H-04 한국은행 ECOS 이용 조건(KOSPI·금리·환율)

- 종류: 권리
- 닫는 방법: https://ecos.bok.or.kr 에서 이용약관(자바스크립트 화면이라 자동으로 못 읽었다)과 한국은행 저작권정책을 브라우저로 연다. KOSPI(901Y014)는 작성기관이 한국거래소라 그 표시도 본다.
  결과는 [data-src/index-sources.md](../../data-src/index-sources.md)와 /sources 카드("이용 조건 확인 중")에 옮긴다.
  - [ ] 출처 표시 의무(문구·위치)
  - [ ] 상업 이용 가능 여부
  - [ ] 변경(가공·통계 계산) 허용 여부 — indices.json은 원자료가 아니라 연평균·최대 하락폭 같은 계산값만 싣는다
  - [ ] 재배포(파일로 다시 내보내기) 허용 여부 — rates.json에는 월별 금리 값이 있다
  - [ ] 한국거래소 자료(KOSPI)에 따로 붙는 조건
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "ECOS 이용약관 원문 확인: 출처 표시 …, 상업 이용 …, 재배포 … (dataSources.ts 문구 반영)"
  ```
- 미리보기 보류: **영현님 판단**(시트에는 보류 가능으로 둠). 미리보기도 배포다 — 링크를 아는 사람만 보더라도 금리 값이 담긴 파일이 인터넷에 올라간다.
- 걸리는 시간: 약 20분
- 영현님 답: `확인 / 미리보기 한정 보류 / 막음` → **미리보기 한정 보류 — 비영리 비공개 미리보기, 출처 화면 있음 (2026-11-16, P26 waived_preview)**

## H-05 교육 자료 이용 조건 원문 확인

- 종류: 권리
- 닫는 방법: [data-src/education-sources.md](../../data-src/education-sources.md)의 각 데이터셋 페이지를 브라우저로 연다. 지금 기록은 페이지 license·DCAT rights 값으로 읽은 "이용허락범위 제한 없음"이라 원문 문장을 다시 본다.

  | 자료 | 확인할 곳 | 출처 표시 의무 | 상업 이용 | 변경 허용 | 재배포 |
  | --- | --- | --- | --- | --- | --- |
  | 전국초중등학교위치표준데이터 | https://www.data.go.kr/data/15021148/standard.do | [ ] | [ ] | [ ] | [ ] |
  | 초등학교통학구역(SHP) | https://www.data.go.kr/data/15159265/fileData.do | [ ] | [ ] | [ ] | [ ] |
  | 학교학구도연계정보 | 공공데이터포털 + "15159266" | [ ] | [ ] | [ ] | [ ] |
  | 상가(상권)정보 | https://www.data.go.kr/data/15012005/fileData.do | [ ] | [ ] | [ ] | [ ] |
  | 전국도서관표준데이터 | https://www.data.go.kr/data/15013109/standard.do | [ ] | [ ] | [ ] | [ ] |
  | 서울시 학원 교습소정보 | https://data.seoul.go.kr/dataList/OA-23036/S/1/datasetView.do | [ ] | [ ] | [ ] | [ ] |

  학구도 자료(한국교육시설안전원)에 따로 정한 출처 표시 문구가 있는지도 본다. 통학구역은 표시용으로 도형을 줄였다(3m) — 변경 허용 칸과 함께 본다.
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "교육 자료 6종 원문 확인(학구도 출처 문구 …), education-sources.md·/sources 반영"
  ```
- 미리보기 보류: **영현님 판단**(시트에는 보류 가능으로 둠). 미리보기도 배포다.
- 걸리는 시간: 약 30분
- 영현님 답: `확인 / 미리보기 한정 보류 / 막음` → **미리보기 한정 보류 — 같은 이유(H-04) (2026-11-16, P26 waived_preview)**

## H-06 참고 레이어(서울플랜+·의제처리구역) 공공누리 4유형 처리

> **결정됨: 끈 채로(2026-11-30)** — 영현 P63-2d 대화 결정(D266). `FEATURES.refLayers` false 그대로, release-gates.yaml H-06 confirmed, 레이어 ⓘ "이용 조건 때문에 보여 드리지 않아요". 아래는 판단 자료로 남긴다.

- 종류: 권리
- 대상: `public/data/map/layers/ref_seoulplan.geojson`(서울 열린데이터광장 OA-22712, https://data.seoul.go.kr/dataList/OA-22712/S/1/datasetView.do),
  `ref_uije.geojson`(공공데이터포털 + "15082965 의제처리구역"). 둘 다 [docs/map-inventory.md](../map-inventory.md) 기록상 **공공누리 4유형(출처 표시·상업적 이용 금지·변경 금지)**.
- 닫는 방법: 두 페이지에서 유형 표시를 다시 보고, 아래를 정한다.
  - [ ] 출처 표시 의무 — 지금 '참고·비상업' 배지와 /sources 카드 문구로 충분한가
  - [ ] 상업 이용 금지 — Propedia가 상업 서비스로 보일 여지가 있는가(무료 미리보기라도)
  - [ ] **변경 금지 ↔ 가공 표시 충돌**: 이 앱은 ref_seoulplan을 EPSG:5174 → 4326 **좌표 변환만** 했고(map-inventory 4절), 필지 조회에서 점 포함 판정에 쓴다. 지도 위에서는 동 강조(다른 동 도형 빼기)와 흐림을 겹친다.
    좌표 변환·일부만 보이기가 "변경"에 해당하는지 원문·기관에 확인해야 한다(이 시트는 판단하지 않는다).
  - [ ] 재배포 — geojson 파일이 그대로 공개 폴더에 올라간다
  - 선택지: 레이어를 빼고 배포 / 기관에 이용 허락을 받음 / 원문이 허용하는 범위로 확인
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "참고 레이어 2종: (빼고 배포 | 이용 허락 받음 … | 원문 확인 …)"
  ```
- 미리보기 보류: **영현님 판단**(시트에는 보류 가능으로 둠). 미리보기도 배포이고, 4유형은 변경·상업 금지라 다른 자료보다 조심할 이유가 크다.
- 걸리는 시간: 약 20분(이용 허락을 받으면 기다리는 시간 별도)
- 영현님 답: `확인 / 미리보기 한정 보류 / 막음` → **조건부 — 레이어를 가공했으면 미리보기에서 끄고, 원본 그대로면 보류 (2026-11-16). P26 B-3 판정: 가공 있음(강남구 행 고르기·같은 행 빼기·_ 메타 필드·소수 6자리 반올림) → `FEATURES.refLayers=false`, dist에서 두 파일 제외 → waived_preview(reason "레이어 꺼서 배포하지 않음")**

## H-07 브이월드 키에 배포 주소 등록 + Vercel 환경 변수 3종

- 종류: 기술
- 순서:
  1. **H-12** 저장소·Vercel 프로젝트 연결(미리보기 주소가 생긴다)
  2. 미리보기 주소 확인(Vercel 프로젝트 화면의 배포 주소)
  3. https://www.vworld.kr 인증키 관리에서 두 키(배경 WMTS 키, 데이터 API 키)의 서비스 URL에 그 주소를 더한다(지금은 localhost:3000 기준)
  4. Vercel 환경 변수 `VWORLD_WMTS_KEY`·`VWORLD_API_KEY`·`VWORLD_DOMAIN`(데이터 API 키에 등록한 서비스 URL과 같은 값)을 넣는다 — [DEPLOY_PREP.md 1·2](../DEPLOY_PREP.md#2-브이월드-키-등록-h-07)
  5. 일일 호출 한도 확인(필지 1번 = 연속지적도 1 + 토지 3~5회), referrer `same-origin`이라 타일 요청에 Referer가 안 가는 것이 키 확인에 문제인지 본다
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "두 키에 <미리보기 주소> 등록, Vercel 환경 변수 3종, 일일 한도 …"
  ```
- 미리보기 보류: **불가**(`preview_waivable: false`). 등록 전에는 S13 배경 지도가 뜨지 않고 필지 조회가 실패한다.
- 걸리는 시간: 약 30분
- 영현님 답: `확인 / 막음` → **(답 없음 — 배포 주소가 생긴 뒤 등록, docs/deploy/VERCEL_PREVIEW.md)**
- **K1 0건 확인(P63-2 §0-2)**: 2026-11-29, `npm run basemap:check -- https://propedia-prototype-mcp.vercel.app` — WMS 3종(용도지역·지구단위계획구역·지적도) 200 image/png, 거절 시험 3/3, 필지 조회 status=ok, 배경 타일·3D 조건 통과(실패 0). 이 관문은 영현 확인 칸이라 **영현이 닫으면 되는 상태**(Claude는 닫지 않음) — [gates/H-07.md](gates/H-07.md).

## H-08 원칙 1 예외 승인

- 종류: 운영
- 실행 중 바깥으로 나가는 것은 아래 두 가지뿐이다(CLAUDE.md 원칙 1 예외로 적어 둠).

  | 무엇 | 받는 값(브라우저 → ) | 보내는 곳 | 보내지 않는 것 |
  | --- | --- | --- | --- |
  | S13 배경 타일 | 타일 좌표(z·y·x)와 레이어 이름 | 브라우저 → `api.vworld.kr/req/wmts` 직접 | 사용자 입력 전부 |
  | `/api/map-config`(서버 함수) | 받는 값 없음(배경 키를 돌려줌) | 바깥 호출 없음 | — |
  | `/api/parcel-at`(서버 함수) | 쿼리 키 `pnu`(PNU 19자리, 강남구 11680) **또는** `lon`·`lat`(누른 좌표 하나). 그 밖의 키는 400 | 서버 함수 → 브이월드 연속지적도 1회 + 토지이용계획·토지특성·개별공시지가 | 자산·소득·대출·보증금·즐겨찾기·조건·메모 |

- 테스트 근거(`npm run verify`에 포함):
  - `tests/p14-parcel-server.test.ts` "쿼리 키는 lon·lat·pnu만, PNU 19자리·11680", "400은 사유와 함께, 외부 호출 없음", 캐시 10분·500건
  - `tests/p14-screens.test.tsx` "같은 동 PNU 조회 → … 요청 주소에 사용자 입력·즐겨찾기 없음, 네트워크는 허용 목록만"
  - `tests/p13.test.ts` "브라우저 코드(src)에 VWORLD_WMTS_KEY·VITE_VWORLD 키 이름이 없다", `check:dist`(키 이름·브이월드 데이터 API 주소가 dist에 없음), `check:secrets`(키 값)
- 닫는 방법: 위 표를 보고 받아들일지 정한다. 받아들이지 않으면 S13 배경·필지 조회를 끄는 작업이 먼저 필요하다.
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "원칙 1 예외 2건(배경 타일·필지 조회 PNU/좌표만) 승인"
  ```
- 미리보기 보류: **불가로 둠**(`preview_waivable: false`). 미리보기 배포 자체가 이 바깥 호출을 실제로 돌리므로, 승인 없이 올리면 원칙 1을 어긴 상태가 된다.
- 걸리는 시간: 약 10분
- 영현님 답: `확인 / 막음` → **확인 — 서버 함수 2개(PNU·경위도만 VWorld로) 예외 승인 (2026-11-16, P26 confirmed)**

## H-09 서버 함수 요청 제한 방식 결정

- 종류: 운영
- 지금: `api/_lib/parcelAt.ts`의 같은 IP 1초 1회·1분 30회, 캐시 10분·500건이 **함수 인스턴스 메모리** 기준이다([DEPLOY_PREP.md 3](../DEPLOY_PREP.md#3-서버-함수와-요청-제한의-한계-h-09)).

  | 선택지 | 비용 | 설정 난이도 | 효과 |
  | --- | --- | --- | --- |
  | (a) 지금 방식(인스턴스 메모리) | 추가 없음 | 없음(이미 있음) | 약함 — 인스턴스가 여럿 뜨거나 새로 시작하면 따로 센다. 한 사람이 빠르게 누르는 정도는 막지만 여러 인스턴스에 퍼진 요청은 못 막는다 |
  | (b) 호스팅의 방화벽·요청 제한 기능(Vercel Firewall rate limiting) | Vercel 문서 확인(요금제별 제공 여부·한도) | 낮음~중간(대시보드 규칙, 코드 변경 적음) | 인스턴스와 상관없이 경로 단위로 센다 |
  | (c) 외부 저장소 기반 제한(Vercel KV·Upstash 등 공유 카운터) | Vercel 문서·해당 서비스 요금 확인 | 중간(저장소 연결 + 코드 변경 + 키 관리, 새 바깥 호출이라 원칙 1 검토도 필요) | 인스턴스가 공유하는 정확한 제한 |

- 닫는 방법: 정식 공개 때 쓸 방식을 고른다. (b)·(c)는 요금·기능을 Vercel 문서에서 확인한 뒤 정한다.
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "요청 제한: (a|b|c) …"
  ```
- 미리보기 보류: **가능**. 미리보기는 링크를 아는 사람만 써서 호출이 적다 — (a)로 보류하고 정식 공개 전에 정한다.
- 걸리는 시간: 약 20분(문서 확인 포함)
- 영현님 답: `확인 / 미리보기 한정 보류 / 막음` → **미리보기 한정 보류 — 비공개 링크, 인스턴스 메모리 제한 유지 (2026-11-16, P26 waived_preview)**

## H-10 골드셋 53개 확인

- 종류: 내용
- 파일: `evals/goldset/complexes.yaml`(53개, `human_checked` true 맞음 / false 틀림 / null 확인 전)
- 한 건 확인 방법: `npm run dev` → `/dev/goldset` → 항목의 두 이름(실거래 단지·K-apt 단지)·지번·건축연도를 보고 [맞음]/[틀림]/[모르겠음]. 삼익대청아파트(11680-279) ↔ 대청 연결 해제 건도 본다(같은 단지면 name-aliases.yaml).
  끝나면 [YAML 내보내기] → `evals/goldset/complexes.yaml` 덮어쓰기 → `npm run eval:matching` → evals/report.md.
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "골드셋 53개 확인(틀림 n, 모르겠음 n), eval:matching 정확도 …"
  ```
- 미리보기 보류: **가능**. 매칭 정확도는 아직 사람 확인 전이지만 화면은 단지 이름·출처를 그대로 보여 준다.
- 걸리는 시간: 약 90분(건당 1~2분)
- 영현님 답: `확인 / 미리보기 한정 보류 / 막음` → **미리보기 한정 보류 (2026-11-16, P26 waived_preview)**

## H-12 저장소·배포 연결(GitHub·Vercel, vercel.json 반영 결정)

- 종류: 기술
- 원래 목적(P19 배포 관문 목록, P20 release-gates.yaml에서 처음 만듦 — bd3d4f8): 코드가 **비공개** 저장소에 올라가 있고, 그 저장소가 정해진 Vercel 프로젝트에 연결돼
  정해진 브랜치만 운영에 나가며, 운영 응답 헤더(vercel.json)가 정한 대로인지 사람이 확인한다.
- **지금 사실(P63-1, 2026-11-28 확인)** — 아래 2026-11-16 기록보다 이 줄이 맞다:
  - `gh` 로그인됨(younghyun325-commits). GitHub `younghyun325-commits/propedia-prototype-front` **PRIVATE**, 기본 브랜치 `main`(`gh repo view`로 확인).
  - 운영 배포 = Vercel 프로젝트 `propedia-prototype-mcp`, 연결 저장소 = `origin`(위 저장소), 운영 브랜치 = `main`, 운영 주소 = https://propedia-prototype-mcp.vercel.app (P42h D88). `main`은 지시가 끝날 때마다 `v3-mcp`와 같게 맞춘다(D245).
  - 원격 `mcp`(propedia-prototype-mcp 저장소)는 더 이상 배포에 쓰지 않는다(push하지 않음, 지우기·보관은 영현).
  - 루트 `vercel.json`: SPA rewrite · 모든 경로 `X-Robots-Tag: noindex, nofollow` · `X-Content-Type-Options: nosniff` · `Referrer-Policy: strict-origin-when-cross-origin` · `/data/*` 캐시 · 함수 지역(api/wms·parcel-at = icn1) · MCP includeFiles. CSP는 P63-1에서 보고만(Report-Only) 시험.
  - Vercel 환경 변수 목록은 CLI가 없어 이 저장소에서 확인하지 못했다(값 상태는 운영 `/api/map-config`의 `vworld_status` 참·거짓으로만 — P63-1 D246).
- 영현 확인 칸(관문을 닫는 것은 영현):
  - [ ] Vercel 프로젝트 `propedia-prototype-mcp`의 Git 연결이 `propedia-prototype-front` · Production Branch `main`인지
  - [ ] GitHub 저장소가 비공개이고 협업자가 정한 사람뿐인지
  - [ ] 운영 응답 헤더가 위 vercel.json과 같은지(`curl -sI https://propedia-prototype-mcp.vercel.app/`)
  - [ ] 정식 공개 때 `X-Robots-Tag`를 뺄지(지금은 noindex)
- (옛 기록) 2026-11-16 로컬 확인:
  - `gh`(GitHub CLI)는 설치되어 있지만(2.104.0) **로그인되어 있지 않다**("You are not logged into any GitHub hosts").
  - 로컬 저장소에 원격 `origin`(GitHub 주소)이 **이미 적혀 있다**. 원격 추적 브랜치는 없다(받아 오거나 올린 적 없음). 이 원격 저장소가 실제로 있는지·공개인지는 확인하지 않았다(네트워크 안 씀).
- 닫는 방법(옛 순서 — 1~4는 끝남):
  1. `gh auth login`
  2. GitHub에 **비공개** 저장소를 만들거나, 이미 적힌 `origin`이 맞는 저장소인지·비공개인지 확인한다
  3. H-13 결정대로 첫 push(main만)
  4. Vercel 새 프로젝트(Framework Vite, Build `npm run build`, Output `dist`)
  5. `vercel.json` 반영 결정 — 지금 루트 파일과 초안([docs/vercel.json.draft](../vercel.json.draft)) 차이:

  | 항목 | 루트 `vercel.json`(지금) | 초안 `docs/vercel.json.draft` |
  | --- | --- | --- |
  | SPA rewrite(`/data/`·`/assets/`·`/api/` 밖 → index.html) | 있음 | 같음 |
  | `X-Content-Type-Options: nosniff` | 없음 | 있음 |
  | `Referrer-Policy: same-origin` | 없음(index.html meta에만) | 있음 |
  | `X-Robots-Tag: noindex, nofollow` | **없음** | 있음(정식 공개 때 지움) |
  | `Content-Security-Policy` | 없음 | 있음(외부는 `https://api.vworld.kr` img·connect만, `worker-src blob:`, `style-src 'unsafe-inline'`) |
  | `/assets/*` 캐시 1년 immutable | 없음 | 있음 |
  | `/data/*` 캐시 1시간 + stale-while-revalidate 1일 | 없음 | 있음 |
  | `index.html` no-cache | 없음 | 있음 |

  `npm run check:release -- --preview`는 둘 중 하나에 `X-Robots-Tag: noindex`가 있어야 통과한다(지금은 초안에 있어 통과). 실제 응답 헤더에 실리는 것은 **루트 파일**뿐이라 미리보기 전에 루트에 반영할지 정한다.
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "비공개 저장소 <이름>, Vercel 프로젝트 연결, vercel.json: 초안 반영(noindex 포함) | 일부 반영 …"
  ```
- 미리보기 보류: **불가**(`preview_waivable: false`). 연결 없이는 미리보기 주소가 없다.
- 걸리는 시간: 약 30분
- 영현님 답: `확인 / 막음` → **진행 중 — GitHub 비공개 저장소 https://github.com/younghyun325-commits/propedia-prototype-front (비공개·빈 저장소 확인). P26 push 전 이력 검사가 `.env.example` 추적 이력으로 멈춰 push하지 않음 → 영현님 답 뒤 main push, Vercel 연결은 영현님이 웹에서(../deploy/VERCEL_PREVIEW.md). 연결 뒤 confirmed**

## H-13 첫 push 전 백업 브랜치 삭제 + 이력 정리 여부(D6)

- 종류: 운영
- 지금: 로컬 브랜치 `backup/before-coord-purge`(781ea2d)에 브이월드 지오코더 좌표(저장 금지 조건)가 남아 있다. main 기록은 P5.3에서 정리했다. `.git` 약 56MB(검토 스크린샷 PNG 83장 약 26MB가 P19 커밋 b7a2f26에 남음).

  | 선택지 | GitHub 저장소 크기 | 과거 커밋 보존 | 함께 할 일 |
  | --- | --- | --- | --- |
  | (a) 그대로 push(main만) | 처음부터 약 55~56MB(스크린샷 26MB 포함) | P0~P25 커밋이 원격에 그대로 | 백업 브랜치는 **반드시** 지우거나 올리지 않는다(main만 push) |
  | (b) 정리된 새 이력 | 지금 트리 크기만(스크린샷·옛 파생 파일 이력 없음) | 원격에는 첫 커밋 하나. 이력은 로컬 저장소에만 남는다 | 백업 브랜치·지오코더 좌표가 든 옛 커밋도 원격에 안 올라감 |

  명령은 [DEPLOY_PREP.md 6](../DEPLOY_PREP.md#6-배포-직전-정리-명령은-적기만-실행하지-않음)에만 적어 두었다(실행은 지시 뒤).
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "D6 (a|b), 백업 브랜치 삭제(또는 push 제외) 확인"
  ```
- 미리보기 보류: **불가**(`preview_waivable: false`). 미리보기에도 push가 필요하고, 한 번 올린 이력은 되돌리기 어렵다.
- 걸리는 시간: 약 10분((b)면 + 20분)
- 영현님 답: `(a) 확인 / (b) 확인 / 막음` → **(a) 그대로 push. 백업 브랜치는 저장소 밖 git bundle로 보관 후 삭제 (2026-11-16) → P26에서 bundle 보관(verify 통과)·로컬 브랜치 삭제, H-13 confirmed**

## H-14 금융회사 로고(상표) 표시 범위 확인

- 종류: 권리
- 닫는 방법: S07·S08 상품 목록 은행 원의 로고(public/logos/banks/, 고른 파일과 이유는 [data-src/logos/selection.yaml](../../data-src/logos/selection.yaml))를 보고 각 은행 CI 이용 안내(은행명 + "CI"·"브랜드 가이드")를 확인한다.
  - [ ] 그룹 공통 로고를 두 은행에 쓴 곳이 맞는가: **광주·전북 = JB금융 심볼**, **신한·제주 = 신한금융 심볼**, 경남·부산 = BNK 글자
  - [ ] 상품 식별 목적의 표시가 허용되는가(변형 금지·배경·여백 규정 — P23에서 원 안에 꽉 채움(cover) 22개, 흰 원(contain) 1개)
- 막을 때: `src/config/features.ts`의 `bankLogos`를 `false`로 바꾸는 한 줄이면 모든 곳이 글자 원으로 돌아간다.
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "은행 CI 안내 확인(JB·신한 그룹 로고 사용 …) | bankLogos=false로 배포"
  ```
- 미리보기 보류: **가능**. 확인 전이 걱정되면 `bankLogos=false`로 올리는 방법도 있다.
- 걸리는 시간: 약 40분
- 영현님 답: `확인 / 미리보기 한정 보류 / 막음(bankLogos=false)` → **미리보기 한정 보류 — 상품 식별용, bankLogos 스위치로 끌 수 있음 (2026-11-16, P26 waived_preview)**

## H-51 서울 열린데이터 OA-23037 이용 조건 원문 확인

- 종류: 권리
- 닫는 방법: https://data.seoul.go.kr/dataList/OA-23037/S/1/datasetView.do 에서 공공누리 유형 표시와 이용 조건을 보고, 화면 출처 문구(S15 위·/sources)가 충분한지 본다. 기록은 [data-src/broker-sources.md](../../data-src/broker-sources.md).
  - [ ] 출처 표시 의무(문구·위치)
  - [ ] 상업 이용 가능 여부
  - [ ] 변경 허용 여부 — 이 앱은 영업 중이 아닌 곳을 빼고, 전화 하이픈을 정리하고, 좌표를 UTM-K → WGS84로 바꿨다
  - [ ] 재배포 — brokers.json·brokers-detail.json이 공개 폴더에 올라간다(대표자 성명은 H-03 결정으로 뺌)
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "OA-23037 원문 확인: 공공누리 …유형, 출처 문구 S15·/sources 충분"
  ```
- 미리보기 보류: **영현님 판단**(시트에는 보류 가능으로 둠). 미리보기도 배포다.
- 걸리는 시간: 약 20분
- 영현님 답: `확인 / 미리보기 한정 보류 / 막음` → **미리보기 한정 보류 — 같은 이유(H-04) (2026-11-16, P26 waived_preview)**

## H-52 쉬운 설명 원고 검토(P29)

- 종류: 내용
- 원래 목적(P29 용어 사전을 만들며 처음 둠): Claude가 쓴 쉬운 설명 원고를 사람이 읽기 전에는 "쉬운 설명(검토 전)"으로 둔다.
- **지금 사실(P63-1, 2026-11-28)**: 용어 사전 69개 모두 `review: 'draft'`(검토 끝 0) · 고시 "쉽게 말하면" 건별 원고 11줄 draft · 화면은 모두 "쉬운 설명(검토 전)". 관문은 열림(미리보기 막음).
- 닫는 방법: [GLOSSARY_REVIEW.md](GLOSSARY_REVIEW.md)(`npm run review:glossary`)에서 항목(지금 69개)의 한 줄 설명·나에게 왜 중요한가·예시·출처를 읽는다. 고칠 문장은 `src/config/glossaryTerms.ts`·`glossaryDetails.ts`에서 고치고, 다 본 항목은 `review: 'reviewed'`.
  - [ ] 정의가 맞는가(법에 적힌 효과만 단정, 나머지는 "~할 수 있어요")
  - [ ] 말투(중학생 기준, 한 문장 40자 안팎)
  - [ ] 출처 링크(국가법령정보센터 조문)가 맞는가, 빈 37개 중 넣을 것
  - [x] LTV 예시 숫자 — P30에서 규칙 값과 겹치지 않는 가상 숫자(55%·20억·11억)로 바꿈
  - [ ] (P45) 고시 "쉽게 말하면" 문서 종류 한 줄 6개 — `src/config/gosiExplain.ts`(다 보면 `review: 'reviewed'`, 근거 조문 주소를 알면 `basis`)
  - [ ] (P45) 고시 "쉽게 말하면" 건별 원고 10건 — `data-src/manual/gosi-plain.yaml`(D1·D2·D3·D4·D5·D9·D10·DI 3건, 다 보면 `review_status: reviewed`·`reviewed_by`·`reviewed_on`, 고친 뒤 `npm run build:gosi-plain`이 검사)
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "용어 사전 58개·고시 쉬운 설명 16줄(종류 6·건별 10) 검토 끝(reviewed)"
  ```
- 미리보기 보류: 가능(설명 창마다 "쉬운 설명(검토 전)"이 붙어 있음). 이후 P33·P36 설명 원고도 이 관문에 들어온다.
- 걸리는 시간: 약 60분

## H-53 규제 정보 원문 대조(P30)

- 종류: 내용(계획서 v3 8장의 규제 관문 예정 번호와 다름 — 실제 최대값 다음 번호, 대응표는 P30 보고서)
- 원래 목적(P30에서 처음 둠): 규제 문구(이름·범위·대상·기간)를 언론이 아니라 원문으로 확인하기 전에는 "확인 전" 배지로 둔다.
- **지금 사실(P63-1, 2026-11-28)**: regulations.yaml 3건(adjusted-area · overheated-district · land-permit-seoul-apt) 모두 `verified: false`, 토지거래허가 기간 끝 2026-12-31(그 뒤 화면이 "연장 여부 확인 전"으로 바뀜). 관문은 열림(미리보기 막음).
- 닫는 방법: `data-src/regulations.yaml` 3건을 원문(국토교통부 보도자료·관보·서울시 공고)과 대조한다. 지금 출처는 언론 보도 4건([P30-regulation-sources.md](../plan/P30-regulation-sources.md)).
  - [ ] 조정대상지역·투기과열지구 범위 "서울 25개 구 전체", 자세히 "강남·서초·송파·용산 4개 구는 그 전부터 지정, 나머지 21개 구는 2025-10-16 새로 지정"
  - [ ] 서울 전역 아파트 토지거래허가구역: 대상(아파트, 같은 단지 안에 아파트가 1개 동 이상 있는 연립·다세대)·제외(오피스텔, 단지 밖 단독·다가구·연립·다세대)
  - [ ] 기간(2025-10-20~2026-12-31)·의무(허가받아 사면 2년 동안 직접 살아야 함)·예외(세입자가 있는 집의 입주 유예 등 — 원문에 있으면 notes가 아니라 새 칸으로, 개발 필요)
  - [ ] **2026년 12월 정부 결정 발표 직후** `validUntil`·`pending` 갱신(갱신하지 않으면 2027-01-01부터 화면이 "지정 기간이 지났어요. 연장 여부 확인 전")
- 확인 뒤 적을 것: regulations.yaml 각 항목 `verified: true`·`verifiedOn: 2026-MM-DD`·`verifiedBy: "영현"`, 그리고
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "regulations.yaml 3건 원문 대조 끝, 12월 결정 반영"
  ```
- 미리보기 보류: 가능(규제 칩·인스펙터·필지 패널·지역 목록마다 "확인 전" 배지).
- 걸리는 시간: 약 40분

## H-54 건축물대장·GIS 건물 자료(P34)

- 종류: 권리·내용(계획서 v3 8장의 예정 번호 H-52와 다름 — 실제 최대값 다음 번호, 대응표는 P34 보고서)
- 닫는 방법:
  - [ ] 공공데이터포털 "국토교통부_건축HUB_건축물대장정보 서비스"(data.go.kr 15134735) 활용 신청 → 승인 뒤 `npm run fetch:register` · `npm run build:register`(지금은 403 "등록되지 않은 서비스키", [P34-precheck.md](../plan/P34-precheck.md))
  - [ ] 그 페이지와 GIS건물통합정보(data.go.kr 15052097)의 이용허락범위 원문
  - [ ] 단지 대표 사용승인일 기준(세대수 최다 날짜, 같으면 이른 날짜)과 대체 순서(GIS → 단지 정보 → 실거래 건축연도), GIS 철거 전 건물 빼기 규칙([P34-register-fields.md](../plan/P34-register-fields.md))
  - [ ] 높이 추정(지상층수 × 층고 3m, `building.floor_height_m`)과 화면 문구, 리모델링·재건축 연한 규칙(H-01과 함께)
  - [ ] 동별 건물 도형 `public/data/gangnam/buildings/`를 git·배포에 넣어도 되는지(되면 .gitignore 줄 삭제, `FEATURES.buildingFiles` 켬 — P35)
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "건축HUB·GIS 이용 조건 확인, 대표 사용승인일·높이 추정 기준 확정, 건물 파일 배포 여부: (예/아니오)"
  ```
- 미리보기 보류: 가능(연한·층고 숫자마다 "확인 전" 배지, 건물 파일은 git 제외·dist에서 지움).
- 걸리는 시간: 약 40분(활용 신청 승인 대기 제외)
- (P42h) 지금 운영 모습: 건물 목록 파일이 없어(404) [2D | 3D]의 3D가 **비활성 + "입체 건물 자료를 준비 중이에요."**(`getTilt3dState` disabled-no-data). `npm run basemap:check`의 '3D 조건'은 '보류'.
- (P42h) 건물 파일 이용 조건에서 볼 것 — 저장소 기록 근거:
  1. 자료 출처 이름: 국토교통부_일별GIS건물통합정보(data.go.kr 15052097, SHP 파일). 페이지 표기 "이용허락범위 제한 없음"·저장·가공 제한 문구 없음·공공누리 유형 표기 없음(2026-11-14 페이지 확인, CLAUDE.md 4-2) — **원문 확인은 아직**.
  2. 재배포·가공 허용: 동별 파일은 원자료를 강남구만 고르고 1m 단순화·속성 줄이기를 한 **가공물**이다(P34 C). 그 가공물을 공개 배포해도 되는지는 기록 없음.
  3. 출처 표시 방식: 기록 없음(지금 /sources 카드와 화면 하단 출처 문구에 "국토교통부 GIS건물통합정보(건물 위치)"가 있음).
- **(P42h-2) 2026-11-23 confirmed — 영현 결정 "H-54 그냥 전부 허용한 것으로 진행". 아래 할 일을 진행했다(배포 뒤 확인은 결과 보고에).**
- (P42h) **확정되면 할 일**(선택지 1 — 영현 결정 2026-11-23, 확정 전에는 하지 않음):
  - [ ] `npm run build:buildings`로 동별 파일 14개 + manifest.json(15개) 만들기, 크기 확인(지시 기준 약 9.6MB, P36 기록 gzip 합 1,461.7KB·가장 큰 역삼동 264.7KB)
  - [ ] `.gitignore`의 `public/data/gangnam/buildings/` 줄 지우고 파일 커밋
  - [ ] `src/config/features.ts` `FEATURES.buildingFiles = true`(check:dist가 dist의 건물 폴더를 막지 않게 됨)
  - [ ] `vercel.json` `functions["api/mcp.ts"].includeFiles`에 건물 파일이 들어가지 않는지 확인(지금 패턴은 `gangnam/*.json` 한 단계라 `buildings/`는 안 들어감 — tests/p42e-vercel-config). MCP는 건물 파일이 필요 없다
  - [ ] 배포 뒤 `npm run basemap:check -- https://propedia-prototype-mcp.vercel.app`에서 '3D 조건'이 통과(보류 아님)인지, 운영에서 동을 고르면 3D가 켜지는지

## H-55 조감도·이미지 권리(P36)

- 종류: 권리(계획서 v3.1 관문 표의 60번 — 실제 최대값 다음 번호, 대응표는 P36 보고서)
- 닫는 방법: `data-src/manual/renderings.yaml`을 건마다 본다. 절차는 [FUTURE_PIPELINE.md](../data/FUTURE_PIPELINE.md) 7절.
  - [ ] 권리 상태가 맞는가(link_only = 기사 사진·공공누리 4유형, kogl_1 = 공공누리 1유형, permission = 글로 받은 허락)
  - [ ] permission이면 허락 기록(누가·언제·범위·증빙 파일)이 다 있는가
  - [ ] link_only에는 이미지가 없는가(빌드가 막음)
  - [ ] 화면 이미지 아래 출처와 "용역사가 그린 초안이라 실제와 다를 수 있어요"(P37)
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "조감도 n건 권리 확인(link_only n · kogl_1 n · permission n)"
  ```
- 미리보기: `public/renderings/`에 이미지가 0개면 열려 있어도 막지 않는다(`preview_condition: no_rendering_images`, `check:release -- --preview`가 확인). 이미지를 하나라도 넣으면 확인해야 한다.
- 걸리는 시간: 건당 약 10분(허락 답장 대기 제외)
- **P57부터 평면도도 같은 관문(D197)**: `data-src/manual/floorplans.yaml`(권리 3단계 같음 — link_only + 이미지 → 실패, kogl_1·permission → 이미지·sha256 필수, permission → 허락 기록 by·on·scope 필수, 전용면적은 평형 줄과 ±0.5㎡ 안). 검사 `npm run check:media`(verify 단계).
  - 조감도·평면도 기록에 `added_by`(younghyun | claude)·`confirmed` 칸이 생겼다(옛 기록은 younghyun·true). Claude가 넣은 기록은 늘 `confirmed: false`이고 공식 기관 도메인만(D199) — 화면에 '확인 전' 배지.
  - **`confirmed: false` 기록은 미리보기를 새로 막지 않는다**(D199 — '확인 전' 배지로 충분). 이미지를 넣을 때만 위 권리 확인이 필요하다.

## H-56 미래 건물 검토(P36)

- 종류: 내용(계획서 v3.1 관문 표의 61번 — 실제 최대값 다음 번호, 대응표는 P36 보고서)
- 닫는 방법: `npm run future:check` 표를 보고 사업마다 원문 PDF와 대조한다([FUTURE_PIPELINE.md](../data/FUTURE_PIPELINE.md) 4절).
  - [ ] 숫자(층수·높이·용적률·건폐율·세대수·구역 면적)마다 원문 쪽과 같은가 → `review: { status: 검토 끝, by, on }`
  - [ ] 근거 수준(A 계획 범위·B 동 배치)과 화면 고지 문구(P37)
  - [ ] 철거 목록(`demolish`)이 철거 후보 중 사람이 확인한 건물인가
  - [ ] 사업 단계 용어(`src/domain/projectStages.ts`) — 법 개정으로 바뀔 수 있음
  - [ ] 고시 수집 절차가 원칙 5를 지키는가(포털 자동 수집·링크 따라가기 없음, PDF는 사람이 넣음)
- 확인 뒤 적을 것:
  ```yaml
  status: confirmed
  confirmed_on: 2026-MM-DD
  confirmed_by: "영현"
  note: "미래 사업 n곳 검토 끝(A n · B n), 철거 목록 확인, 단계 용어 확인"
  ```
- 미리보기: 결과 파일(future-projects.json·future-buildings.geojson)의 모든 사업·도형에 검토 상태가 있으면 막지 않는다(`preview_condition: future_review_marked`, 화면이 "검토 전"을 붙임 — P37). 정식 공개 전에는 모두 검토 끝.
- 걸리는 시간: 사업당 약 30분

## H-57 목적별 규칙 확인(P52 문서 등록 · 계획서 v5.2 3-4절의 "H-55")

- 종류: 내용(미리보기 **막음**). 이번(P52)에는 문서에만 두고, 규칙 파일과 `check:release`가 막는 동작은 P53에서 넣는다.
- **P53부터 check:release가 실제로 검사**: `data-src/release-gates.yaml` H-57(`preview_condition: persona_rules_no_unverified_text`) — 문장(`my_case`)이 있는데 `verified: false`인 규칙이 하나라도 있으면 미리보기를 막는다. P53은 문장이 모두 비어 있어 막지 않는다(정식 공개는 confirmed 전까지 막음).
- 파일: `data/rules/persona-rules.yaml`(P53 틀, 규칙 ID 12개 — `src/domain/prosConsRules.ts` `PROS_CONS_RULE_IDS`와 1:1, `npm run check:persona-rules`가 verify에서 검사).
- 닫는 방법: 영현님(또는 맡긴 전문가)이 규칙마다 원문 링크를 보고 `verified: true`·`checked_on: 날짜`를 적는다.
  - [ ] 누가 확인할지 정하기(P54 전까지)
  - [ ] 규칙마다 원문 링크·확인 날짜
  - [ ] 확인 전 규칙은 "확인 전" 배지 + 숫자(세율·기간·금액) 숨김이 화면에 지켜지는가
- H-53(규제 원문 대조)과 겹치는 규칙이 많아 같은 날 보면 편하다.
- 걸리는 시간: 약 60분(담당 정하기는 10분)
- **P54부터 미리보기를 막는다(D182 — 예상된 동작)**: 규칙 19개(기존 12개 + 새 7개 `reg_land_permit`·`reg_adjusted_area`·`reg_speculation_area`·`reg_redevelopment`·`reg_member_transfer`·`loan_limit`·`tax_acquisition_count`) 중
  새 7개에 목적별 문장(`my_case`, 숫자 없음)과 출처(`sources`, 공식 기관 링크)를 넣었고 모두 `verified: false`라 `npm run check:release -- --preview`가 H-57로 막힌다.
  - 확인 방법(규칙마다 약 5분, 7개 약 35~45분): ① `sources` 링크를 연다 ② 세 목적의 `my_case` 문장이 원문과 맞는지 본다 ③ 맞으면 `verified: true`, `checked_on: YYYY-MM-DD` ④ 틀리면 고칠 문장을 Claude에게 알려 준다.
  - 가격·평형대·선호 조건 9개·`regulation`(판정용)은 문장이 없어 막지 않는다(그래도 원하면 같은 방법으로 확인).
  - 고친 뒤 `npm run check:persona-rules`(형식·숫자·금지어·도메인)와 `npm run check:release -- --preview`로 풀렸는지 본다. 숫자(세율·기간)를 넣고 싶으면 확인한 원문 조항과 함께 알려 준다(지금은 숫자를 쓰지 않음).
- **P55부터 검사 대상에 `data/rules/type-lenses.yaml`도 들어간다(D189)**: 유형 칩 설명 3개(허가구역 밖·정비사업 진행 단지·오피스텔) + 경매 안내 카드 문장 1개, 모두 확인 전.
  확인 대상 합계 = persona-rules.yaml 문장 있는 규칙 7개(× 세 목적 문장 21개) + type-lenses.yaml 4개. 방법은 같다(링크 열기 → 문장 대조 → `verified: true`·`checked_on`). 약 20분 더.
- **P56부터 확인 대상이 더 늘었다**:
  - `reg_dong_notice`(이 동에 걸린 고시, D192): 세 목적 같은 문장 3개. 근거는 그 동 고시의 원문 링크(카드에서는 그 동 고시가 먼저).
  - `my_case_variants`(D196): "더 알려 주기" 답에 따라 바뀌는 문장 11개(`reg_land_permit` 3 · `tax_acquisition_count` 6 · `loan_limit` 2). 확인할 때 조건(`when`)과 문장이 함께 맞는지 본다.
  - **총 39문장** = persona-rules.yaml 기본 문장 24(규칙 8개) + 답 조건 문장 11 + type-lenses.yaml 4. `npm run check:persona-rules`가 "H-57 확인 대상 문장" 줄에 이 수를 출력한다.
  - 걸리는 시간: 약 90~110분(기본 문장 규칙마다 약 5분 × 8 = 40분, 답 조건 문장 11개 × 약 3분 = 35분, 유형 칩 설명 20분). 한 번에 다 볼 필요는 없다 — 규칙 하나를 확인하면 그 규칙의 `verified: true`(기본 문장과 답 조건 문장을 함께 확인한 뒤).

## H-58 경매 정보 쓰는 방법(P52 문서 등록 · 계획서 v5.2 3-4절의 "H-56")

- 종류: 권리(미리보기·정식 공개를 **막지 않음** — 기록만)
- 내용: 경매 물건 목록을 가져오는 것은 원칙 5(새 데이터 수집 금지)에 걸린다. P55에서는 **법원경매정보 링크로 보내기만** 한다.
  목록 가져오기는 이용 조건·제휴 여부를 확인한 뒤 정한다. 정하지 않으면 링크만 둔다.
- **P55: 링크만(기본값) 적용됨** — 조건 패널 "경매로 사는 경우" 안내 카드에 법원경매정보 주소(https://www.courtauction.go.kr)만, 목록·검색어·사용자 값 없음(D188).
- **P62 상태: 기본값 적용 중(링크만), 제휴·이용 조건 검토는 영현 선택.** 확인(2026-11-28): 경매는 안내 카드 1장 + 법원경매정보 링크뿐(src/data/typeLenses.ts 주소 상수),
  목록을 가져오는 코드 0(앱·스크립트·서버 함수 — tests/p59-audit "경매 코드 0"). 코드 변경 없음. 지시의 "H-56"은 계획서 v5.2 이름이고 이 저장소 번호는 H-58(H-56 = 미래 건물 검토).
- 걸리는 시간: 약 15분

## H-59 조감도·평면도 출처 모으기(P52 문서 등록 · P57 체계)

- 종류: 내용(미리보기·정식 공개를 **막지 않음** — 모은 만큼 화면에 보임)
- 모을 곳 목록: [docs/review/MEDIA_TODO.md](MEDIA_TODO.md)(`npm run list:media-gaps`가 만듦) — 조감도 기록이 없는 사업, 평면도 기록이 없는 아파트(전용면적·준공).
- 넣는 법(네트워크 요청 없음, 주석 유지, 넣은 뒤 check:media를 바로 돌림):
  - 조감도: `npm run add:rendering -- <사업 id> <주소> [--title "…"] [--org "…"] [--date YYYY-MM-DD]`
  - 평면도: `npm run add:floorplan -- <단지 id> <전용면적> <주소> [--title "…"] [--org "…"] [--date YYYY-MM-DD]`(전용면적은 평형 줄과 ±0.5㎡ 안)
  - 포털·중개 사이트(네이버 부동산·호갱노노·직방·다방·KB부동산·부동산114) 주소는 넣지 않는다(권리 없음). 공식 기관이 아닌 주소는 넣되 경고가 나온다. 주소 목록을 Claude에게 주면 같은 도우미로 넣어 준다.
- 평면도는 Claude가 찾아 넣지 않는다(D200) — 청약홈 입주자 모집공고·단지 공식 홈페이지 주소를 영현 님이 모은다.
- **Claude가 넣은 확인 전 조감도 확인**(D199): `data-src/manual/renderings.yaml`에서 `added_by: claude`인 줄의 `url`을 연다 → 그 페이지에 그 사업 조감도(투시도·조감도 이미지)가 실려 있으면 `confirmed: true`로 바꾸고 **`confirmed_by: 영현`과 `checked_on: YYYY-MM-DD`(확인한 날, 오늘 이후 안 됨)를 함께 적는다**(P63-0 D242 — 둘 중 하나라도 비면 check:media가 "영현이 확인했으면 `confirmed_by`와 `checked_on`을 함께 적어 주세요"로 실패). 아니면 줄을 지우거나 Claude에게 알림. 건당 약 1분. 바꾼 뒤 `npm run check:media`. 확인되면 카드·MCP에서 '확인 전' 배지가 사라진다.
  - **P57에 넣은 기록 2건**(2026-11-27, 정비사업 정보몽땅 조감도 탭): `r-daechi-eunma-1`(은마) — **확인됨**(영현, 2026-11-28, P63-0에 기록) · `r-dogok-gaepo-hanshin-1`(도곡개포한신) — 확인 전. P61-2부터 도곡 사업이 지도에 그려져 **지도에서 도곡 사업 카드 → '조감도' 섹션**으로 확인할 수 있다. 약 1분.
  - 못 찾은 사업: 한양7차(조감도 탭에 이미지 없음) · 대청마을 북측 모아타운(관리계획 공람 단계, 조감도 없음) — MEDIA_TODO.md에 "공식 페이지 못 찾음".

## H-60 공시지가 데이터 확인(원칙 5 예외 · P58)

- 종류: 권리·내용(미리보기 **막음** — `data-src/release-gates.yaml` H-60 `preview_condition: land_price_source_verified`)
- 무엇을 받았나(D207): 서울 열린데이터광장 [OA-1180 '서울시 개별공시지가 정보'](https://data.seoul.go.kr/dataList/OA-1180/S/1/datasetView.do)의 '파일내려받기' 연도별 zip 37개(1990~2026, 인증키 없음)를
  `npm run fetch:land-price`로 2026-11-27에 **한 번** 받아, 강남구 · 이 앱 단지 필지(PNU 899개 = 아파트·오피스텔 대표 지번 + P50 단지 필지)로만 거른 값 30,269행. 서울 전체 원본(약 3,486만 행, 300MB)은 저장소에 넣지 않았다(`data-src/raw/land-price/`, git 제외, 지워도 됨).
  verify·build·CI는 네트워크를 쓰지 않고 커밋된 `data-src/land-price/SOURCE.json`·`parcels.json`만 읽는다. VWorld는 이 기능에 쓰지 않는다(필지 카드의 실시간 한 해 값은 그대로).
- 확인할 것:
  - [ ] ① 원칙 5 예외 범위가 "OA-1180, 수동 1회 수집, 저장소 단지 필지로 거름"이 맞는지(CLAUDE.md 원칙 1·5의 P58 줄)
  - [ ] ② 이용 조건 표기: 화면·/sources·SOURCE.json `license` = "이용허락범위 제한 없음"(원문 페이지 '데이터 정보' 표의 이용허락범위 칸을 스크립트가 그대로 옮김)이 원문과 같은지
  - [ ] ③ 표본 3개 단지를 원문(서울 열린데이터광장 OpenAPI 미리보기 또는 부동산정보광장 개별공시지가 조회)과 대조 — 2026년 1월 1일 기준 원/㎡:
    - 은마(kapt:A13583507) 대치동 316 · PNU 1168010600103160000 · 24,420,000(2025년 23,030,000)
    - 한양7(aptseq:11680-384) 압구정동 528 · PNU 1168011000105280000 · 27,600,000(2025년 25,600,000)
    - 강남센트럴아이파크(kapt:A10023825) — 필지 2개, 카드는 대표 필지 값(`public/data/gangnam/complex-land-price.json` complexes → rep_pnu)
- 기록하는 법: `data-src/land-price/SOURCE.json` `verified: true` · `checked_on: "YYYY-MM-DD"` · `checked_by: "영현"` — 이 한 곳만(P63-1 결정 H: 화면 상수 `LAND_PRICE_VERIFIED`는 빌드 때 SOURCE.json에서 읽는다. checked_on이 없거나 오늘 뒤, checked_by가 영현이 아니면 `npm run check:land-price`가 실패)
  → `npm run build:land-price`(결과 파일 source.verified가 바뀜 — 카드 '확인 전' 배지·MCP verified가 사라짐) → `npm run check:release -- --preview`로 풀렸는지. Claude에게 "H-60 확인했어"라고 알려 주면 대신 고친다.
- 자료가 없는 단지(대표 지번 없음 1곳·대표 필지 값 없음 1곳)와 필지가 여러 개인 단지 23곳: [docs/review/LAND_PRICE_TODO.md](LAND_PRICE_TODO.md)(`npm run list:land-price-gaps`).
- 걸리는 시간: 약 25분(①② 10분, ③ 표본 대조 15분)

## H-61 계획 모형 확인(P60 · 계획서 [v5.3](../plan/PLAN_v5.3.md))

- 종류: 권리·내용(미리보기 **막음** — `data-src/release-gates.yaml` H-61 `preview_condition: massing_confirmed`, 모든 모형 기록이 `confirmed: true`면 통과)
- 무엇인가: 은마아파트 재건축 계획 모형(`data-src/manual/massing/daechi-eunma.yaml` → `public/data/massing/daechi-eunma.json`, 탑 29동 + 저층부·시설 7(P61-1)·LOD1.5, 계획 단계 notice). 정비사업 정보몽땅의 조합 공개 배치도(site-plan)·조감도(rendering)를 보고 Claude가 만든 **추정 모형**이다.
  원본 그림은 `data-src/manual/massing/_sources/daechi-eunma/`(git 제외)에만 있고 저장소·운영에는 없다. 동 바닥 = 배치도의 평형별 색칠 칸을 모은 외곽(16점 이하), 위치 = 배치도의 정비구역 바깥 선 모서리 4곳을 지도 구역에 맞춤(닮음 변환, rms 2.03m).
- 확인할 것:
  - [ ] ① 출처 권리: 원본 배치도·조감도는 배포하지 않고 **모양만 따라 그린 것**이 괜찮은지(출처 링크는 카드에 표시)
  - [ ] ② 겹쳐 보기: `npm run massing:overlay -- daechi-eunma` → `docs/review/massing-overlay/daechi-eunma.html`을 브라우저로 연다(배경 지도 없이, 원본 배치도를 같은 변환으로 펴서 겹침, 투명도 슬라이더). 동 위치·모양이 배치도와 맞는지, 맞춘 점 4곳의 오차(m)
  - [ ] ③ 층수 출처: 고시에 동별 층수가 없어 29동 모두 조감도 어림(가운데·뒷줄 16동 49층, 나머지는 높이 비 20~44층) — 동마다 `floors_note`
  - [ ] ③-2 (P61-1) 저층부·시설 7개(f1~f7): 배치도 녹색·검은 테두리 상자를 따라 그림, 글자는 "어린이집 1F"·"유치원 1~2F"만 읽힘(나머지는 화면 "부대시설"), 층수 1~3층 조감도 어림. 획지 기준 바닥 비율 0.082 → 0.146
  - [ ] ④ 고시 대조: 서울특별시고시 제2025-655호 최고 49층·183.0m(층 높이 3.7347m로 맞춤)·건폐율 50%(획지 222,152.3㎡ 기준 바닥 비율 0.082)
  - [ ] ⑤ 배치도 버전: 배치도 세대수 합계 **5,850** / 고시 **5,893** — 배치도가 고시보다 앞선 안일 수 있음(카드 출처 줄에 "배치도는 고시 이전 안일 수 있어요."). 고시 뒤 배치도를 구할 수 있으면 바꾼다
- 기록하는 법: `daechi-eunma.yaml`에 `status: confirmed` · `confirmed: true` · `checked_on: "YYYY-MM-DD"` · `checked_by: 영현` → `npm run build:massing`(check:massing이 확인 기록을 본다) → `npm run check:release -- --preview`. Claude에게 "H-61 확인했어"라고 알려 주면 대신 고친다.
- 걸리는 시간: 약 35분(겹쳐 보기 20분 포함)

### H-61 도곡개포한신(P61-2 — 모든 모형이 확인되어야 H-61이 풀림)

- 무엇인가: `data-src/manual/massing/dogok-gaepo-hanshin.yaml` → `public/data/massing/dogok-gaepo-hanshin.json`(탑 7동 101~107 + 시설 3, LOD1.5, 계획 단계 **unknown**). 배치도·조감도는 정비사업 정보몽땅 조합 공개 그림(`_sources/dogok-gaepo-hanshin/`, git 제외).
- 확인할 것:
  - [ ] ⓪ 구역 도형(D239): `data-src/future/geometry/dogok-gaepo-hanshin.geojson` — 고시 제2026-169호 22쪽 정비구역 결정(변경)도를 따라 그려 464 필지에 맞춤(rms 1.91m, 면적 31,930.9㎡ / 고시 31,953.06㎡). 재능교육 자리가 빠지고 남부순환로·언주로변 띠가 남은 모양, 지도에서 위치
  - [ ] ① 출처 권리: 원본 배치도·조감도는 배포하지 않고 모양만 따라 그림(출처 링크는 카드에)
  - [ ] ② 겹쳐 보기: `npm run massing:overlay -- dogok-gaepo-hanshin` → `docs/review/massing-overlay/dogok-gaepo-hanshin.html`(맞춘 점 5개 오차 0.12~0.36m)
  - [ ] ③ 층수 출처: 탑 7동은 배치도에 적힌 층수(**배치도 표기** — 28~35층), 시설 3개는 조감도 어림(1~2층)
  - [ ] ④ 고시 대조: 최고 49층(6쪽)·170m 이하(13쪽, 층 높이 3.4694m)·건폐율 50%(5쪽, 획지1 30,077.47㎡ 기준 바닥 비율 0.168)·792세대(13쪽)
  - [ ] ⑤ 배치도 버전(D240): 배치도 세대수 합 **816** = 고시의 **변경 전** 세대수(변경 후 792세대·49층 이하) — 2026-04 변경 전 35층 안. 카드에 "배치도는 고시 이전 안일 수 있어요."·"계획 단계를 확인하지 못했어요." 새 배치도를 구하면 바꾼다
- 기록하는 법: `dogok-gaepo-hanshin.yaml`에 `status: confirmed` · `confirmed: true` · `checked_on` · `checked_by: 영현` → `npm run build:massing`.
- 걸리는 시간: 약 30분(겹쳐 보기 15분 포함)

## H-62 원칙 1 개정 승인(A01 · AI 집찾기 비서)

- 종류: 제품 원칙(미리보기에서도 **보류 불가** — `preview_waivable: false`)
- 무엇인가: CLAUDE.md 0-1 개정안. 리스트업까지는 기기 안에서만 계산하고, **확인 요청 때만 동의를 받은 뒤** 단지·평형·예산 구간(1억 단위)·입주 시기·활용 방식·주택 수 구간·말하기 스위치·연락처를 서버에 저장한다. 소득·자산 원값은 어떤 경로로도 보내지 않는다.
- 언제 필요한가: A08(서버 기초) 시작 전. 승인 전에는 서버 저장 코드(DB·로그인·결제)를 만들지 않는다.
- 확인할 것:
  - [ ] 저장 항목 목록이 맞는지(더하거나 뺄 것)
  - [ ] 동의 문구·보관 기간·삭제 방법을 정할 사람(필요하면 개인정보 전문가)
- 기록하는 법: `data-src/release-gates.yaml` H-62 `status: confirmed`·`confirmed_on`·`confirmed_by: "영현"` → CLAUDE.md 0-1의 "효력 없음" 표시를 지운다(Claude에게 "H-62 승인"이라고 알려도 됨).
- 걸리는 시간: 약 30분

## H-63 새 배포 환경 준비(A01 · AI 집찾기 비서)

- 종류: 배포 환경(미리보기는 보류 가능, 운영 공개는 막음). **확인 전에는 배포 스크립트가 멈춘다**(`npm run deploy:guard`, `scripts/guard/deployGate.ts`).
- 무엇인가: 이 저장소(`propedia-prototype-bot`)는 원본 운영 프로젝트에 연결하지 않는다. 새로 만든다:
  - [ ] ① 새 GitHub 비공개 저장소(원격 추가·push는 영현 지시로)
  - [ ] ② 새 Vercel 프로젝트(미리보기)
  - [ ] ③ 환경 변수 `PUBLIC_SITE_URL`(서버·MCP)·`VITE_PUBLIC_SITE_URL`(브라우저) = 새 주소(D269)
  - [ ] ④ 브이월드 키 서비스 URL에 새 주소 등록 + `VWORLD_*` 환경 변수
  - [ ] ⑤ Upstash 키(`UPSTASH_REDIS_REST_URL`·`UPSTASH_REDIS_REST_TOKEN`) — 연결 코드 `send_conditions`용
- 기록하는 법: `data-src/release-gates.yaml` H-63 `status: confirmed`(미리보기만 먼저면 `waived_preview` + `waived_on`·`waived_by`·`reason` — 그래도 배포 잠금은 confirmed에서만 풀림).
- 걸리는 시간: 약 60분

## H-64 통근 목적지 확정(A02 · AI 집찾기 비서)

- 종류: 자료 목록(미리보기 보류 가능, 운영 공개 전 필요)
- 무엇인가: 질문 5번 "주로 어디로 다니세요?"에서 고르는 목적지 `data-src/commute-hubs.yaml`(status: draft). 강남구 안 5곳(강남·역삼·선릉·삼성·양재) + 밖 업무지구 15곳. A03부터 20곳 모두 좌표 있음(서울시 역사마스터 OA-21232 원본 — D288, 지오코더 없음).
- 확인할 것:
  - [ ] 목록(더하거나 뺄 곳)·대표 역 이름
  - [ ] 같은 이름 여러 노선일 때 고른 역(예: 시청 1호선·판교 경강선 — data-src/derived/commute-hub-coords.json)이 맞는지(통근 시간 계산은 H-66 뒤)
- 기록하는 법: yaml `status: confirmed` → `npm run build:intake-data` → `data-src/release-gates.yaml` H-64 confirmed.
- 걸리는 시간: 약 20분

## H-65 공동주택 관리비 활용 신청·키 넣기(A03 · AI 집찾기 비서)

- 종류: 자료 신청(미리보기 보류 가능)
- 무엇인가: 관리비 서비스(`AptCmnuseManageCostServiceV3`)가 지금 키로 "등록되지 않은 서비스키"(코드 30, 2026-11-30). 승인 전 사실 `fee.per_m2`는 unknown('확인 불가 ?').
- 확인할 것:
  - [ ] data.go.kr에서 국토교통부 공동주택 공용관리비(·개별사용료) 정보제공 서비스 활용 신청 → 승인
  - [ ] `npm run fetch:kapt`를 다시 돌려 관리비 시험이 available이 되는지
- 기록하는 법: `data-src/release-gates.yaml` H-65 `status: confirmed`·`confirmed_on`·`confirmed_by`.
- 걸리는 시간: 약 10분(승인 며칠)

## H-66 경로 API 이용 조건 확인·키 발급(A03 · AI 집찾기 비서)

- 종류: 외부 서비스 조건(미리보기 보류 가능)
- 무엇인가: 통근 시간 행렬(단지 931 × 목적지 20)을 경로 API로 미리 계산한다. 확인 전에는 `npm run build:commute`가 API를 부르지 않아 모든 칸 unknown(직선거리로 짐작하지 않음).
- 확인할 것:
  - [ ] 호출 한도(약 1.9만 건) · 결과 저장·재사용 허용 · 상업적 이용 조건(원문)
  - [ ] 키 발급(`.env.local`, 서버·스크립트 전용)
- 기록하는 법: `data-src/release-gates.yaml` H-66 confirmed → 수집 스크립트(scripts/commute/build-matrix.ts `RouteFetcher` 자리)를 만든다.
- 걸리는 시간: 약 30분

## H-67 브이월드 공동주택가격 결과 저장 허용 확인(A03 · AI 집찾기 비서)

- 종류: 자료 이용 조건(미리보기 보류 가능)
- 무엇인가: `ned/data/getApartHousingPriceAttr`(호 단위 공시가격)가 단지 3곳 시험에서 200. 결과를 파일로 저장해도 되는지 확인 전이라 `fetch:pubprice`는 이 관문이 confirmed일 때만 호출한다. 그전까지 사실 `pub_price`는 unknown(카드 '준비 중').
- 확인할 것:
  - [ ] 브이월드 오픈API 이용약관에서 결과 저장·가공·재배포 조건
  - [ ] 대안: 이미 받은 공시가격 파일(data-src/manual/official-apt)의 열 배치 확인(H-16)
- 기록하는 법: `data-src/release-gates.yaml` H-67 confirmed → `npm run fetch:pubprice`.
- 걸리는 시간: 약 20분

## H-68 리스트업 기대 결과 사람 확인(A04 · AI 집찾기 비서)

- 종류: 제품 검토(미리보기 보류 가능, 유료 베타 A13 전 필요)
- 무엇인가: 리스트업 엔진(src/engine/listup)이 프리셋 N1~N4(원래 판·모두 확인됨 판)에서 낸 결과의 기대 결과 파일(tests/listup/expected/*.json)을 사람이 상식에 맞는지 확인한다. verify의 `review:listup --check`가 이 파일과 다르면 실패한다.
- 확인할 것:
  - [ ] docs/review/LISTUP_PRESETS.md — 남은 단지 수·빠진 단지와 이유·위 15곳·완화 제안
  - [ ] N2 강남자곡힐스테이트 남음 · 은마 가격으로 빠짐, N4 토지거래허가 아파트 REG
- 기록하는 법: 각 기대 결과 파일 `human_checked`에 날짜 → `data-src/release-gates.yaml` H-68 confirmed.
- 걸리는 시간: 약 30분

## H-69 리스트 화면 사용 테스트(A05 · AI 집찾기 비서)

- 종류: 제품 검토(미리보기 보류 가능, 유료 베타 A13 전 필요). 미리보기 배포(H-63) 뒤에 할 수 있다.
- 무엇인가: 팀원 5명이 `/list`를 보고 "왜 이 순서인지"(조건 충족 순 문장·같을 때 나누는 기준)와 빠진 단지의 이유를 스스로 설명할 수 있는지(계획서 15-3). 화면 구성은 docs/pivot/LISTUP_SCREEN.md.
- 확인할 것:
  - [ ] 5명 중 몇 명이 정렬 기준을 설명했는지, 헷갈린 문장
  - [ ] 빠진 단지 보기·완화 제안·확인 담기를 찾았는지
- 기록하는 법: 결과를 docs/review/ISSUES.md에 적고 `data-src/release-gates.yaml` H-69 confirmed.
- 걸리는 시간: 약 60분

## H-70 확인 요청 동의 문구 법률 검토(A09a · AI 집찾기 비서)

- 종류: 법률 검토(미리보기 보류 가능, 유료 베타 A13 전 필요). H-62(원칙 1 개정)와 같은 자문에서 보면 된다.
- 무엇인가: `data-src/consent-texts.yaml`(서버 저장·통화 대행·연락처 전달·국외 이전) 초안 문구. 지금 `status: draft`라 `/check/new` 5단계가 초안 띠를 보이고 보내기 버튼을 비활성으로 둔다. 흐름은 docs/pivot/CHECK_FLOW.md.
- 확인할 것:
  - [ ] 저장 항목(보낼 값 허용 목록 11칸)을 사람 말로 빠짐없이 적었는지
  - [ ] 통화 대행(사무소 최대 4곳·미리 본 대본 그대로)·연락처 전달(선택)·국외 이전(P1) 문구와 필수/선택 구분, 철회 방법
- 기록하는 법: 고친 문구를 consent-texts.yaml에 넣고 `status: approved`·`text_version`을 바꾼 뒤 `data-src/release-gates.yaml` H-70 confirmed.
- 걸리는 시간: 약 60분(자문 시간 제외)

## H-71 공휴일 수동 목록 확인(A11a-1 · AI 집찾기 비서)

- 종류: 자료 확인(미리보기 보류 가능, 실제 통화 A11 전 필요).
- 무엇인가: 특일 정보 API가 코드 30(키 미등록)이라 통화 판단(canPlaceCall)이 쓸 공휴일을 `data-src/holidays-manual.yaml`에 손으로 적었다. 정부 보도자료에서 읽은 날만 적고 못 읽은 날은 `missing`에 비워 두었다.
  확인 전(`status: draft`)이면 모든 통화가 HOLIDAY_DATA_MISSING으로 막힌다.
- 확인할 것:
  - [ ] 2027년 날짜 22일(1월 1일·설 연휴·3·1절·노동절·현충일·제헌절·광복절·추석·개천절·한글날·기독탄신일과 대체공휴일 7일)이 월력요항 붙임 표와 같은지
  - [ ] 비워 둔 날 — 2026년 나머지(특히 12월 25일)·2027년 어린이날·부처님오신날 — 를 원문으로 채움
- 기록하는 법: yaml을 고치고 `status: confirmed`·`confirmed_by`·`confirmed_on` → `npm run build:holidays-manual` → `data-src/release-gates.yaml` H-71 confirmed.
- 걸리는 시간: 약 20분

## H-72 확인 요청 결제 가격(A10 · AI 집찾기 비서)

- 종류: 가격 결정. **위임 확인(프로토타입 임시값, 2026-12-02, D363)** — 확인 1건 4,900원·최대 5건.
- 무엇인가: `data-src/pricing.yaml` `unit_price_per_item`. 서버가 이 값으로 금액을 계산한다(클라이언트 금액은 대조용).
- 확인할 것:
  - [ ] 베타 전 최종 가격 — yaml 한 줄을 바꾸고 `npm run build:server`
- 걸리는 시간: 약 5분

## H-73 토스페이먼츠 결제 연동(A10 · AI 집찾기 비서)

- 종류: 결제 연동(미리보기 보류 가능, 유료 베타 A13 전 필요). 실결제는 통신판매업 신고·H-62b 뒤.
- 무엇인가: 서버 어댑터(`src/server/pay/`)는 있고 단위 시험만 했다. 기본 공급자는 가짜(`PAYMENT_PROVIDER=fake`). `toss`인데 키가 `test_`로 시작하지 않으면 `LIVE_KEY_BLOCKED`.
- 확인할 것:
  - [ ] 토스페이먼츠 개발자센터에서 테스트 키(클라이언트·시크릿, `test_`로 시작) 받기
  - [ ] 결제 위젯 화면 연결(다음 지시문) 뒤 테스트 결제 한 번
- 기록하는 법: `data-src/release-gates.yaml` H-73 confirmed.
- 걸리는 시간: 키 받기 약 15분

## H-74 베타 전 메일 발송(외부 SMTP) 연결(A13d · AI 집찾기 비서)

- 종류: 운영 설정(미리보기 보류 가능, 비공개 베타 전 필요). 목표 2027-01-25.
- 무엇인가: 팀원 테스트는 카카오 로그인 기본(D379), 이메일 링크는 Supabase 기본 메일 한도 그대로. 베타(30~60명)에서 이메일 로그인을 쓰려면 외부 메일 발송 연결이 필요하다(비용이 생길 수 있음 — S4).
- 확인할 것:
  - [ ] 베타에서 이메일 로그인을 열지(또는 카카오만) 결정
  - [ ] 연다면 Supabase → Authentication → SMTP Settings에 외부 메일 발송 연결, 같은 이메일로 두 번 요청해도 `RATE_LIMIT`이 나오지 않는지
- 기록하는 법: `data-src/release-gates.yaml` H-74 confirmed(카카오만으로 정하면 그 결정을 note에).
- 걸리는 시간: 결정 약 10분 · 연결 약 30분
