# 새 제품 관문 요약 (A08부터)

관문의 원본은 `data-src/release-gates.yaml`(사람이 바꿈, `check:release`가 읽음)이다. 이 파일은 A08 위임 처리(2026-12-01)를 한눈에 보는 요약이고, 판단 기록은 docs/review/DECISIONS.md(D342~)에 있다.
일정은 docs/pivot/SCHEDULE.md.

| 관문 | 상태(2026-12-01) | 기록 |
|---|---|---|
| H-62a 개발용 서버 | **위임 승인** | 서버 코드·Supabase를 테스트 데이터로만. `src/server/config/gates.ts` `H62B_APPROVED = false` → 쓰기 요청은 테스터 허용 목록(`testers` 표) 계정만, 그 밖 `403 BETA_ONLY`(D342) |
| H-62b 실사용 | **열림**(release-gates H-62) | 법률 자문 뒤 실제 사용자 데이터. 목표 2027-01-15. `H62B_APPROVED`를 true로 바꾸는 커밋은 영현 님 지시로만(tests/a08/gates-lock) |
| H-63 새 배포 환경 | 열림 | GitHub 새 저장소 있음(단 **공개** 저장소 — push 안 함), Vercel 새 프로젝트는 영현 님 작업. 개발은 막지 않음, `deploy:guard` 유지 |
| H-68 리스트 결과 | **위임 확인**(confirmed) | 점검표 4항목 자동 점검 통과 — docs/review/LISTUP_PRESETS_REVIEW.md(D343) |
| H-70 동의 문구 | 열림(개발용만 위임 확인) | `draft-2026-12b` 그대로 개발·테스터에게만. 실사용 문구는 H-62b와 같은 자문(D344) |
| H-71 공휴일 수동 목록 | **위임 확인**(confirmed) + 보수 규칙 | uncertain 날은 공휴일로 막음, 목록 밖의 해는 HOLIDAY_DATA_MISSING(D345) |
| H-66 오디세이 결과 저장 | 열림 | 개발을 막지 않음(통근 칸 unknown 유지) |
| H-67 공시가격 단위값 | 열림 | 개발을 막지 않음(MCP·공개 파일에 호 단위 값 없음 유지) |
| H-72 결제 가격 | **위임 확인**(프로토타입 임시값, 2026-12-02) | 확인 1건 4,900원·최대 5건 — `data-src/pricing.yaml` 한 줄로 바꿈(D363) |
| H-73 토스 결제 연동 | 열림 | 서버 어댑터·단위 시험까지, 위젯은 테스트 키를 받은 뒤. 기본 가짜 결제, `live_` 키 막힘(D363) |
| H-74 베타 전 메일 발송 | 열림(A13d) | 팀원 테스트는 카카오 로그인 기본, 외부 SMTP는 비용이라 연결 안 함 — 베타 전 다시 결정, 목표 2027-01-25(D379) |
| H-75 이용약관·개인정보처리방침 | 열림(DS3) | 실사용(H-62b) 전 관문. 팀원 테스트는 막지 않음(D404) |
| H-77 팀 테스트 기간 push 규칙 | **끝남**(DS7, 위임 결정 D430 · 시작일 DS5-0 D446) | **2027-01-10(팀 테스트 시작 전날)부터**(DS5-0에서 12/20 → 바꿈, 그 전까지는 검증 뒤 main push) 작업·push는 `dev`(Preview 배포 — 서버 기능 꺼진 채가 정상), `main`은 하루 1번 이내 fast-forward(verify + 빠른 화면 검사 + Preview `/`·`/list` 열림 확인, 커밋 맨 앞 `release:`), 긴급 수정만 바로 main(DECISIONS에 사유). `dev` 브랜치는 DS7 끝에 만들어 둠 |
| H-76 Vercel 함수 개수 | **끝남**((b) 합치기 — hf1 커밋 e65ffcf9 api/gateway, 19 → 8개, check:deploy 통과 15개) | `api/` 함수 19개 > 무료(Hobby) 한도 12개 — 새 배포가 실패하고 옛 빌드(9dbb875, 함수 7개)가 남은 원인 후보. (a) Pro 요금제 (b) 서버 함수를 라우터 하나로 합치기(코드 변경) 중 결정 |
| H-78 평수·집 종류를 두 곳에서 읽음 | **끝남**(DS5-0, 안 (a) 적용 — D447: 새 흐름은 `regions.bands`만 읽고 `/pro` 평형대 칩 `regions.band`는 읽지 않음, `/pro`는 그대로. 아래는 DS7 조사 기록) | 새 화면(`/profile`·`/list`·`/check/new`·찜)은 새 조건 칸(store `profile`)과 옛 `/pro` 조건 칸(`listing.assetTypes`·`regions.bands`, 없으면 `regions.band`)을 합쳐 읽는다(`mergeIntakeView` — 더 새 값이 이김). 옛 `/pro` 표의 평형대 칩만 눌러도 새 흐름 평수가 바뀔 수 있음. 고치는 안 (a) 새 흐름은 `regions.band`(표 기준 칸) 대신 `regions.bands`만 읽기 (b) `/pro` 제거(DS8) 때 합치기 코드를 지우고 새 칸만 읽기 — 지금은 바꾸지 않음(D440) |
| 통신판매업 신고 | 열림(관문 번호 없음) | 실결제 전 영현 님 |
| H-69 팀원 사용 테스트 | 열림 | **2027-01-11~01-20**(DS5-0에서 12/22~12/31 → 미룸, D446 — `/pro` 기능을 새 디자인으로 옮기는 DS5·DS8 뒤) |
