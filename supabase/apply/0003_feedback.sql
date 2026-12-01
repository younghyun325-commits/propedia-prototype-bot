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
