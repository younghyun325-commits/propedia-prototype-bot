# 영현 님이 직접 할 일 (A10부터)

Claude Code가 대신할 수 없는 일만 적는다. 항목마다 **무엇 · 왜 · 방법 · 끝난 것 확인**.
지금 막혀 있는 것: **2번(표 만들기)** — 결제·운영 흐름을 실제 DB로 시험하려면 먼저 필요하다. (1번 비공개 전환은 2026-12-02에 비공개로 확인됨.)

## 1. 저장소 비공개 유지 — 확인됨(2026-12-02)

- 무엇: GitHub `propedia-prototype-bot` 저장소가 비공개(Private)인지.
- 왜: 공개 상태에서는 push하지 않는다(대본·동의 초안·자료 파일).
- 방법: GitHub → 저장소 Settings → General 맨 아래 Danger Zone → Change visibility → Make private.
- 확인: `gh repo view --json visibility` → `PRIVATE`.

## 2. Supabase 표 만들기

- 무엇: 표 전체(0001 기본 + 0002 결제)를 한 번에 만든다.
- 왜: 서버 기능(확인 요청·결제·운영 기록)이 표 없이는 동작하지 않는다.
- 방법: Supabase → SQL Editor → `supabase/apply/all.sql` 내용 전체 붙여 넣기 → Run. (이미 0001을 Run했어도 다시 실행해도 안전.)
- 확인: `npm run db:verify` → 통과.

## 3. 테스터·운영자 등록

- 방법: `npm run tester:add -- --email <본인 이메일>` → `npm run operator:add -- --email <같은 이메일>`
- 확인: 로그인 뒤 `/me`에 테스터 표시, `/ops`가 열림.

## 4. Supabase 주소 정리

- 무엇: `.env.local`의 `VITE_SUPABASE_URL`·`SUPABASE_URL`을 `https://<프로젝트>.supabase.co`까지만 남기기(뒤의 `/rest/v1/` 삭제).
- 왜: 코드는 앞부분만 쓰지만 형식 검사가 실패로 남는다.
- 확인: `npm run env:check` → 통과.

## 5. (선택) DB 접속 주소 다시 만들기

- 왜: `SUPABASE_DB_URL`은 모양(풀러 주소·`postgres.<프로젝트>` 사용자·같은 프로젝트·인코딩)이 모두 맞는데 비밀번호 인증이 실패한다 → 비밀번호가 틀렸을 가능성이 크다. 이 주소는 `npm run db:migrate`(붙여 넣기 대신 명령으로 표 만들기)에만 쓴다.
- 방법: Supabase → Project Settings → Database → 비밀번호를 영문·숫자 20자 이상으로 재설정 → Connect → Session pooler URI 복사 → `.env.local`의 `SUPABASE_DB_URL` 교체.
- 확인: `npm run env:check -- --db`(값 없이 참·거짓) → `npm run db:migrate`.

## 6. 첫 로그인 시험

- 방법: `npm run dev` → `http://localhost:5183/login` → 카카오·이메일 각각.
- 오류가 나면: `docs/pivot/FIRST_LOGIN_CHECKLIST.md`.

## 7. Vercel 새 프로젝트

- 방법: `docs/pivot/VERCEL_SETUP.md` 순서대로(가져오기 → 환경 변수 → 배포는 영현 님이 Vercel 화면에서).
- 확인: `https://<주소>/api/health` → `{ "ok": true, "serverEnabled": true, "provider": "fake", … }`.

## 8. 공공데이터포털 활용신청 현황 확인

- 왜: 관리비 공용·개별, 특일 정보가 2026-12-02에도 코드 30(등록되지 않은 서비스 키). 키 두 형태를 모두 시험했고 같은 키로 K-apt 상세는 정상 → 키 형식이 아니라 승인 반영 문제.
- 방법: 공공데이터포털 → 마이페이지 → 활용신청 현황에서 공동주택관리비(공용관리비·개별사용료·장기수선충당금)·특일 정보의 상태가 "승인"인지.
- 장기수선충당금: 활용신청 현황 화면에서 '장기수선충당금' 서비스의 상세 → 오퍼레이션(요청주소) 목록을 캡처하거나 이름만 적어 주세요(지금 경로를 몰라 부를 수 없음 — 다시 찾지 않음, 화면은 '자료 준비 중' 그대로).
- 확인: `npm run check:datagokr` → 코드 00.

## 10. 이메일 로그인 메일 한도(팀원 테스트 전, S4 — 비용 결정)

- 왜: 팀원 테스트(H-69) 전 이메일 로그인 사용자가 여러 명이면 Supabase 기본 메일 발송 한도에 걸린다(2026-12-02 같은 이메일로 다시 요청하자 실패 — 화면은 이제 `RATE_LIMIT`으로 구분해 보임).
- 방법: 카카오 로그인을 기본으로 안내한다(`docs/pivot/TEAM_TEST_GUIDE.md`). 이메일이 꼭 필요하면 Supabase → Authentication → SMTP Settings에 외부 메일 발송(SMTP) 연결이 필요하다 — 비용이 생길 수 있어 영현 님 결정.
- 확인: 결정만 기록(연결하면 같은 이메일로 두 번 요청해도 `RATE_LIMIT`이 나오지 않음).

## 9. 토스페이먼츠 테스트 키(H-73, 급하지 않음)

- 방법: 토스페이먼츠 개발자센터 → 테스트 키(클라이언트 `test_ck_…`·시크릿 `test_sk_…`) → `.env.local`에 `TOSS_CLIENT_KEY`·`TOSS_SECRET_KEY`. `live_` 키는 넣지 않는다(코드가 막음).
