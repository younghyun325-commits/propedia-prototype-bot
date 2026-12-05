# HUMAN_TODO — 사람이 해야 할 일 (P19 재정리 · P20 갱신, 2026-11-16)

P19에서 우선순위 3단계로 다시 묶었다. 같은 일을 가리키던 항목은 합쳤고 번호를 새로 매겼다(옛 P 단위 표기는 각 항목의 "출처"에 남김).
다른 문서(REVIEW_CHECKLIST.md·docs/DEPLOY_PREP.md·CLAUDE.md·/dev/status)는 이 번호(`H-01` 형식)로 가리킨다. 번호를 바꾸면
`tests/docs-links.test.ts`가 깨진 참조를 찾아 실패한다.
**번호 고정(P23)**: 번호는 한 번 정하면 바꾸지 않는다. 새 항목은 지금 가장 큰 번호 다음(**다음 새 번호는 H-82 다음**, DS14-C에서 H-82, DS5-5에서 H-81, DS5-4에서 H-80(지시서의 82번 관문), DS5-1에서 H-79, DS7에서 H-78, DS6에서 H-77, DS4에서 H-76, DS3에서 H-75, A13d에서 H-74, A10에서 H-72·H-73, A01에서 H-62·H-63, A02에서 H-64, A03에서 H-65~H-67, A04에서 H-68, A05에서 H-69, A09a에서 H-70, A11a-1에서 H-71, P36에서 H-55·H-56, P52에서 H-57~H-59, P58에서 H-60, P60에서 H-61(P59F에 예약)을 씀 — 계획서 v5.2가 "H-55·H-56"이라 부른 두 관문은 이 저장소 번호로 H-57·H-58)을 쓰고, 끝났거나 지운 번호는 다시 쓰지 않는다.
문서 안 순서는 묶음(배포 전 필수·배포 후 가능·선택) 안에서 자유롭게 둔다(번호가 이어지지 않아도 된다).

- **누가**: 영현님(제품 판단·검토) / 전문가(세무·대출·법률) / 디자이너(Figma) / 개발(코드 작업이 필요한 결정 뒤 실행)
- **걸리는 시간**은 대략의 분 단위 추정이다(자료를 찾는 시간 포함, 기다리는 시간 제외).
- **배포 관문(P20)**: "1. 배포 전 필수" H-01~H-14·H-51(P24)·H-52(P29)·H-53(P30)·H-54(P34)·H-55·H-56(P36)·H-57(P53)·H-60(P58)·H-61(P60)·H-62·H-63(A01)·H-64(A02)·H-65~H-67(A03)·H-68(A04)·H-69(A05)·H-70(A09a)·H-71(A11a-1)·H-72·H-73(A10)·H-74(A13d)는 `data-src/release-gates.yaml`에 같은 번호로 있다. 하나를 끝내면 여기서 체크하고 yaml에서
  `status: confirmed`·`confirmed_on`·`confirmed_by`를 채운다. `npm run check:release`가 열린 관문을 보여 주고, 하나라도 열려 있으면 실패한다.
- **관문 결정 시트(P25)**: 열린 관문마다 확인할 곳·적을 값·미리보기 보류 가능 여부는 [docs/review/GATES.md](docs/review/GATES.md). 미리보기 배포는
  `npm run check:release -- --preview`(보류 가능 관문은 `status: waived_preview` + `waived_on`·`waived_by`·`reason`, docs/DEPLOY_PREP.md 8).

## 목차

1. 배포 전 필수 (H-01 ~ H-14, H-51, H-52, H-53, H-54, H-55, H-56, H-57, H-60, H-61, H-62, H-63, H-64, H-65, H-66, H-67, H-68, H-69, H-70, H-71, H-72, H-73, H-74 — H-03은 P24, H-11은 P25, H-08·H-13은 P26에 끝남)
2. 배포 후 가능 (H-15 ~ H-35, H-59, H-75, H-76, H-77, H-78, H-79, H-80, H-81, H-82)
3. 선택 (H-36 ~ H-50, H-58)
4. 부록 A. 규칙 원문 대조 표
5. 부록 B. 끝난 항목(기록)

---

## 1. 배포 전 필수

- [ ] **H-01 숫자를 내는 미검증 규칙 원문 대조(값 있음 · verified false 18개, P23 D5로 10 → 18).** **(P26 미리보기 한정 보류, 2026-11-16 — 화면에 확인 전 표시. 정식 공개 전에는 여전히 필요)** 화면 숫자에 바로 쓰인다: `ltv.regulated.no_home` 40%·`ltv.regulated.first_buyer` 70%·
      `ltv.regulated.multi_home`(제한)·`cap.price_band`(15억 이하 6억·25억 이하 4억·25억 초과 2억)·`credit.over_100m`·`region.regulated`(서울 전체, 경기 목록 비어 있음)·
      `dsr.cap.tier1` 40%·`dsr.cap.tier2` 50%·`dsr.stress.capital_variable` +3.0%p·`tax.interest_income.rate` 15.4%. 효력 시작일(임시 2025-10-16·2026-01-01)도 원문으로 고친다.
      대조 시트: **[docs/RULE_VERIFICATION.md](docs/RULE_VERIFICATION.md)**(민감도 큰 순 카드, `source_hint`·값이 보이는 화면·대조 칸, `npm run report:rules`).
      yaml 고치는 법(3줄):
      1. 파일 `data-src/rules.yaml`에서 그 `rule_key` 행을 찾는다(값이 다르면 행을 고치지 말고 version을 올린 새 행 + 옛 행 `effective_to`).
      2. `value`(원문 값)·`source_url`(원문 주소)·`verified: true`로 바꾼다.
      3. `verified_on: 2026-MM-DD`(대조한 날)·`verified_by: 영현`(확인한 사람)을 채운다 — 셋(verified_on·source_url·verified_by) 중 하나라도 비면 `npm run build:rules`가 막는다.
      표는 부록 A. — 누가: 전문가(대출·세무) 확인 + 영현님 반영 · 어디서: 10·15 주택시장 안정화 대책 보도자료, 금융위원회 DSR·스트레스 DSR 자료, 소득세법·지방세법 · 대략 120분
      **P23 결정 D5-(b)**: 검증 기록(verified_on·verified_by)이 없던 8개(가정 `assumption.*` 5개·`realization.*.2026` 3개)를 `verified: false`로 되돌렸다(값 그대로, `verified_note`). 그래서 값이 있는 미검증 규칙은 18개이고
      모두 RULE_VERIFICATION.md에 카드가 있다. 가정 5개는 원문이 아니라 Propedia 계산 가정이라, 확인할 때 근거(왜 이 만기·금리인지)를 `source_url` 또는 note에 적고 세 필드를 채운다.

- [ ] **H-02 미검증 규칙이 화면에 "확인 전"으로 보이는지 점검.** **(P26 미리보기 한정 보류, 2026-11-16 — rule-badges 테스트 통과, 검토에서 누락 없음. 정식 공개 전에는 여전히 필요)** P20에서 S10 세후 금리 줄·요약 패널·근거 버튼(접혀 있어도)·S09 도우미·S12 최대 매입가·S13 '이 동' 등
      빠졌던 곳에 "확인 전"(값이 없는 규칙은 "반영 안 됨")을 더했고 tests/rule-badges.test.tsx가 화면마다 강제한다(규칙 사용처 docs/RULE_USAGE.md).
      남은 일은 사람 눈으로 표시가 잘 보이는지 보는 것. — 누가: 영현님 · 어디서: 개발 서버 /dev/preset → S03~S13 · 대략 20분
