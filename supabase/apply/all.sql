-- all — npm run db:bundle이 supabase/migrations/*.sql을 순서대로 이어 붙인 붙여 넣기 파일(손으로 고치지 않음).
-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run. 마이그레이션마다 한 트랜잭션이고 다시 실행해도 안전합니다.
-- 포함: 0001_core, 0002_orders, 0003_feedback, 0004_test_events, 0005_service_role_grants
-- 0001_core — npm run db:migrate가 supabase/migrations/0001_core.sql로 만든 붙여 넣기 파일(손으로 고치지 않음).
-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run. 다시 실행해도 안전합니다.
begin;
create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);
alter table public.schema_migrations enable row level security;
revoke all on public.schema_migrations from anon, authenticated;

-- A08-1 핵심 표·권한(RLS). 다시 실행해도 안전하게(if not exists · drop policy if exists · create or replace).
-- 원칙: 브라우저(공개 키)는 자기 행 읽기만. 쓰기는 전부 서버 함수(비밀 키). 대표자명 열 없음(D7). 예산 원값 없음(구간만 — payload 안).
-- H-62b(실사용) 전: 모든 확인 요청은 is_test = true. 실제 사용자 개인정보를 받지 않는다.

-- 운영자·테스터
create table if not exists public.operators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('operator','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.testers (
  id bigserial primary key,
  email text unique,               -- 이메일 로그인 테스터
  kakao_sub text unique,           -- 카카오 로그인 테스터(provider id)
  note text,
  created_at timestamptz not null default now(),
  check (email is not null or kakao_sub is not null)
);

-- 동의
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text_version text not null,      -- 예: draft-2026-12b
  text_hash text not null,         -- 동의 문구 SHA-256
  items jsonb not null,            -- 동의한 항목 키 목록
  agreed_at timestamptz not null default now()
);

-- 확인 요청 / 항목
create table if not exists public.check_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'submitted'
    check (status in ('submitted','paid','in_progress','done','refunded','cancelled')),
  payload jsonb not null,          -- payloadSchema(strict allowlist) 통과한 값만
  payload_hash text not null,
  consent_id uuid not null references public.consents(id),
  script_hash text not null,
  is_test boolean not null default true,   -- H-62b 전에는 항상 true
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists check_requests_user_created on public.check_requests (user_id, created_at desc);
create table if not exists public.check_items (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.check_requests(id) on delete cascade,
  complex_id text not null,        -- complex-master id (kapt:/aptseq:/OF-)
  area_band text,
  status text not null default 'queued'
    check (status in ('queued','calling','done','unreachable','skipped')),
  level text check (level in ('L0','L1','L2','L3')),
  result jsonb,                    -- verifyItem 결과(사용자 공개용 필드만)
  updated_at timestamptz not null default now()
);
create index if not exists check_items_request on public.check_items (request_id);

-- 운영 전용
create table if not exists public.brokers (
  id uuid primary key default gen_random_uuid(),
  office_name text not null,       -- 사무소 상호만. 대표자명 열 없음(D7)
  phone text not null,
  opted_out boolean not null default false,
  is_test boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.call_logs (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.check_items(id) on delete cascade,
  broker_id uuid not null references public.brokers(id),
  operator_id uuid not null references auth.users(id),
  placed_at timestamptz not null default now(),
  outcome text not null,           -- resultSchema의 outcome 값
  result jsonb not null,           -- resultSchema 통과 값
  script_hash text not null
);
create index if not exists call_logs_item on public.call_logs (item_id);
create index if not exists call_logs_broker_placed on public.call_logs (broker_id, placed_at);
create table if not exists public.audit_events (
  id bigserial primary key,
  actor uuid,
  action text not null,
  target text,
  at timestamptz not null default now()
  -- 금액·연락처 등 값은 넣지 않는다(이름·id만)
);

-- RLS: 모든 표 켬
alter table public.operators enable row level security;
alter table public.testers enable row level security;
alter table public.consents enable row level security;
alter table public.check_requests enable row level security;
alter table public.check_items enable row level security;
alter table public.brokers enable row level security;
alter table public.call_logs enable row level security;
alter table public.audit_events enable row level security;

-- 운영자 판정(정책 안에서 operators를 읽어야 해서 security definer)
create or replace function public.is_operator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.operators o where o.user_id = auth.uid());
$$;
revoke all on function public.is_operator() from public, anon;
grant execute on function public.is_operator() to authenticated;

-- 정책(이 외에는 만들지 않음)
drop policy if exists consents_own_select on public.consents;
create policy consents_own_select on public.consents
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists check_requests_own_select on public.check_requests;
create policy check_requests_own_select on public.check_requests
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists check_requests_operator_select on public.check_requests;
create policy check_requests_operator_select on public.check_requests
  for select to authenticated using ((select public.is_operator()));

drop policy if exists check_items_own_select on public.check_items;
create policy check_items_own_select on public.check_items
  for select to authenticated using (
    exists (select 1 from public.check_requests r where r.id = request_id and r.user_id = (select auth.uid()))
  );
drop policy if exists check_items_operator_select on public.check_items;
create policy check_items_operator_select on public.check_items
  for select to authenticated using ((select public.is_operator()));

-- brokers, call_logs, audit_events, testers, operators: 정책 없음(공개 키로 접근 불가, 서버 함수만)

-- 권한: Supabase 기본 권한(anon·authenticated에 모든 표 권한)을 거두고 읽기 3개만 준다
revoke all on public.operators, public.testers, public.consents, public.check_requests, public.check_items,
  public.brokers, public.call_logs, public.audit_events from anon, authenticated;
revoke all on sequence public.testers_id_seq, public.audit_events_id_seq from anon, authenticated;
grant select on public.consents, public.check_requests, public.check_items to authenticated;

-- updated_at 자동 갱신
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function public.set_updated_at() from public, anon, authenticated;
drop trigger if exists check_requests_updated_at on public.check_requests;
create trigger check_requests_updated_at before update on public.check_requests
  for each row execute function public.set_updated_at();
drop trigger if exists check_items_updated_at on public.check_items;
create trigger check_items_updated_at before update on public.check_items
  for each row execute function public.set_updated_at();

insert into public.schema_migrations (version) values ('0001_core') on conflict (version) do nothing;
commit;

-- 0002_orders — npm run db:migrate가 supabase/migrations/0002_orders.sql로 만든 붙여 넣기 파일(손으로 고치지 않음).
-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run. 다시 실행해도 안전합니다.
begin;
create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);
alter table public.schema_migrations enable row level security;
revoke all on public.schema_migrations from anon, authenticated;

-- A10-1 결제 주문·환불 표(테스트 모드). 다시 실행해도 안전하게(if not exists · drop policy if exists).
-- 원칙: 금액은 서버가 정한다. 결제 키(provider_payment_key)는 공개 키로 읽을 수 없게 열 단위 권한에서 뺀다. 쓰기는 서버 함수만.

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.check_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_order_id text not null unique,   -- 결제사에 보내는 주문번호(pb_ + 32자)
  amount_krw integer not null check (amount_krw > 0),
  status text not null default 'created'
    check (status in ('created','paid','failed','cancelled','partial_refund','refunded')),
  provider text not null,                   -- 'fake' | 'toss'
  provider_payment_key text,                -- 공개 키로 읽기 금지(열 단위 권한)
  is_test boolean not null default true,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- 한 요청에 활성 주문은 하나만
create unique index if not exists orders_one_active_per_request
  on public.orders(request_id) where status in ('created','paid','partial_refund');
create index if not exists orders_user_created on public.orders (user_id, created_at desc);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_id uuid references public.check_items(id),
  amount_krw integer not null check (amount_krw > 0),
  reason text not null,
  operator_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
-- 항목당 환불은 한 번
create unique index if not exists refunds_one_per_item on public.refunds (item_id) where item_id is not null;

alter table public.orders enable row level security;
alter table public.refunds enable row level security;

-- 로그인 사용자는 자기 주문의 일부 열만 읽는다(결제 키 열 제외)
drop policy if exists orders_select_own on public.orders;
create policy orders_select_own on public.orders for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.orders from anon, authenticated;
grant select (id, request_id, amount_krw, status, provider, is_test, paid_at, created_at) on public.orders to authenticated;
revoke all on public.refunds from anon, authenticated;   -- 정책 없음: 서버 함수만

-- updated_at 트리거는 0001의 함수를 재사용
drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

insert into public.schema_migrations (version) values ('0002_orders') on conflict (version) do nothing;
commit;

-- 0003_feedback — npm run db:migrate가 supabase/migrations/0003_feedback.sql로 만든 붙여 넣기 파일(손으로 고치지 않음).
-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run. 다시 실행해도 안전합니다.
begin;
create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);
alter table public.schema_migrations enable row level security;
revoke all on public.schema_migrations from anon, authenticated;

-- A13-2a 테스터 의견(팀원 사용 테스트 H-69). 다시 실행해도 안전하게(if not exists · drop policy if exists).
-- 원칙: 공개 키 권한 없음(정책 없음 + 권한 거둠) — 쓰기·읽기 모두 서버 함수(비밀 키)만. 본문의 전화번호·이메일 모양은 서버가 [가림]으로 바꿔 저장한다.
-- 화면 경로는 쿼리 문자열을 뺀 경로만. 개인 금액·연락처는 받지 않는다(화면 안내 + 서버 가림).

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  route text not null check (char_length(route) <= 200),
  kind text not null check (kind in ('confusing','wrong_info','error','liked','other')),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists feedback_created on public.feedback (created_at desc);
create index if not exists feedback_user_created on public.feedback (user_id, created_at desc);

alter table public.feedback enable row level security;
-- 정책 없음: 공개 키(anon·authenticated)로 읽기·쓰기 불가
revoke all on public.feedback from anon, authenticated;

insert into public.schema_migrations (version) values ('0003_feedback') on conflict (version) do nothing;
commit;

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

-- 0005_service_role_grants — npm run db:migrate가 supabase/migrations/0005_service_role_grants.sql로 만든 붙여 넣기 파일(손으로 고치지 않음).
-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run. 다시 실행해도 안전합니다.
begin;
create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);
alter table public.schema_migrations enable row level security;
revoke all on public.schema_migrations from anon, authenticated;

-- DS4 P0(D414) 서버 키(service_role) 권한을 명시한다. 다시 실행해도 안전하게.
-- 0003·0004 표는 실제 DB에 만들어졌지만 service_role 권한이 없어(42501 permission denied) 서버 함수·db:verify가 쓰지 못했다.
-- 0001·0002 표는 Supabase 기본 권한으로 이미 열려 있지만, 같은 일이 생기지 않게 모든 앱 표를 한 번에 적는다.
-- 공개 키(anon·authenticated) 권한은 바꾸지 않는다(정책·revoke 그대로). service_role 역할이 없는 곳(로컬 시험 DB)에서는 건너뛴다.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant all on table
      public.operators, public.testers, public.consents, public.check_requests, public.check_items,
      public.brokers, public.call_logs, public.audit_events, public.orders, public.refunds,
      public.feedback, public.test_events, public.invites
      to service_role;
    grant usage, select on all sequences in schema public to service_role;
  end if;
end
$$;

insert into public.schema_migrations (version) values ('0005_service_role_grants') on conflict (version) do nothing;
commit;
