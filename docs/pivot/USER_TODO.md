# 영현 님이 직접 할 일 (A10부터)

Claude Code가 대신할 수 없는 일만 적는다. 항목마다 **무엇 · 왜 · 방법 · 끝난 것 확인**.
지금 막혀 있는 것(DS6 시작, 2026-12-03 다시 확인):
1. ~~7번 Vercel — 최신 `main`으로 다시 배포~~ — **끝남**: DS6 시작 때 `/api/health` 200 · `serverEnabled` 참 · 서버 묶음 값이 저장소와 같음, `npm run check:deploy` 15개 통과.
2. ~~2번 다시 Run~~ — **끝남**: 영현 님이 `0005`(service_role 권한)까지 Run했고 `npm run db:verify` 모두 통과. 테스터 초대 코드 5개 발급 끝남(코드 값은 어디에도 적지 않음).
3. **5초 테스트**(DS3): `docs/design/FIVE_SECOND_TEST.md`의 세 장면을 팀원 3명에게 5초씩 보여 주고 답을 적어 주세요(약 15분).
4. ~~10번 메일 한도 결정~~ — **결정됨(D379): 카카오 기본.** 베타(30~60명) 전에 외부 메일 발송 연결 필요 — 그때 다시 결정(H-74, 2027-01-25). · **9번 토스 테스트 키**(급하지 않음, 순서는 `docs/pivot/TOSS_NOTES.md` 2절).

5. **팀 테스트 기간 push 규칙(H-77, 결정됨 D430 · 시작일 D446)** — **2027-01-10(팀 테스트 시작 전날)부터**(12/20 → 바꿈, 그 전까지는 지금처럼 검증 뒤 main push) Claude Code는 `dev` 브랜치에 push하고, `main`(= 팀원이 쓰는 운영 화면)은 하루 1번 이내만 앞으로 옮긴다(`release:` 커밋).
   영현 님 할 일: Vercel → Settings → **Git**에서 Production Branch가 `main`인지 한 번 확인. `dev`의 Preview 주소(Vercel → Deployments → `dev` 줄)는 서버 기능이 꺼진 채로 보이는 것이 정상이에요(Preview에 운영 키를 넣지 않음).
   Preview 주소가 Vercel 로그인을 요구하면(Deployment Protection) 영현 님 브라우저에서만 열려요 — 그대로 두세요.

6. **DS8 뒤 알아 둘 것(2026-12-03)** — 옛 지도 화면(`/pro`)과 옛 화면이 없어졌어요. 옛 주소·옛 즐겨찾기 링크는 새 화면으로 넘어가요(`/pro` → `/list`). 따로 할 일은 없어요.
   팀 테스트 기록(`npm run test:report`)에 남는 화면 단계는 지금 6가지(요청 보내기·의견 열기·의견 보내기·결제 열기·결제 끝·보고서 열기)뿐이에요 — 시작·목록·상세·담기 단계는 아직 기록하지 않아요(D519). 더 보고 싶으면 다음 지시에서 말해 주세요.
   되돌림 태그 `pre-ds8-pro-removal`이 원격에 있어요(옛 화면이 필요하면 그 태그에서 볼 수 있음).

끝난 것: 1번(비공개 확인) · 2번 첫 Run(0001+0002, RLS 11/11 SQL 확인) · 3번(테스터 2·운영자 2) · 6번(카카오·이메일 첫 로그인) — 아래 각 절에 "끝남".

## 1. 저장소 비공개 유지 — 확인됨(2026-12-02)

- 무엇: GitHub `propedia-prototype-bot` 저장소가 비공개(Private)인지.
- 왜: 공개 상태에서는 push하지 않는다(대본·동의 초안·자료 파일).
- 방법: GitHub → 저장소 Settings → General 맨 아래 Danger Zone → Change visibility → Make private.
- 확인: `gh repo view --json visibility` → `PRIVATE`.

## 2. Supabase 표 만들기 — 끝남(0001~0005, `db:verify` 통과 — 2026-12-03 확인)

- 무엇: 표 전체(0001 기본 + 0002 결제 + 0003 의견)를 한 번에 만든다.
- `db:verify` 5번(RLS)이 "수동 확인 필요"로 나오면(DB 직접 접속 비밀번호 문제 — 5번) 출력에 적힌 확인 쿼리를 SQL Editor에서 돌려 모든 표가 `true`인지 본다.
- 왜: 서버 기능(확인 요청·결제·운영 기록)이 표 없이는 동작하지 않는다.
- 방법: Supabase → SQL Editor → `supabase/apply/all.sql` 내용 전체 붙여 넣기 → Run. (이미 0001을 Run했어도 다시 실행해도 안전.)
- 확인: `npm run db:verify` → 통과.

## 3. 테스터·운영자 등록 — 끝남(테스터 2·운영자 2)

- 팀원 추가: 카카오는 팀원이 한 번 로그인 → `/me`의 테스터 등록용 코드 → `npm run tester:add -- --user <코드>`(docs/pivot/TEAM_TEST_GUIDE.md).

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

## 6. 첫 로그인 시험 — 끝남(2026-12-02, 카카오 KOE205는 동의항목 설정으로 해결)

- 방법: `npm run dev` → `http://localhost:5183/login` → 카카오·이메일 각각.
- 오류가 나면: `docs/pivot/FIRST_LOGIN_CHECKLIST.md`.

## 7. Vercel 새 프로젝트(팀원 테스트 전 필요)

