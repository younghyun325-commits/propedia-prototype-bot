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
