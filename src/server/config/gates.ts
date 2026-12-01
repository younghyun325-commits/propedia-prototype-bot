/**
 * A08(D342) H-62 분리. H-62a(개발용 — 테스트 데이터만)는 위임 승인, **H-62b(실사용 — 실제 사용자 데이터)는 열림**.
 * 이 값이 false인 동안 서버 함수는 테스터 허용 목록(`testers` 표)에 있는 계정의 쓰기 요청만 받는다(그 밖 403 BETA_ONLY).
 * 환경 변수로 풀리지 않게 코드 상수로 둔다. **true로 바꾸는 커밋은 영현 님 지시로만** — tests/a08/gates-lock.test.ts가 false가 아니면 실패한다.
 */
export const H62B_APPROVED = false as const;