- 끝나면: 배포 주소 한 줄을 `docs/pivot/DEPLOY_URL.txt`에(예 `https://….vercel.app`) → `npm run report:gate-p0` 12번이 `/api/health`를 한 번 확인.
- **2026-12-02 점검(DS0~DS2 P1)**: `DEPLOY_URL.txt` 확인됨. `check:deploy` 실패 1(나머지 14 통과) — `/api/health`·`/api/me`가 404. 배포된 빌드가 **`9dbb875`(옛 커밋, A03 무렵)**라 그 뒤 만든 서버 함수가 없다(`x-propedia-build` 헤더로 확인).
  → Vercel → Deployments에서 **최신 `main` 커밋으로 Redeploy**(또는 Settings → Git의 Production Branch가 `main`인지) → `npm run check:deploy`. 막혀야 할 파일 4개는 이제 404 규칙(D392)이 들어가 다시 배포 뒤 '주의'가 아니라 '통과(404)'로 나와야 한다.

- 방법: `docs/pivot/VERCEL_SETUP.md` 순서대로(가져오기 → 환경 변수 → 배포는 영현 님이 Vercel 화면에서).
- 확인: `https://<주소>/api/health` → `{ "ok": true, "serverEnabled": true, "provider": "fake", … }`.

## 8. 공공데이터포털 활용신청 현황 확인

- 왜: 관리비 공용·개별, 특일 정보가 2026-12-02에도 코드 30(등록되지 않은 서비스 키). 키 두 형태를 모두 시험했고 같은 키로 K-apt 상세는 정상 → 키 형식이 아니라 승인 반영 문제.
- 방법: 공공데이터포털 → 마이페이지 → 활용신청 현황에서 공동주택관리비(공용관리비·개별사용료·장기수선충당금)·특일 정보의 상태가 "승인"인지.
- 장기수선충당금: 활용신청 현황 화면에서 '장기수선충당금' 서비스의 상세 → 오퍼레이션(요청주소) 목록을 캡처하거나 이름만 적어 주세요(지금 경로를 몰라 부를 수 없음 — 다시 찾지 않음, 화면은 '자료 준비 중' 그대로).
- 확인: `npm run check:datagokr` → 코드 00.

## 10. 이메일 로그인 메일 한도 — 결정됨(D379, 2026-12-02): 카카오 기본, 외부 메일 발송은 베타 전 다시(H-74)

- `/login`은 카카오 버튼이 위, 이메일은 접힌 "카카오 계정이 없으면" 안. 팀원 테스트에서 이메일은 영현 님과 카카오가 없는 테스터만.


- 왜: 팀원 테스트(H-69) 전 이메일 로그인 사용자가 여러 명이면 Supabase 기본 메일 발송 한도에 걸린다(2026-12-02 같은 이메일로 다시 요청하자 실패 — 화면은 이제 `RATE_LIMIT`으로 구분해 보임).
- 방법: 카카오 로그인을 기본으로 안내한다(`docs/pivot/TEAM_TEST_GUIDE.md`). 이메일이 꼭 필요하면 Supabase → Authentication → SMTP Settings에 외부 메일 발송(SMTP) 연결이 필요하다 — 비용이 생길 수 있어 영현 님 결정.
- 확인: 결정만 기록(연결하면 같은 이메일로 두 번 요청해도 `RATE_LIMIT`이 나오지 않음).

## 11. (선택, 급하지 않음) Upstash 무료 Redis

- 왜: 속도 제한(확인 요청·주문·의견)을 DB 행 수 대신 Upstash로 세면 서버가 가벼워진다(A13d-2). 없어도 지금처럼 DB로 동작한다 — 팀원 테스트에는 필요 없음.
- 방법: upstash.com → 무료(Free) 플랜으로 Redis 데이터베이스 하나(지역 서울 또는 도쿄) → REST API의 URL·Token → Vercel 환경 변수 `UPSTASH_REDIS_REST_URL`·`UPSTASH_REDIS_REST_TOKEN`(Sensitive). 유료 플랜은 고르지 않는다(S4).
- 확인: 다시 배포 → `npm run check:deploy`(변화 없음이 정상). Upstash가 실패하면 audit_events에 `ratelimit.fallback`이 남고 요청은 막히지 않는다.

## 12. (선택) 가격 자료 빈칸 — 결정 두 가지(A17a, `docs/review/DATA_COVERAGE.md`)

- 지금: 단지 931곳 중 가격 확인 불가 484곳(아파트 410 · 오피스텔 74). 이미 가진 자료로 확실하게 연결할 수 있는 것은 0곳이라 바꾸지 않았다(추정해서 채우지 않음).
- (가) K-apt 분류 '기타'(도시형 생활주택·분류 빈 값) 4곳(청담신원아침도시마인 · 현대썬앤빌테헤란 · 우민 · 논현파라곤, 매매 30건)은 P5.2부터 단지 범위 밖이다. 넣을지 정하면 Claude가 넣는다(단지 수·기준값이 바뀜).
- (나) 국토교통부 아파트 매매 실거래 **같은 API 기간 늘리기**(36 → 60개월, 1년치 약 12~36번 호출): 매매 0건 단지 261곳 중 일부에 오래된 매매가 있을 수 있다. 다만 리스트 가격은 최근 24개월만 쓰므로 추정 규칙을 바꾸는 결정이 함께 필요하다. 새 API 신청은 필요 없음.
- **A17b 후보(2026-12-02 기록만)**: "매매 기간 늘리기(나) + 추정 규칙 변경"은 다음 자료 단계 A17b 후보. A17a 결과(484곳, 확실한 연결 0곳)는 받아들였고 이번에는 자료·코드를 바꾸지 않았다.

## 9. 토스페이먼츠 테스트 키(H-73, 급하지 않음)

- 방법: 토스페이먼츠 개발자센터 → 테스트 키(클라이언트 `test_ck_…`·시크릿 `test_sk_…`) → `.env.local`에 `TOSS_CLIENT_KEY`·`TOSS_SECRET_KEY`. `live_` 키는 넣지 않는다(코드가 막음).
