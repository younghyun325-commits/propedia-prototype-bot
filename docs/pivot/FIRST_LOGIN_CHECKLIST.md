# 첫 로그인 시험 순서 (로컬)

개발 서버 포트는 **5183**이다(D270 — 원본 기록의 5173이 아님).

## 시작 전

1. `.env.local`에 `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY`·`SUPABASE_URL`·`SUPABASE_SERVICE_ROLE_KEY` → `npm run env:check`.
2. 표가 있어야 한다 → `npm run db:verify` 통과(없으면 USER_TODO 2번).
3. 이메일 로그인을 쓸 계정을 먼저 테스터로 → `npm run tester:add -- --email <이메일>`(이메일 링크는 등록된 계정만 받는다 — `shouldCreateUser: false`).
4. Supabase → Authentication → URL Configuration → Redirect URLs에 `http://localhost:5183/**`.

## 순서

1. `npm run dev` → `http://localhost:5183/login`.
2. **카카오**: 버튼 → 카카오 동의 화면(닉네임만) → `/auth/callback` → `/me`.
3. **이메일**: 주소 입력 → 메일의 링크 → `/auth/callback` → `/me`.
4. `/me`에서 "테스터" 표시를 확인. 운영자로 등록했다면 `/ops`가 열린다.

## 오류가 나면

| 보이는 것 | 원인 | 해결 |
|---|---|---|
| 카카오 **KOE205**(설정하지 않은 동의 항목: account_email) | 요청에 이메일 동의 항목이 들어갔는데 카카오 앱에 그 항목이 없음 | ① Supabase → Authentication → Providers → Kakao → **"Allow users without an email"** 켜기 ② 그래도 나면 카카오 앱을 비즈 앱으로 전환한 뒤 동의 항목에서 이메일을 **'선택 동의'**로 |
| 카카오 **KOE006**(redirect URI 불일치) | 카카오 앱 Redirect URI에 Supabase 콜백 주소가 없음 | 카카오 개발자 → 카카오 로그인 → Redirect URI에 `https://<프로젝트>.supabase.co/auth/v1/callback` |
| 이메일 "계정이 없어요"·메일이 오지 않음 | 테스터로 등록하지 않은 이메일 | `npm run tester:add -- --email <이메일>` 뒤 다시 |
| 로그인 뒤 `localhost`가 아닌 곳으로 감·"redirect not allowed" | Supabase Redirect URLs에 로컬 주소가 없음 | URL Configuration에 `http://localhost:5183/**` |
| `/me`에 "서버 연결 준비 중" | `VITE_SUPABASE_*`가 비었거나 dev 서버를 그 전에 켬 | `.env.local` 확인 → dev 서버 다시 켜기 |
| `/me`에 테스터 아님 | testers 표에 없음 | `npm run tester:add -- --email <이메일>` |

카카오 로그인 요청은 `scopes: 'profile_nickname'`(닉네임만)을 보낸다(D359, tests/a08/login-page).
