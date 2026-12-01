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
| 통신판매업 신고 | 열림(관문 번호 없음) | 실결제 전 영현 님 |
| H-69 팀원 사용 테스트 | 열림 | 2026-12-22~12-31(Vercel 프로젝트가 생기면) |
