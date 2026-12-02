-- 0004_test_events — npm run db:migrate가 supabase/migrations/0004_test_events.sql로 만든 붙여 넣기 파일(손으로 고치지 않음).
-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run. 다시 실행해도 안전합니다.
begin;
create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);
alter table public.schema_migrations enable row level security;
revoke all on public.schema_migrations from anon, authenticated;

-- A13d-3 팀원 테스트 운영 도구. 다시 실행해도 안전하게(if not exists).
-- 원칙: 공개 키 권한 없음(정책 없음 + 권한 거둠) — 쓰기·읽기 모두 서버 함수(비밀 키)만.

-- 화면 단계 기록(테스터만, 기간 제한은 서버가 — 기본 2027-01-10). 값·금액·입력 내용은 저장하지 않는다.
create table if not exists public.test_events (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null check (session_id ~ '^[a-z0-9-]{8,64}$'),
  event text not null check (event in (
    'start_open','start_done','list_open','list_tab','complex_open','cart_add','cart_remove',
    'check_step_1','check_step_2','check_step_3','check_step_4','check_step_5','check_submit',
    'pay_open','pay_done','report_open','feedback_open','feedback_sent')),
  route text not null check (char_length(route) <= 200 and route like '/%' and position('?' in route) = 0),
  at timestamptz not null default now()
);
create index if not exists test_events_user_at on public.test_events (user_id, at desc);
create index if not exists test_events_session_at on public.test_events (session_id, at);

-- 1회용 초대 코드 — 원문은 저장하지 않고 SHA-256 해시만. 쓰면 used_by·used_at.
create table if not exists public.invites (
  code_hash text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.test_events enable row level security;
alter table public.invites enable row level security;
-- 정책 없음: 공개 키(anon·authenticated)로 읽기·쓰기 불가
revoke all on public.test_events, public.invites from anon, authenticated;
revoke all on sequence public.test_events_id_seq from anon, authenticated;

insert into public.schema_migrations (version) values ('0004_test_events') on conflict (version) do nothing;
commit;