- [x] **H-03 중개사무소 대표자 성명 표시 범위.** (끝남 · P24, 2026-11-16) **결정 D7-(a)**: 대표자 성명은 표시하지 않는다(영현님, 대화로 결정).
      release-gates.yaml H-03 `confirmed`(note "표시하지 않음. 기본 빌드가 rep_name 제외"). `npm run build:brokers`는 이 결정이면 confirmed여도 늘 대표자 필드를 뺀다(`--with-rep`도 무시, P24).
      자료 이용 조건 원문 확인은 **H-51**로 나눴다. [결정 D7](docs/review/DECISIONS.md#d7-대표자-성명-공개-여부-h-03) — 누가: 영현님 · 어디서: 대화 · 대략 0분
- [ ] **H-04 한국은행 ECOS 이용 조건.** **(P26 미리보기 한정 보류, 2026-11-16 — 비영리 비공개 미리보기, 출처 화면 있음. 정식 공개 전에는 여전히 필요)** KOSPI(901Y014, 작성기관 한국거래소)·원/달러·예금·대출 금리를 쓴다. ECOS 이용약관(자바스크립트 화면)·한국은행 저작권정책 페이지를 자동으로 읽지 못했다.
      브라우저에서 원문을 확인해 data-src/index-sources.md와 /sources 카드의 "이용 조건 확인 중"을 바꾼다. — 누가: 영현님 · 어디서: ecos.bok.or.kr 이용약관 · 대략 20분
- [ ] **H-05 교육 자료 이용 조건 원문 확인.** **(P26 미리보기 한정 보류, 2026-11-16 — H-04와 같은 이유. 정식 공개 전에는 여전히 필요)** 전국초중등학교위치표준데이터(15021148)·한국교육시설안전원 초등학교통학구역(15159265)·학교학구도연계정보(15159266)·상가(상권)정보(15012005)·
      전국도서관표준데이터(15013109)·서울시 학원 교습소정보(OA-23036)가 모두 "이용허락범위 제한 없음"으로 읽혔다(페이지 license·DCAT rights). 데이터셋 페이지 원문에서 다시 보고,
      학구도 자료의 출처 표시 문구가 따로 있는지 본다. — 누가: 영현님 · 어디서: data.go.kr 각 페이지, data-src/education-sources.md · 대략 30분
- [x] **H-06 참고 레이어(서울플랜+) 공공누리 4유형 처리.** (끝남 · P63-2d, 2026-11-30) **결정됨: 끈 채로** — 영현 대화 결정. 레이어 ⓘ "이용 조건 때문에 보여 드리지 않아요"(release-gates.yaml confirmed). **(P26 미리보기 한정 보류, 2026-11-16 — 가공 있음으로 판정해 레이어를 끄고(FEATURES.refLayers=false, dist에서 제외) 배포하지 않음. 정식 공개 전에는 여전히 필요)** 도시계획사업·의제처리구역 참고 레이어는 공공누리 4유형(비상업·변경금지)이라 '참고·비상업' 배지로 두었다.
      공개 배포 전에 빼거나 이용 허락을 받는다. 필지·법정동 경계(브이월드 2D)는 원본 기록상 1유형 — 원문 확인. — 누가: 영현님 · 어디서: 서울플랜+ 데이터 페이지 · 대략 20분
- [x] **H-07 브이월드 키에 배포 주소 등록 + 환경 변수.** (끝남 · P63-2d, 2026-11-30, 영현 일괄 승인(프로토타입) — 원문 대조·전문가 검토 생략. basemap:check WMS 3/3·필지 통과) 배경 지도(WMTS) 키와 데이터 API 키에 지금 등록된 주소(localhost:3000 기준)에 미리보기(`localhost:4180`)·배포 주소를 더한다.
      등록 전에는 배포본 S13 배경이 안 뜨고 필지 조회가 실패한다. Vercel 환경 변수 3종(`VWORLD_WMTS_KEY`·`VWORLD_API_KEY`·`VWORLD_DOMAIN`)을 넣고, 일일 호출 한도를 확인한다
      (필지 1번 = 연속지적도 1 + 토지 3~5회). `index.html` referrer가 `same-origin`이라 타일 요청에 Referer가 안 간다 — 키 확인이 Referer를 보면 S13만 예외를 둘지 정한다.
      **(P52, D174·D175) 브이월드 키 확인**: 서울(icn1) 이전 뒤 남은 실패 원인은 키 설정(INCORRECT_KEY)이다. ① 브이월드 → 마이페이지 → 인증키 관리에서 키가 여러 개인지 보고,
      Vercel의 `VWORLD_API_KEY`·`VWORLD_WMTS_KEY`가 각각 어느 키인지 앞 4글자로 맞춰 본다 ② 각 키의 서비스 URL이 운영 주소(`https://propedia-prototype-mcp.vercel.app`)인지
      ③ 활용 API에 WMS/WFS와 2D데이터 API가 체크돼 있는지. 바꾼 뒤 `npm run vworld:diag`(로컬 직접 시험 + 운영 중계 시험 표와 결론 한 문장)로 바로 확인한다.
      WMS 중계와 필지 조회는 같은 도메인 규칙(`VWORLD_DOMAIN`이 있으면 그 값, 없으면 운영 주소)을 쓴다.
      — 누가: 영현님 · 어디서: vworld.kr 인증키 관리, Vercel 프로젝트 설정 · 대략 30분
- [x] **H-08 원칙 1 예외 승인.** (끝남 · P26, 2026-11-16) **확인 — 서버 함수 2개(PNU·경위도만 VWorld로) 예외 승인**(영현님, 대화로 결정, release-gates.yaml confirmed). 실행 중 바깥 호출 두 가지: S13 배경 타일(`api.vworld.kr/req/wmts`, 타일 좌표만)과 필지 조회 서버 함수(`/api/parcel-at`, PNU 또는 좌표 하나만).
      CLAUDE.md 원칙 1에 예외로 적었다. 받아들일지 정한다. — 누가: 영현님 · 어디서: CLAUDE.md 1장 · 대략 10분
- [ ] **H-09 서버 함수 요청 제한 방식 결정.** **(P26 미리보기 한정 보류, 2026-11-16 — 비공개 링크, 인스턴스 메모리 제한 유지. 정식 공개 전에는 여전히 필요)** `api/parcel-at.ts`의 같은 IP 1초 1회·1분 30회 제한과 10분 캐시는 함수 인스턴스 메모리 기준이라 서버리스에서는 인스턴스마다 따로 센다(약한 제한).
      그대로 둘지, 공유 저장소(예: KV)나 호스팅 제한 기능을 쓸지 정한다(docs/DEPLOY_PREP.md 3). — 누가: 영현님 · 어디서: Vercel 설정 · 대략 20분
- [ ] **H-10 골드셋 53개 확인.** **(P26 미리보기 한정 보류, 2026-11-16 — 영현님 결정. 정식 공개 전에는 여전히 필요)** `npm run dev` → /dev/goldset에서 항목마다 [맞음]/[틀림]/[모르겠음]. 삼익대청아파트(11680-279) ↔ 대청 연결 해제 건도 함께 본다(같은 단지면 name-aliases.yaml).
      끝나면 [YAML 내보내기] → `evals/goldset/complexes.yaml` 덮어쓰기 → `npm run eval:matching` → evals/report.md. — 누가: 영현님 · 어디서: 개발 서버 /dev/goldset · 대략 90분
- [x] **H-11 REVIEW_CHECKLIST.md 검토.** (끝남 · P25, 2026-11-16) S01~S17 화면별 검토와 가로지르는 검토, 문제는 docs/review/ISSUES.md에 적는다.
      영현님이 대화로 "파일을 다 봤고 ISSUES.md에 적을 문제가 없다"고 알림 → release-gates.yaml H-11 `confirmed`(note "REVIEW_CHECKLIST 검토 완료, 이슈 없음"). 체크리스트 칸은 채우지 않았다. — 누가: 영현님 · 어디서: 개발 서버 /dev/preset · 대략 180분
- [x] **H-12 저장소·배포 연결.** (끝남 · P63-2d, 2026-11-30, 영현 일괄 승인(프로토타입). 옛 Vercel 프로젝트 삭제는 공개 뒤 영현이 직접 — docs/review/VERCEL_PROJECTS.md 삭제 대상 표) **(P26: 비공개 저장소 younghyun325-commits/propedia-prototype-front(비공개·빈 저장소 확인), 루트 vercel.json에 noindex·기본 헤더 반영. push는 이력 검사 멈춤(`.env.example` 추적 이력)으로 대기, Vercel 연결은 영현님 — docs/deploy/VERCEL_PREVIEW.md)** GitHub 저장소 생성 → `git remote add origin …` → `git push -u origin main`(**main만**). Vercel 새 프로젝트(Framework Vite, Build `npm run build`, Output `dist`).
      docs/vercel.json.draft를 검토해 루트 vercel.json에 반영할지 정한다. — 누가: 영현님 · 어디서: GitHub·Vercel · 대략 30분
- [x] **H-13 첫 push 전 백업 브랜치 삭제.** (끝남 · P26, 2026-11-16) **D6 (a) 그대로 push, 백업은 저장소 밖 git bundle로 보관 후 삭제** — `../propedia-backups/before-coord-purge-20261116.bundle`(15.9MB, verify 통과), 로컬 브랜치 삭제. 복원 `git clone <bundle>`. `git branch -D backup/before-coord-purge`(브이월드 좌표가 남아 있음, main 기록은 P5.3에서 정리함). 확인 명령은 docs/DEPLOY_PREP.md 6.
      — 누가: 영현님 · 어디서: 로컬 저장소 · 대략 10분
- [ ] **H-14 금융회사 로고(상표) 표시 범위 확인.** **(P26 미리보기 한정 보류, 2026-11-16 — 상품 식별용, bankLogos 스위치로 끌 수 있음. 정식 공개 전에는 여전히 필요)** P22부터 S07·S08 상품 목록의 은행 글자 원 자리에 각 사 로고(public/logos/banks/, 23개 bank_key 중 매핑된 것)를 상품 식별 목적으로 보인다.
      각 사 CI 이용 안내(상표 사용 범위·변형 금지·배경 규정)를 확인한다. 확인 전에 배포해야 하면 `src/config/features.ts`의 `bankLogos`를 false로 바꿔 모든 곳을 글자 원으로 돌릴 수 있다.
      고른 파일과 이유는 data-src/logos/selection.yaml, 그룹 공통 로고를 두 은행에 쓴 곳(BNK·JB·신한)도 함께 본다. — 누가: 영현님(필요하면 법률 자문) · 어디서: 각 은행 CI 안내 페이지 · 대략 40분
- [ ] **H-51 서울 열린데이터 OA-23037 이용 조건 원문 확인.** **(P26 미리보기 한정 보류, 2026-11-16 — H-04와 같은 이유. 정식 공개 전에는 여전히 필요)** (P24에서 H-03과 나눔) 서울 열린데이터광장 OA-23037 '서울시 부동산 중개업소 정보'의 공공누리 1유형(출처표시) 조건을
      원문 페이지에서 다시 확인하고, 화면 출처 문구(S15 위·/sources)가 충분한지 본다. 영향 파일: public/data/gangnam/brokers.json·brokers-detail.json.
      확인 뒤 release-gates.yaml H-51을 confirmed로. — 누가: 영현님 · 어디서: data.seoul.go.kr OA-23037 페이지, data-src/broker-sources.md · 대략 20분
- [x] **H-52 쉬운 설명 원고 검토.** (끝남 · P63-2d, 2026-11-30, 영현 일괄 승인(프로토타입) — 원문 대조·전문가 검토 생략. 모든 설명 review 'reviewed') (P29, 계획서 v3 8장의 예정 번호와 다름 — 실제 최대값 다음 번호) 용어 사전 58개 항목(이후 P33·P36의 고시·구역·참고구역·용도지역 설명도 이 관문)의
      정확성과 말투를 본다. 고칠 문장은 `src/config/glossaryTerms.ts`(이름·한 줄 설명)·`glossaryDetails.ts`(나에게 왜 중요한가·예시·자세히·출처)에서 고치고, 다 본 항목은
      `review: 'reviewed'`로 바꾼다. 출처 링크가 빈 항목(37개)과 국가법령정보센터 조문 링크가 맞는지도 본다. LTV 예시는 P30에서 규칙 값과 겹치지 않는 가상 숫자(55%·20억·11억)로 바꿨다. (P33) 용도지역 색인 한 줄 설명 9개(`src/config/zoningExplain.ts`, 지도 레이어 탭 '용도지역 → 색인 보기')도 같이 본다.
      미리보기 보류 가능(설명 창마다 "쉬운 설명(검토 전)" 표시). — 누가: 영현님 · 어디서: [docs/review/GLOSSARY_REVIEW.md](docs/review/GLOSSARY_REVIEW.md) · 대략 60분
- [x] **H-53 규제 정보 원문 대조 + 2026년 12월 정부 결정 반영.** (끝남 · P63-2d, 2026-11-30, 영현 일괄 승인(프로토타입) — 원문 대조·전문가 검토 생략. 12월 결정 반영은 P64-4) (P30, 계획서 v3 8장의 예정 번호 H-54와 다름 — 실제 최대값 다음 번호) `data-src/regulations.yaml` 3건
      (조정대상지역·투기과열지구·서울 전역 아파트 토지거래허가구역)의 범위·대상·기간·의무를 원문(국토교통부 보도자료·관보·서울시 공고)과 대조한다. 지금 출처는 언론 보도 4건이라
      화면마다 "확인 전" 배지가 붙어 있다. 맞으면 `verified: true`·`verifiedOn`·`verifiedBy`를 채우고(`npm run build:regulations`가 세 칸을 검사), release-gates.yaml H-53을 confirmed로.
      **날짜가 정해진 할 일: 2026년 12월 정부 결정(지정 유지·연장 여부) 발표 직후 regulations.yaml의 `validUntil`·`pending`·`verified`를 갱신한다.**
      갱신하지 않고 2027-01-01이 지나면 화면이 "지정 기간이 지났어요. 연장 여부 확인 전"으로 바뀐다. 세입자가 있는 집의 입주 유예 같은 예외는 원문 대조 뒤 넣는다(notes).
      미리보기 보류 가능(규제 문구마다 "확인 전" 표시). — 누가: 영현님 · 어디서: [docs/plan/P30-regulation-sources.md](docs/plan/P30-regulation-sources.md)·regulations.yaml의 출처 링크 · 대략 40분
- [x] **H-54 건축물대장·GIS건물통합정보 이용 조건 + 건물 나이·높이 기준.** (끝남 · P42h-2, 2026-11-23) **영현 결정 "전부 허용한 것으로 진행"** — 동별 건물 파일 배포·`FEATURES.buildingFiles` true(release-gates.yaml confirmed). 건축HUB 활용 신청과 규칙 숫자 원문 대조는 아직 안 함. (P34, 계획서 v3 8장의 예정 번호 H-52와 다름 — 실제 최대값 다음 번호) 네 가지를 본다.
      ① 건축HUB 건축물대장정보(data.go.kr 15134735)는 **활용 신청부터** 해야 한다(2026-11-21 키가 등록되지 않아 403). 신청·승인 뒤 `npm run fetch:register` → `npm run build:register`.
      이용 조건 원문(이용허락범위)도 그 페이지에서 확인한다. GIS건물통합정보(15052097)도 같이 확인.
      ② 단지 대표 사용승인일 기준(세대수가 가장 많은 날짜, 같으면 이른 날짜. 대장이 없으면 GIS → 단지 정보 → 실거래 건축연도, D24 잠정)과 GIS에 남은 철거 전 건물을 빼는 규칙.
      ③ 높이 추정(지상층수 × `building.floor_height_m` 3m, 확인 전)과 리모델링 15년·재건축 30년 연한 규칙(H-01과 함께 원문 대조). ④ 동별 건물 도형
      `public/data/gangnam/buildings/`(지금 git 제외·dist에서 지움, `FEATURES.buildingFiles`)를 git·배포에 넣어도 되는지 — 되면 .gitignore 줄을 지우고 스위치를 켠다(P35).
      미리보기 보류 가능(연한·층고에 "확인 전" 배지, 건물 파일은 배포에 없음). — 누가: 영현님 · 어디서: [docs/plan/P34-precheck.md](docs/plan/P34-precheck.md)·[docs/plan/P34-register-fields.md](docs/plan/P34-register-fields.md) · 대략 40분(신청 승인 대기 제외)
- [ ] **H-55 조감도·이미지 권리.** (P36, 계획서 v3.1 관문 표의 60번) `data-src/manual/renderings.yaml` 건마다 권리 상태(link_only·kogl_1·permission), permission이면 허락 기록(누가·언제·범위·증빙 파일),
      link_only에 이미지 없음(빌드가 막음), 화면 이미지 아래 출처·"용역사가 그린 초안이라 실제와 다를 수 있어요"(P37). 미리보기는 `public/renderings/`에 이미지가 0개면 막지 않는다(`check:release -- --preview`가 확인).
      — 누가: 영현님 · 어디서: [docs/data/FUTURE_PIPELINE.md](docs/data/FUTURE_PIPELINE.md) 7절 · 대략 10분(조감도 한 건, 허락 답장 대기 제외)
- [ ] **H-56 미래 건물 검토.** (P36, 계획서 v3.1 관문 표의 61번) `data-src/future/<id>.yaml` 숫자마다 원문 쪽과 대조해 `review: { status: 검토 끝, by, on }`, 근거 수준(A·B)과 화면 고지 문구(P37),
      철거 목록(`demolish`, 철거 후보에서 사람이 옮김), 사업 단계 용어(`src/domain/projectStages.ts` — 법 개정으로 바뀔 수 있음), 고시 수집 절차가 원칙 5(자동 수집 없음)를 지키는지.
      미리보기는 결과 파일 모든 사업·도형에 검토 상태가 들어 있으면 막지 않는다("검토 전" 표시). 정식 공개 전 모두 검토 끝. `npm run future:check`가 남은 일을 보여 준다.
      — 누가: 영현님 · 어디서: [docs/data/FUTURE_PIPELINE.md](docs/data/FUTURE_PIPELINE.md)·[docs/plan/P36-future.md](docs/plan/P36-future.md) · 대략 30분(사업 하나)
- [x] **H-57 목적별 규칙 확인.** (끝남 · P63-2d, 2026-11-30, 영현 일괄 승인(프로토타입) — 원문 대조·전문가 검토 생략. 문장 39개 verified, 전문가 검토는 P64-4) (P52 등록, 계획서 v5.2 3-4절의 "H-55") 목적별 규칙 파일(`data/rules/persona-rules.yaml` — P53 틀, P54에서 문장 채움)의 규칙마다 원문 링크를 보고 `verified: true`·`checked_on: 날짜`를 적는다.
      확인 전 규칙은 "확인 전" 배지를 달고 숫자(세율·기간·금액)를 숨긴다. 미리보기를 막는 관문이다(`check:release`가 막는 동작은 P53에서 넣음 — 지금은 문서에만).
      H-53(규제 원문 대조)과 겹치는 규칙이 많아 같은 날 보면 편하다. 먼저 **누가 확인할지**(영현님 직접 또는 맡길 전문가)를 P54 전까지 정한다.
      — 누가: 영현님 + 전문가 · 어디서: [docs/plan/V5_2_PLAN.md](docs/plan/V5_2_PLAN.md) 3-3·3-4절 · 대략 60분(담당 정하기는 10분)
      **P54부터(2026-11-26)**: 새 규칙 7개(`reg_land_permit`·`reg_adjusted_area`·`reg_speculation_area`·`reg_redevelopment`·`reg_member_transfer`·`loan_limit`·`tax_acquisition_count`)에
      세 목적 문장(숫자 없음)과 공식 기관 출처 링크를 넣었고 모두 확인 전이라 `npm run check:release -- --preview`가 H-57로 **막힌다**(예상된 동작, D182).
      - 확인 파일: `data/rules/persona-rules.yaml`
      - 규칙마다 다음을 한다(7개 × 약 5분 = 약 35~45분).
        1. `sources` 링크를 연다.
        2. 세 목적의 `my_case` 문장이 원문과 맞는지 본다.
        3. 맞으면 `verified: true`, `checked_on: YYYY-MM-DD`로 바꾼다.
        4. 틀리면 고칠 문장을 Claude에게 알려 준다.
      - 숫자(세율·기간)를 넣고 싶으면, 확인한 원문 조항과 함께 알려 준다.
      - 바꾼 뒤 `npm run check:persona-rules`·`npm run check:release -- --preview`로 확인한다(결과 파일 public/data/persona-rules.json은 build·dev가 다시 만든다).
      **P55부터**: `data/rules/type-lenses.yaml`도 확인 대상(규칙 4개 — 허가구역 밖·정비사업 진행 단지·오피스텔 칩 설명 + 경매 안내 카드 문장). 같은 방법, 약 20분 더.
      확인 대상 합계: persona-rules.yaml 7개(세 목적 문장 21개) + type-lenses.yaml 4개 = 11개 항목, 약 55~65분.
      **P56부터(2026-11-26)**: 규칙 1개(`reg_dong_notice` 이 동에 걸린 고시, 세 목적 같은 문장)와 답에 따라 바뀌는 문장 11개(`my_case_variants` — `reg_land_permit` 3·`tax_acquisition_count` 6·`loan_limit` 2)가 더해졌다.
      **확인 대상 총 39문장** = persona-rules.yaml 기본 문장 24(규칙 8개) + 답 조건 문장 11 + type-lenses.yaml 4. 약 90~110분(나눠서 해도 됨 — 규칙 하나씩 `verified: true`).
      답 조건 문장은 `when`(어떤 답일 때)과 문장을 함께 본다. 수는 `npm run check:persona-rules`의 "H-57 확인 대상 문장" 줄.
- [x] **H-60 공시지가 데이터 확인(원칙 5 예외).** (끝남 · P63-2d, 2026-11-30, 영현 일괄 승인(프로토타입) — 원문 대조·전문가 검토 생략. 표본 3단지 대조는 P64-4) (P58 등록, D207) 서울 열린데이터광장 OA-1180 '서울시 개별공시지가 정보' 연도별 파일(1990~2026)을 `npm run fetch:land-price`로 **한 번** 받아
      이 앱 단지 필지(PNU 899개)로 거른 값만 저장소에 넣었다(`data-src/land-price/`, 서울 전체 원본은 넣지 않음). 단지 카드 '공시지가 추이'(확인 전 배지)·MCP land_price(값 없음)에 쓰인다. 미리보기를 막는 관문이다.
      ① 예외 범위가 "OA-1180, 수동 1회 수집, 저장소 단지 필지로 거름, verify·build는 네트워크 없음"이 맞는지 ② 화면 이용 조건 표기 "이용허락범위 제한 없음"이 원문 페이지와 같은지 ③ 표본 3개 단지 값을 원문과 대조.
      맞으면 `data-src/land-price/SOURCE.json`의 `verified: true`·`checked_on: YYYY-MM-DD`·`checked_by`와 `src/config/landPrice.ts` `LAND_PRICE_VERIFIED = true`(Claude에게 맡겨도 됨) → `npm run build:land-price` → `npm run check:land-price`.
      — 누가: 영현님 · 어디서: [docs/review/GATES.md H-60](docs/review/GATES.md) · 대략 25분(표본 대조 15분)
- [x] **H-61 계획 모형(동별 3D 추정 모형) 확인.** (끝남 · P63-2d, 2026-11-30, 영현 일괄 승인(프로토타입) — 원문 대조·전문가 검토 생략. 은마·도곡(③ 유지 + 문구 강화), 겹쳐 보기 대조는 P64-4) (P60 등록, 계획서 v5.3 · D225~D233) 은마 계획 모형(탑 29동 + 저층부·시설 7, LOD1.5 — P61-1)은 조합 공개 배치도·조감도를 보고 Claude가 만든 **추정 모형**이고(원본 그림은 배포하지 않음), 미리보기를 막는 관문이다.
      ① 출처 권리(원본은 배포하지 않고 모양만 따라 그린 것이 괜찮은지) ② 겹쳐 보기: `npm run massing:overlay -- daechi-eunma` → docs/review/massing-overlay/daechi-eunma.html을 브라우저로 열어 동 위치·모양
      ③ 층수 출처(29동 모두 조감도 어림) ④ 고시 대조(최고 49층·183.0m·건폐율 50%·획지 222,152.3㎡) ⑤ 배치도 버전(배치도 5,850세대 / 고시 5,893세대).
      맞으면 `data-src/manual/massing/daechi-eunma.yaml`의 `status: confirmed`·`confirmed: true`·`checked_on`·`checked_by: 영현`(Claude에게 맡겨도 됨) → `npm run build:massing` → `npm run check:release -- --preview`.
      — 누가: 영현님 · 어디서: [docs/review/GATES.md H-61](docs/review/GATES.md) · 대략 35분(겹쳐 보기 20분 포함)
- [ ] **H-62 원칙 1 개정 승인(AI 집찾기 비서).** (A01 등록, D267) **미리보기에서도 보류 불가.** A08(서버) 시작 전에 필요하다. CLAUDE.md 0-1의 개정안
      "리스트업까지는 기기 안에서만 계산하고, 확인 요청 때만 동의를 받은 뒤 단지·평형·예산 구간(1억 단위)·입주 시기·활용 방식·주택 수 구간·말하기 스위치·연락처를 서버에 저장한다.
      소득·자산 원값은 어떤 경로로도 보내지 않는다"를 읽고, 저장 항목·동의 문구·보관 기간이 괜찮은지 정한다. 승인 전에는 서버 저장 코드(DB·로그인·결제)를 만들지 않는다.
      맞으면 `data-src/release-gates.yaml` H-62 `status: confirmed`·`confirmed_on`·`confirmed_by`, CLAUDE.md 0-1의 "효력 없음" 표시를 지운다.
      — 누가: 영현님(필요하면 개인정보 전문가) · 어디서: CLAUDE.md 0-1 · 대략 30분
- [ ] **H-63 새 배포 환경 준비(AI 집찾기 비서).** (A01 등록, D267·D269) 미리보기에서는 보류할 수 있지만 운영 공개는 막는다. 이 관문이 확인되기 전에는 배포 스크립트가
      멈춘다(`scripts/guard/deployGate.ts`). ① 새 GitHub 비공개 저장소 ② 새 Vercel 프로젝트(미리보기) ③ 환경 변수 `PUBLIC_SITE_URL`·`VITE_PUBLIC_SITE_URL`(새 주소)
      ④ 브이월드 키 서비스 URL에 새 주소 등록(VWORLD_* 환경 변수) ⑤ Upstash 키(`UPSTASH_REDIS_REST_URL`·`UPSTASH_REDIS_REST_TOKEN`, 연결 코드 `send_conditions`용) 넣기.
      원본 운영 프로젝트(`propedia-prototype-mcp`)에는 연결하지 않는다. 끝나면 release-gates.yaml H-63 confirmed.
      — 누가: 영현님 · 어디서: GitHub·Vercel·브이월드·Upstash 화면 · 대략 60분
- [x] **H-64 통근 목적지 확정(AI 집찾기 비서).** (끝남 · A03b, 2026-12-01, 영현 확정 — 20곳·대표 역 그대로, commute-hubs.yaml status confirmed) (A02 등록) 미리보기에서는 보류할 수 있지만 운영 공개 전 필요. `data-src/commute-hubs.yaml`(status: draft) 20곳 —
      강남구 안 5(강남·역삼·선릉·삼성·양재) + 밖 업무지구 15. 더하거나 뺄 곳, 대표 역 이름을 정한다. A03부터 밖 15곳 좌표도 서울시 역사마스터 정보(OA-21232) 원본에서
      찾았다(`npm run build:hub-coords`, 같은 이름 여러 노선이면 역사_ID가 가장 작은 행 — D288). 질문 5번은 이 목록에서만 고른다(자유 입력 없음). 정하면 `status: confirmed` → `npm run build:hub-coords` → `npm run build:intake-data`.
      — 누가: 영현님 · 어디서: data-src/commute-hubs.yaml · 대략 20분
- [x] **H-65 공공데이터포털 공동주택 관리비 활용 신청·키 넣기(AI 집찾기 비서).** (끝남 · A03b, 2026-12-01 — 관리비 3종(공용관리비·개별사용료·장기수선충당금)·특일 정보 승인, 영현. 수집은 `npm run fetch:kapt-fees`·`npm run fetch:holidays`) (A03 등록) 미리보기에서는 보류할 수 있다. 관리비 서비스
      (국토교통부_공동주택 공용관리비 정보제공 서비스 `AptCmnuseManageCostServiceV3`)가 2026-11-30 시험에서 지금 키(DATA_GO_KR_API_KEY)로 "등록되지 않은 서비스키"(코드 30).
      data.go.kr에서 그 서비스(공용관리비·개별사용료)를 활용 신청하고 승인되면 같은 키로 `npm run fetch:kapt`를 다시 돌린다. 그전까지 사실 `fee.per_m2`는 '확인 불가 ?'(unknown).
      같은 키의 상세 정보(주차, `AptBasisInfoServiceV5/getAphusDtlInfoV5`)는 이미 열려 있어 받았다. 끝나면 release-gates.yaml H-65 confirmed.
      — 누가: 영현님 · 어디서: data.go.kr 마이페이지 활용 신청 · 대략 10분(승인 며칠)
- [ ] **H-66 경로 API 이용 조건 확인·키 발급(통근 시간, AI 집찾기 비서).** (A03 등록) 미리보기에서는 보류할 수 있다. 통근 시간 행렬(단지 931 × 목적지 20)을
      경로 API(예: ODsay 대중교통 길찾기)로 미리 계산하려면 ① 호출 한도(약 1.9만 건) ② **결과를 저장·재사용해도 되는지** ③ 상업적 이용 조건을 원문으로 확인하고 키를 받는다.
      그전까지 `npm run build:commute`는 API를 부르지 않고(호출 코드 없음) public/data/gangnam/commute.json 모든 칸이 '확인 불가 ?'(unknown). 직선거리로 시간을 짐작하지 않는다.
      확인되면 결과를 data-src/raw/commute/에 저장하는 수집 스크립트를 만든다(scripts/commute/build-matrix.ts `RouteFetcher` 자리). 끝나면 release-gates.yaml H-66 confirmed.
      A03b(2026-12-01): 오디세이 Basic 서버 키를 `ODSAY_API_KEY`에 넣었고 `npm run fetch:commute`는 시험 20건까지만(D291). **열린 질문 3개(영현 님 문의 보냄 2026-12-01)**:
      ① Basic 30건 한도가 하루인지 누적인지 ② 업그레이드 요금·한도 ③ 사전 계산 결과 저장 허용(가입 화면 "연구·분석 목적은 구매 문의" 안내 관련).
      A03b-4: 오디세이 약관 제4조 5항 10호(사전 동의 없는 결과 저장·가공·배포 금지)·제6조 6항(비상업적 목적)·제2조(대량 사용은 따로 문의)를 찾았다 — ③의 답이 사전 계산의 전제다.
      시험 20건은 통과(docs/data/ODSAY_API.md), 결과는 공개 파일에 넣지 않았다(`--write-sample`일 때만).
      — 누가: 영현님 · 어디서: 경로 API 사이트 약관·요금 화면 · 대략 30분
- [ ] **H-67 브이월드 공동주택가격 결과 저장 허용 확인(공시가격, AI 집찾기 비서).** (A03 등록) 미리보기에서는 보류할 수 있다. 2026-11-30 시험에서 브이월드
      `ned/data/getApartHousingPriceAttr`(PNU·기준연도 → 호 단위 공시가격)가 단지 3곳 모두 200으로 답해 배치는 기술적으로 된다. 다만 브이월드 오픈API 결과를 파일로 저장해도 되는지는
      확인 전이고, 이 저장소는 브이월드 결과 저장을 따로 승인받아 왔다(P50 필지 경계). 이용 조건 원문을 확인해 허용되면 release-gates.yaml H-67 confirmed → `npm run fetch:pubprice`
      (강남구 단지 대표 PNU 약 900개 × 쪽 수, 호 약 17.7만 행). 대안: 이미 받은 공시가격 파일(data-src/manual/official-apt, 열 배치 확인 대기 H-16). 그전까지 사실 pub_price는 unknown(카드 '준비 중').
      A03b(2026-12-01): 브이월드 저장·표시 허용 문의 보냄(2026-12-01). 답 오기 전까지 운영 공개 차단, 미리보기 보류 가능. 영현 님 지시로 수집은 먼저 구현했다(D289 — 호 단위 원값은 git 밖, 공개 파일은 평형대 중앙값·호 수만).
      — 누가: 영현님 · 어디서: 브이월드 오픈API 이용약관 · 대략 20분
- [ ] **H-68 리스트업 기대 결과 사람 확인(AI 집찾기 비서).** (A04 등록) 미리보기에서는 보류할 수 있지만 유료 베타(A13) 전 필요. `docs/review/LISTUP_PRESETS.md`(`npm run review:listup`이 만듦)에서
      프리셋 N1~N4(원래 판 · 모두 확인됨 판)의 남은 단지·빠진 단지와 이유·완화 제안이 상식에 맞는지 보고, `tests/listup/expected/<preset>.json`의 `human_checked`에 날짜를 넣는다. 끝나면 release-gates.yaml H-68 confirmed.
      — 누가: 영현님 · 어디서: docs/review/LISTUP_PRESETS.md · 대략 30분
- [ ] **H-69 리스트 화면 사용 테스트(AI 집찾기 비서).** (A05 등록) 미리보기 배포(H-63) 뒤에 할 수 있고, 미리보기에서는 보류할 수 있지만 유료 베타(A13) 전 필요. 팀원 5명이 `/list`를 보고
      "왜 이 순서인지"(조건 충족 순 문장·같을 때 나누는 기준)와 빠진 단지의 이유를 스스로 설명할 수 있는지 본다(계획서 15-3). 화면 구성은 `docs/pivot/LISTUP_SCREEN.md`. 끝나면 release-gates.yaml H-69 confirmed.
      (A07 메모) 범위를 **리스트·상세 사용 테스트**로 넓힌다 — 상세(`/complex/:id`, `docs/pivot/COMPLEX_SCREEN.md`)에서 "왜 리스트에 있는지(또는 빠졌는지)"·"살 수 있나" 표를 스스로 설명할 수 있는지도 본다.
      — 누가: 영현님 + 팀원 5명 · 어디서: 미리보기 `/list` · 대략 60분
- [ ] **H-70 확인 요청 동의 문구 법률 검토.** (A09a 등록) `data-src/consent-texts.yaml`(서버 저장·통화 대행·연락처 전달·국외 이전)은 법률 자문 전 초안이라
      `/check/new` 5단계가 초안 띠를 보이고 보내기 버튼을 비활성으로 둔다. 미리보기에서는 보류할 수 있지만 유료 베타(A13) 전 필요. H-62(원칙 1 개정)와 같은 자문에서 보면 된다.
      끝나면 consent-texts.yaml `status: approved`·`text_version`을 바꾸고 release-gates.yaml H-70 confirmed. 흐름은 `docs/pivot/CHECK_FLOW.md`.
      — 누가: 영현님 + 법률 자문 · 어디서: data-src/consent-texts.yaml · 대략 60분(자문 시간 제외)
- [ ] **H-71 공휴일 수동 목록 확인.** (A11a-1 등록) 특일 정보 API가 코드 30(키 미등록)이라 `data-src/holidays-manual.yaml`에 정부 보도자료에서 읽은 날만 적었다
      (2027년 월력요항 보도자료·2026 노동절·제헌절 보도자료). 확인하지 못한 날(2026년 대부분·2027년 어린이날·부처님오신날)은 `missing`에 비워 두었다 — 원문(월력요항 붙임 표·관보)으로 채우고
      `status: confirmed`·`confirmed_by`·`confirmed_on`을 적은 뒤 `npm run build:holidays-manual`. 그 전에는 모든 통화가 HOLIDAY_DATA_MISSING으로 막힌다. 미리보기 보류 가능, 실제 통화(A11) 전 필요.
      — 누가: 영현님 · 어디서: data-src/holidays-manual.yaml · 대략 20분
- [x] **H-72 확인 요청 결제 가격.** (A10 등록, 위임 확인 2026-12-02 — D363) 프로토타입 임시값 확인 1건 4,900원·최대 5건. 최종 가격은 베타 전 `data-src/pricing.yaml` 한 줄로 바꾼다.
      — 누가: 영현님 · 어디서: data-src/pricing.yaml · 대략 5분
- [ ] **H-73 토스페이먼츠 결제 연동.** (A10 등록) 서버 어댑터·단위 시험까지. 테스트 키(`test_`)를 받으면 위젯 화면을 연결한다. 기본은 가짜 결제, `live_` 키는 코드가 막는다(LIVE_KEY_BLOCKED).
      미리보기 보류 가능, 유료 베타(A13) 전 필요. 실결제는 통신판매업 신고·H-62b 뒤. 끝나면 release-gates.yaml H-73 confirmed.
      — 누가: 영현님 · 어디서: 토스페이먼츠 개발자센터 · 대략 15분
- [ ] **H-74 베타 전 메일 발송(외부 SMTP) 연결.** (A13d 등록, D379) 팀원 테스트는 카카오 로그인 기본이고 이메일 링크는 Supabase 기본 메일 한도 그대로다(외부 메일 발송은 비용 S4라 연결하지 않음).
      비공개 베타(30~60명) 전 이메일 로그인을 열지·외부 메일 발송을 연결할지 다시 정한다. 미리보기 보류 가능, 목표 2027-01-25. 끝나면 release-gates.yaml H-74 confirmed.
      — 누가: 영현님 · 어디서: Supabase Authentication → SMTP Settings · 대략 40분

## 2. 배포 후 가능

- [ ] **H-15 값이 없는 규칙 원문 확인(null 26개).** 화면에는 "반영 안 됨"·"계산하지 않았어요"로 보이고 숫자를 만들지 않는다. 묶음: 비수도권·비규제 LTV와 스트레스(`ltv.capital_nonregulated`·`ltv.non_capital`·
      `dsr.stress.non_capital`·`dsr.stress.factor.fixed|mixed|periodic`·`credit.income_multiple`), 오피스텔(`ltv.non_housing.*`·`housing_count.officetel_residential`·`officetel.*` 4종),
      기회비용 세금·비용(`cost.sale_brokerage.rate`·`cost.purchase_brokerage.rate`·`tax.acquisition.rate`·`tax.capital_gains`·`tax.holding`), 받는 보증금(`loan.with_tenant_deposit`·
      `cost.jeonse_guarantee`·`tax.rental_income`), 주식(`tax.stock.*` 3종·`cost.stock.trading`). 표는 부록 A. 널리 알려진 숫자라도 출처 확인 전에는 넣지 않는다.
      — 누가: 전문가(세무·대출) · 어디서: 법령·감독규정·보도자료 · 대략 240분
- [x] **H-16 공시가격 열 배치 직접 대조.** (끝남 · A04-0, 2026-12-01, 영현 확인 — 근거: A03b-4(커밋 `837249a0`) 브이월드 공동주택가격 대조, 표본 20호 일치 20 · 겹치는 136,576호 전체 불일치 0, docs/data/PUBPRICE_API.md.
      `official-apt-layout.yaml`의 `confirmed`는 아직 false — 켜면 다음 `build:estimates`부터 배수법(M1b)·현실화율 역산(M2)이 켜져 `/pro` 추정 숫자가 바뀌므로 따로 지시가 있을 때 `npm run confirm:official`부터 돌린다.) `data-src/manual/official-apt-check.yaml`에 3호(은마 1동 209호·강남더샵포레스트 210동 1201호·역삼2차아이파크 102동 902호)의 전용면적·공시가격을 적고
      `npm run confirm:official && npm run load:official && npm run build:estimates && npm run backtest:estimates -- --official=on`. 확정되면 배수법(M1b)·현실화율 역산(M2)이 켜지고
      추정 없음 282행 일부와 S12 커버리지(30평대 70%)가 늘어난다. 헤더 있는 CSV(data.go.kr 3073746)를 받으면 열 이름으로 확정할 수도 있다.
      — 누가: 영현님 · 어디서: 부동산공시가격알리미(realtyprice.kr) · 대략 30분
- [ ] **H-17 한양7 대표 지번과 같은 PNU 4건 결정.** `data-src/complex-pnu-overrides.yaml`에 근거를 주석으로 적어 두었다(528번지 12건 모두 '한양7', 527번지 0건, 원본 시연 목록 527 = 한양7차·528 = 한양아파트).
      한양7은 `keep | use_origin | <PNU>`, 4건(대치미도맨션·개포경남아파트·대치선경·압구정현대아파트)은 `keep | <원본 단지 id>`. 고시의 한양7 연결 필지(528, map_reading)도
      프로토타입 검수(verified) 뒤 다시 가져온다. — 누가: 영현님 · 어디서: yaml 파일, /dev/complexes · 대략 30분
- [ ] **H-18 오피스텔 합치기 2쌍 결정.** `data-src/officetel-overrides.yaml`: 역삼동 에스케이허브(708-26) + 에스케이허브젠(831-45), 삼성동 LG선릉에클라트B(142-3) + LG선릉에클라트(142-7).
      `decision: split | merge` 뒤 `npm run build:officetels && npm run build:officetel-estimates && npm run build:rents`. — 누가: 영현님 · 어디서: yaml, /dev/complexes · 대략 20분
- [ ] **H-19 계획·사업 고시 자료 늘리기와 검수.** gosi.json은 문서 10건, 14개 동 중 3개 동에만 항목이 붙어 있다(나머지 '자료 없음'). 프로토타입(../propedia-pretotype-main)에서 강남구 공고·고시를
      더 추출한 뒤 `npm run import:gosi`. 검수 대기 13건(2030 생활권계획 배경 항목)은 /dev/gosi에서 accept·reject → `data-src/manual/gosi-review.yaml`(배경 항목이라 동별 수는 늘지 않음).
      제외 항목: 검수 필요 13·순위 없는 배경 12. — 누가: 영현님 + 개발 · 어디서: 프로토타입 저장소, /dev/gosi · 대략 120분
- [ ] **H-20 데이터 갱신 주기 정하기.** 실거래·추정(`fetch:gangnam`)·금리(`fetch:all`)·지도 스냅샷(`map:export`)·중개사무소(`fetch:brokers`·`build:brokers`)·교육(`fetch:education`·`build:education`).
      권장 월 1회. 60일 넘으면 사이드바가 경고한다. 갱신할 때 `npm run report:data`로 docs/DATA_ASOF.md를 다시 만든다. — 누가: 영현님(주기) + 개발(실행) · 대략 10분(결정)
- [ ] **H-21 추정·전세 감시.** 다음 build:estimates 때 검증 구간 치우침(아파트 rolling 평균 오차 +4.2%, 오피스텔 +2.1%)을 본다(보정은 검증 구간 근거로만). 전세가율 flag(30평대 area_mismatch 7개 동 14행,
      thin_data 신사·율현, jeonse_ratio_low 압구정 — 계산 오류 아님)는 `npm run diag:jeonse`로 다시 본다. /dev/estimates·evals/price_backtest.md 확인.
      — 누가: 영현님 · 어디서: /dev/estimates·/dev/status · 대략 30분(갱신 때마다)
- [ ] **H-22 중개사무소 자료 보완.** X·Y 좌표계가 페이지에 없어 UTM-K(EPSG:5179)로 보고 GIS 건물 중심점과 대조했다(중앙값 10.7m) — 서울시에 문의해 적는다.
      행정처분 기간 필드가 없어 '업무정지' 상태만 뺀다 — 처분 기간을 주는 공개 자료가 있는지 본다. — 누가: 영현님 · 어디서: 서울 열린데이터광장 문의 · 대략 30분
- [ ] **H-23 통화 대본 소리 내어 읽기.** S16 대본(인사·조건·질문·마무리)을 실제로 읽어 본다. P19에서 사무소 이름의 법인 형태를 떼고("안녕하세요, ○○ 맞으시죠?"), 기호를 말로 바꾸고, 한 줄 한 질문으로 나눴다.
      어색한 이름(영문·숫자로 끝남)·숫자 기준·협상처럼 읽히는 문장이 없는지 본다. — 누가: 영현님 · 어디서: /dev/preset 시나리오 2 → S16 · 대략 15분
- [ ] **H-24 진짜 흐림 결정.** 실제 브라우저에서 개발 서버 /dev/map을 열어 흐림(2·4·6px)을 켜 보고 쓸지 정한다(헤드리스 4px 59fps). 쓰면 `src/features/map/flags.ts` 운영 조건을 바꾼다.
      — 누가: 영현님 · 어디서: /dev/map · 대략 15분
- [ ] **H-25 S&P500 출처 결정.** 비활성("자료 출처 확인 중"). ECOS 902Y002(OECD) 'USA 미국'은 S&P500 이름이 아니고, FRED SP500·S&P DJI 약관은 재배포를 막는다.
      S&P DJI에 통계(연평균·최대 하락) 공개 허락을 구할지, OECD 미국 지수를 다른 이름으로 쓸지 정한다. 쓰게 되면 원/달러 2024-12 = 1,470을 외부 공표값과 대조해 tests/fixtures/index-anchors.json에 넣는다.
      — 누가: 영현님 · 어디서: data-src/index-sources.md · 대략 30분
- [ ] **H-26 어린이집·유치원 자료.** 전국어린이집표준데이터(15013108)는 2019년 기준·좌표 없음, 서울시 어린이집 정보(OA-20300)는 공공누리 4유형이라 쓰지 않았다.
      어린이집정보공개포털 또는 유치원알리미 API 인증키를 받을지 정한다(받으면 fetch:education에 붙이고 S01 항목을 연다). — 누가: 영현님 · 어디서: 각 포털 · 대략 30분
- [ ] **H-27 학원 수 기본값.** 1순위 자료에는 독서실 75·직업기술 134곳(강남구)도 '학원'으로 들어 있다. P19에서 "독서실·직업기술 제외" 스위치를 S13·S16에 두었고 기본은 꺼짐(P17·P18 숫자 유지).
      기본값을 켬으로 바꿀지 정한다. — 누가: 영현님 · 어디서: S13 학원 구성 보기 · 대략 10분
- [ ] **H-28 교육 기준 기본값 검토.** 초품아 300m·초 500m·중 800m·학원 1km 100곳·도서관 800m·어린이집 500m(모두 직선거리, 화면 기본값, src/config/education.ts).
      — 누가: 영현님 · 대략 10분
- [ ] **H-29 Figma 반영(전체 묶음).** P4~P18 목업과 다른 점: S01 매물 유형 복수·활용 방식 카드·전월세 기준치·교육 기준 칩, S02·모든 화면 "다음" 비활성 상태, S07·S08 은행 로고 → 은행명 텍스트·공시 태그,
      S09 최대 시세 병기·자금 구성 도우미, S10 비교 기준 탭(예금·주가지수, KOSPI 과거 중앙값), S11(새 화면)·비교 기준별 표·"(원금의 n배)", S12(새 화면, 조건 줄·열 선택·교육 열·빈 상태),
      S13 동네 지도·교육 요약·학원 구성 보기, S14 카드 교육 줄, S15~S17(docs/screens/p18), 화면 묶음 받는 동안 표시, S04 '주가지수(KOSPI·S&P500)'.
      화면 전체 세트는 docs/screens/review/. — 누가: 디자이너 · 어디서: Figma · 대략 480분
- [ ] **H-30 전월세 기준치의 아파트 범위.** rent-ranges.json 아파트는 국토교통부 아파트 전월세 전체(단지 매칭과 무관, '기타' 분류 포함)다. 단지 목록 범위로 줄일지 정한다. — 누가: 영현님 · 대략 10분
- [ ] **H-31 전월세 계약구분 빈 값.** 최근 12개월 347건은 신규·갱신을 몰라 비교에서 뺐다. 신규로 볼지 정한다. — 누가: 영현님 · 대략 10분
- [ ] **H-32 분양권 자료 확인.** 미연결 3개(`data-src/review/presale-unlinked.csv`: 대치푸르지오발라드·아츠논현·대우디오빌), `ownershipGbn` 빈 값(22건)을 분양권으로 둔 것이 맞는지.
      — 누가: 영현님 · 대략 20분
- [ ] **H-33 '기타' 분류 K-apt 9개.** 도시형 생활주택·연립·분류 빈 값 9개를 complexes.json에서 뺐다. 넣을지, 넣는다면 아파트·비주택 중 어느 대출 규칙을 쓸지. — 누가: 영현님 + 전문가 · 대략 20분
- [ ] **H-34 미매칭 단지 이름 정리.** `data-src/review/complex-unmatched.csv`(486개 aptSeq). 같은 단지 다른 표기면 name-aliases.yaml, 브랜드 표기면 brand-map.yaml → `match:complexes` → `build:gangnam`.
      — 누가: 영현님 · 대략 60분
- [ ] **H-35 미리보기 포트 4180.** 이전 작업 때 다른 프로세스가 4180을 쓰고 있었다. 무엇인지 확인한다(검토 스크립트는 빈 포트를 고른다). — 누가: 영현님 · 대략 5분
- [ ] **H-59 조감도·평면도 출처 주소 모으기.** (P52 등록, 계획서 v5.2 10장 4번) P57(조감도·평면도) 전까지 사업마다 조감도·평면도가 실린 원문 주소(고시·공고·조합 공개 자료) 목록을 모은다.
      권리 상태는 H-55 규칙(link_only·kogl_1·permission)을 따른다. — 누가: 영현님 · 어디서: data-src/manual/renderings.yaml · 대략 30분
      **P57부터(2026-11-27)**: 모을 곳 목록은 [docs/review/MEDIA_TODO.md](docs/review/MEDIA_TODO.md)(`npm run list:media-gaps`), 넣는 도우미 `npm run add:rendering -- <사업 id> <주소>`·`npm run add:floorplan -- <단지 id> <전용면적> <주소>`
      (자세히는 [GATES.md H-59](docs/review/GATES.md)). 평면도 기록 파일 `data-src/manual/floorplans.yaml`(Claude는 평면도를 찾아 넣지 않음, D200 — 청약홈 모집공고·단지 공식 홈페이지 주소를 모아 주면 넣어 줌).
      Claude가 넣은 확인 전 조감도는 링크를 열어 조감도가 실려 있으면 `confirmed: true`(건당 약 1분). 평면도는 모은 만큼(건당 약 2분).
      지금 확인 전 조감도 **2건**(은마 `r-daechi-eunma-1` · 도곡개포한신 `r-dogok-gaepo-hanshin-1`, 둘 다 정비사업 정보몽땅 조감도 탭) — 약 2분.
- [ ] **H-75 이용약관·개인정보처리방침 문서.** (DS3-1 등록, D404) 새 홈 푸터에 두 이름이 있지만 문서가 없어 링크 없이 글자만 둔다. 실사용(H-62b) 전에 법률 자문과 함께 두 문서를 정하면
      화면 주소(예 `/terms`·`/privacy`)를 만들고 푸터를 링크로 바꾼다. 팀원 테스트(테스트 데이터)는 막지 않는다. 실사용 전 관문(SCHEDULE.md). — 누가: 영현님(+ 법률 자문) · 대략 60분
- [x] **H-76 Vercel 함수 개수 한도.** (DS4 P0 등록 — 끝남: hf1에서 서버 함수를 api/gateway로 합침, 19 → 8개, 배포 점검 통과) `api/` 서버 함수가 19개라 Vercel 무료(Hobby) 요금제의 배포당 12개 한도를 넘는다 — 새 배포가 실패하고 옛 빌드(9dbb875, 함수 7개)가 남은 원인 후보.
      Vercel → Deployments 맨 위 배포가 Error이고 로그에 "No more than 12 Serverless Functions"가 있으면 확정. (a) Pro 요금제로 바꾸기 (b) 서버 함수를 라우터 하나로 합치기(Claude 코드 작업) 중 정해 주세요. — 누가: 영현님 · 대략 5분
- [x] **H-77 팀 테스트 기간 push 규칙.** (DS6 P0 등록, D421 — 끝남: DS7 위임 결정 D430) 12/20부터 작업·push는 `dev`(Preview), `main`은 하루 1번 이내 fast-forward(verify + 빠른 화면 검사 + Preview `/`·`/list` 확인, `release:` 커밋), 긴급 수정만 바로 main.
      남은 일: Vercel → Settings → Git에서 Production Branch가 `main`인지 한 번 확인(docs/pivot/USER_TODO.md 5번). — 누가: 영현님 · 대략 2분
- [ ] **H-78 평수·집 종류를 두 곳에서 읽음.** (DS7 P0 등록, D440) 새 화면은 새 조건 칸과 옛 `/pro` 조건 칸(집 종류·평형대)을 합쳐 읽어(더 새 값이 이김), 옛 `/pro` 지역 표의 평형대 칩만 눌러도 새 흐름 평수가 바뀔 수 있다.
      팀 테스트는 막지 않음(테스터는 `/pro`를 쓰지 않음). 고치는 안 (a) 새 흐름은 표 기준 칸(`regions.band`)을 읽지 않기 (b) DS8 `/pro` 제거 때 합치기를 지우기 — 고를 것을 정해 주세요. — 누가: 영현님 · 대략 5분
- [ ] **H-79 맞은 조건 비율 표시 형식.** (DS5-1 등록, D449) 지금은 "7개 중 4개 맞아요"·`4/7` 배지·7칸 막대(`formatMatch` 한 곳). 비율을 백분율(예: 57%)로 보여 줄지, 점수로 보여 줄지 결정 필요 — 점수 표현은 단지 평가처럼 보일 수 있음(원칙 4·금지어 '점수').
      팀 테스트는 막지 않음(지금 형식 그대로). 정하면 `src/app/v2/list/listV2Model.ts formatMatch`만 바꾼다. — 누가: 영현님 · 대략 5분
- [ ] **H-80 위치 점이 없는 단지 3곳의 좌표 받기(주소 → 좌표 키).** (DS5-4 등록, D490·D497 — 지시서의 82번 관문) 위치 점이 없던 69곳 중 60곳은 저장소의 연속지적도 필지 도형으로 채웠고,
      필지 도형조차 없는 3곳(디아크리온강남 아파트 — PNU 없음 · 도곡한라비발디아파트 · 율현동 강남블루지움)은 비어 있다(목록 [docs/data/POINTS_FILLED.md](docs/data/POINTS_FILLED.md)).
      채우려면 결과 **저장이 허용되는** 주소 좌표 서비스 키가 필요하다 — 브이월드 지오코더는 저장 금지라 쓰지 않는다(P5.2).
      받는 곳: 도로명주소 개발자센터(business.juso.go.kr) → API 신청 → "좌표제공 API" 신청 → 승인 키를 `.env.local`에 이름만 정해 넣고 알려 주기(이용약관의 결과 저장 조항을 먼저 확인).
      검사에 걸려 비운 6곳(같은 필지 다른 자료 점과 100m 넘게 차이 2 · 다른 단지 점과 10m 안 겹침 4)은 키와 관계없다. 팀 테스트는 막지 않음. — 누가: 영현님 · 대략 15분
      (DS5-5 D500: 9곳 목록과 다음 시도 방법은 [docs/data/POINTS_MISSING.md](docs/data/POINTS_MISSING.md), 카드에는 "지도 위치를 확인하고 있어요")
- [ ] **H-81 성남 쪽 대형마트 좌표 자료.** (DS5-5 등록, D506) 생활 박스의 버스 정류장·병원은 서울 밖(성남 등) 시설을 키 없는 전국 파일로 더했지만
      (국토교통부 전국 버스정류장 위치정보 15067528 · 건강보험심사평가원 전국 병의원 및 약국 현황 15051059, 강남구 경계 2km 안만),
      **대형마트는 키 없이 받을 수 있고 좌표가 든 경기·성남 파일을 찾지 못해** 서울 자료(대규모점포 인허가)만 쓴다.
      행정안전부 '생활_대규모점포 조회서비스'(data.go.kr 15154948)는 활용 신청 키가 필요하다(좌표 EPSG:5174) — 신청하면 `DATA_GO_KR_API_KEY`로 받을 수 있는지 시험한다.
      지금 세곡·율현·자곡 단지의 "가장 가까운 대형마트"는 서울 안 마트만 본 값이다. 팀 테스트는 막지 않음. — 누가: 영현님 · 대략 10분(활용 신청)
- [ ] **H-82 추정가를 판정·MCP에 쓸지.** (DS14-C 등록, D639) 최근 3개월 거래가 없는 단지·평형에 "추정 ○억대"를 보여 주지만 색·예산 묶음·n/m·정렬에 쓰지 않고 MCP에도 넣지 않는다.
      되돌려 맞추기는 [docs/pricing/BACKTEST.md](docs/pricing/BACKTEST.md)(아파트 오차율 중위값 7.0% — 오피스텔 10.3%로 꺼 둠). 판정·MCP에 쓰려면 정해 주세요 — 쓰면 MCP 묶음 버전이 바뀐다. 팀 테스트는 막지 않음. — 누가: 영현님 · 대략 10분

## 3. 선택

- [ ] **H-36 S10 기본 예금 금리.** 지금 ECOS 저축성수신(BEABAA2). `deposit.term`은 "정기예금(1~2년 미만)"(BEABAA2113)이고 그 아래 "정기예금(1년)"(BEABAA2118)이 따로 있다. 1년 만기로 바꿀지. — 영현님 · 10분
- [ ] **H-37 ECOS `loan.total` 항목명.** "대출평균 1)"(명세의 "대출 전체", 2026-08 발표치 4.40 일치). 이름 표기를 정한다. — 영현님 · 5분
- [ ] **H-38 S08 저축은행 비구입자금 상품.** "일반자금대출·종합통장대출"처럼 구입자금이 아닌 이름의 상품을 finlife가 주담대로 공시한다. 거를지. — 영현님 · 10분
- [ ] **H-39 적금 `max_limit` 표시.** 월 납입 한도로 보인다(설명 "30만원 이하"). 화면에 쓸 때 "월 납입"으로 표시할지. — 영현님 · 5분
- [ ] **H-40 신용점수 구간 묶기.** finlife 900 초과/801~900/…와 우리 900+/800-899/…의 1점 경계 차이, `<700` = 601~700점 금리. 다르게 묶을지. — 영현님 · 10분
- [ ] **H-41 좌표 누락 단지 대안(보류).** 신축 대단지 등 60개·오피스텔 50개가 GIS 파일에 없다. ① 연속지적도 필지 중심점 ② 더 최근 GIS 파일·변동분 ③ 비워 둠. — 영현님 · 20분
- [ ] **H-42 건축HUB 건축물대장 활용신청.** 오피스텔 세대수·사용승인일(지금은 실거래 build_year만). — 영현님 · 30분(신청)
- [ ] **H-43 원본 지도와 다른 점 다시 넣을지.** 기준일 타임라인·참고 WMS 3종(서버 프록시 필요)·버스 노선·반경 보기(꺼 둠)·원본 상단 바 기능. — 영현님 · 20분
- [ ] **H-44 선호 조건 항목 정의.** S01 "세대·주거 환경", "가격·권리·입주" 항목과 판정 기준, 판정 준비 중 항목(GTX·광역버스·직주근접·IC)의 출처. 정해질 때까지 config/preferences.ts에 넣지 않는다. — 영현님 · 60분
- [ ] **H-45 오피스텔 면적 구간·전세 자료.** O1~O4 분포 28.0·49.5·15.7·6.8%(바꾸지 않음). 오피스텔 전세는 243행 중 71행만 값이 있다. — 영현님 · 10분
- [ ] **H-46 `npm audit` 개발 도구 경고.** eslint 계열 minimatch moderate(런타임 번들과 무관). eslint 업데이트가 나오면 올린다. — 개발 · 10분
- [ ] **H-47 /dev/estimates 백테스트 설명 확인.** 층 효과·범위 보정·rolling/ahead 표(evals/price_backtest.md). 목표(전체 7%·A 5%)는 rolling에서 달성, ahead는 미달. — 영현님 · 20분
- [ ] **H-48 S11 화면 배치.** 목업이 없어 명세 배치로 만들었다(핵심 카드 → 월세 카드 → 연도별 흐름 → 민감도 → 과거 기록 → 반영 안 된 항목). 배치를 바꿀지. — 영현님 · 15분
- [ ] **H-49 S04 '우량주' 선택지 교체 확인.** 금지어라 '주가지수(KOSPI·S&P500)'로 바꿨다. — 영현님 · 5분
- [ ] **H-50 S01 비활성 항목 표시.** 매물 유형·관심 지역의 비활성 항목에 "준비 중" 배지, 강남구 밖 지역은 "지금은 강남구만 자료가 있어요". 목업 문구와 맞출지. — 영현님 · 10분
- [ ] **H-58 경매 정보 쓰는 방법.** (P52 등록, 계획서 v5.2 3-4절의 "H-56", 미리보기를 막지 않음·기록만) 경매 물건 목록을 가져오는 것은 원칙 5(새 데이터 수집 금지)에 걸린다.
      P55에서는 법원경매정보 링크로 보내기만 한다. 목록을 가져올지는 이용 조건·제휴 여부를 확인한 뒤 정한다. 정하지 않으면 링크만. P55 전까지. — 영현님 · 15분
      **P55(2026-11-26)**: 지금은 법원경매정보 링크만 둠. 경매 목록을 앱에 보여 주려면 이용 조건·제휴를 먼저 알아봐야 함.

---

## 부록 A. 규칙 원문 대조 표

원문을 확인한 뒤 `data-src/rules.yaml`에서 값·`source_url`·`checked_on`을 고치고 `verified: true`로 바꾼다. 값이 바뀌면 행을 고치지 말고 version을 올린 새 행을 더한다(CLAUDE.md 5장).
2026-11-16(P23 D5 뒤) 기준 규칙 44개 중 검증 0개, 미검증 44개(값 있음 18 = H-01, 값 없음 26 = H-15), 보류 표시 7개(P23 D4). 최신 목록은 /dev/status 규칙 표와 docs/DATA_ASOF.md.

### H-01 값 있음(화면 숫자에 쓰임)

| rule_key                    | 지금 값                                       | 확인할 것                                                                       | 원문                     |
| --------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------ |
| ltv.regulated.no_home       | 40%                                           | 규제지역 무주택·처분조건부 LTV                                                  | 10·15 대책 보도자료      |
| ltv.regulated.first_buyer   | 70%                                           | 규제지역 생애최초 LTV                                                           | 10·15 대책 보도자료      |
| ltv.regulated.multi_home    | 구입 목적 주담대 제한                         | 1주택 이상 유지 시 제한 범위                                                    | 10·15 대책 보도자료      |
| cap.price_band              | 15억 이하 6억 · 25억 이하 4억 · 25억 초과 2억 | 구간·한도, 경계 "이하" 포함 여부, 적용 지역                                     | 10·15 대책 보도자료      |
| credit.over_100m            | 1년간 규제지역 주택 구입 제한                 | 신용대출 1억 원 초과 기준과 기간                                                | 10·15 대책 보도자료      |
| region.regulated            | 서울(11) 전체, 경기 목록 비어 있음            | 경기 규제지역 시군구 목록과 코드(`sgg_extra`)                                   | 10·15 대책 보도자료      |
| dsr.cap.tier1               | 40%                                           | 1금융권 DSR 한도                                                                | 금융위원회 DSR 자료      |
| dsr.cap.tier2               | 50%                                           | 2금융권 DSR 한도                                                                | 금융위원회 DSR 자료      |
| dsr.stress.capital_variable | +3.0%p                                        | 수도권·규제지역 변동금리 스트레스 가산금리                                      | 금융위원회 스트레스 DSR |
| tax.interest_income.rate    | 15.4%(14% + 지방 1.4%)                        | 이자소득 원천징수세율, 개인지방소득세                                           | 소득세법 제129조·지방세법 |

### H-15 값 없음("반영 안 됨"으로 표시)

| 묶음             | rule_key                                                                                                                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 비규제·비수도권  | ltv.capital_nonregulated, ltv.non_capital, dsr.stress.non_capital                                                                               |
| 스트레스 적용 비율 | dsr.stress.factor.fixed, dsr.stress.factor.mixed, dsr.stress.factor.periodic (null이면 1.0으로 보수 계산 + 경고)                              |
| 신용대출         | credit.income_multiple                                                                                                                          |
| 오피스텔·비주택  | ltv.non_housing.regulated, ltv.non_housing.other, housing_count.officetel_residential, officetel.tax.acquisition.rate, officetel.housing_count, officetel.loan.ltv, officetel.jeonse_loan |
| 기회비용 세금·비용 | cost.sale_brokerage.rate, cost.purchase_brokerage.rate, tax.acquisition.rate, tax.capital_gains, tax.holding                                  |
| 받는 보증금      | loan.with_tenant_deposit, cost.jeonse_guarantee, tax.rental_income                                                                              |
| 주식             | tax.stock.domestic_capital_gains, tax.stock.overseas_capital_gains, tax.stock.dividend, cost.stock.trading                                     |

## 부록 B. 끝난 항목(기록)

- ECOS·finlife 키 발급과 코드 확정(P3), 카드론 제외·상품 파일 나누기(P4.1), git 기록 정리(P5.3 A-1, 백업 브랜치 삭제는 H-13),
  선택 규칙 0.2%p 유지(P8), finlife 은행권만(P8), 강남구 밖 관심 지역 비활성 유지(P13), 교육 거리 기준 칩(P17), 브이월드 배경 키 `.env.local` 확인(P14),
  학원 1순위 자료 전환(P18), 첫 화면 JS 250KB 문제 → 화면별 지연 로드(P18, 94.2KB), S11 목업 없음 → 명세 배치(P7).
