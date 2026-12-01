/**
 * A08-3 `npm run db:verify -- --integration`(마이그레이션 적용 뒤에만): 테스트 사용자 두 명(`test+a08…@example.invalid`, 비밀 키 admin API로 만듦)으로
 *   요청 1건(비밀 키로 직접 넣음 — is_test true) → 공개 키 + 그 사용자 토큰으로 읽힘 → 다른 사용자 토큰으로 안 읽힘 → 모두 지움.
 * 실제 사용자 자료는 쓰지 않는다. 출력은 통과/실패만.
 */
const ZERO = '0'.repeat(64);

export async function integrationCheck({ admin, url, anonKey, opts }) {
  const { createClient } = await import('@supabase/supabase-js');
  const out = [];
  const stamp = Date.now();
  const users = [];
  const pw = `A08-${stamp}-${Math.random().toString(36).slice(2)}!x`;
  try {
    for (const tag of ['a', 'b']) {
      const email = `test+a08${tag}${stamp}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: pw, email_confirm: true });
      if (c.error) throw new Error('사용자를 만들지 못함');
      users.push({ id: c.data.user.id, email });
    }
    const [ua, ub] = users;
    const consent = await admin.from('consents').insert({ user_id: ua.id, text_version: 'test', text_hash: ZERO, items: ['server_store', 'call_proxy'] }).select('id').single();
    if (consent.error) throw new Error('동의를 넣지 못함');
    const reqRow = await admin
      .from('check_requests')
      .insert({ user_id: ua.id, payload: { test: true }, payload_hash: ZERO, consent_id: consent.data.id, script_hash: ZERO, is_test: true })
      .select('id')
      .single();
    if (reqRow.error) throw new Error('요청을 넣지 못함');
    const signIn = async (email) => {
      const c = createClient(url, anonKey, opts);
      const r = await c.auth.signInWithPassword({ email, password: pw });
      if (r.error) throw new Error('테스트 사용자 로그인 실패');
      return c;
    };
    const ca = await signIn(ua.email);
    const ra = await ca.from('check_requests').select('id').eq('id', reqRow.data.id);
    out.push({ id: '6 본인은 자기 요청을 읽는다', ok: !ra.error && (ra.data ?? []).length === 1 });
    const cb = await signIn(ub.email);
    const rb = await cb.from('check_requests').select('id').eq('id', reqRow.data.id);
    out.push({ id: '6 다른 사용자는 못 읽는다', ok: !!rb.error || (rb.data ?? []).length === 0 });
  } catch (e) {
    out.push({ id: '6 통합 확인', ok: false, note: e instanceof Error ? e.message : '실패' });
  } finally {
    for (const u of users) await admin.auth.admin.deleteUser(u.id).catch(() => {});
  }
  return out;
}
