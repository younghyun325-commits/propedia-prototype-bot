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
