/**
 * A08-2 세션 구독 훅. Supabase SDK는 이 훅을 쓰는 화면이 열릴 때 받는다(동적 import — `/` 묶음 밖).
 * status: loading(확인 중) · none(서버 연결 준비 전 — 환경 변수 없음) · signed_out · signed_in
 */
import { useEffect, useState } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { getSupabase } from '../../lib/supabase/client';

export type SessionState =
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'signed_out'; client: SupabaseClient }
  | { status: 'signed_in'; client: SupabaseClient; session: Session };

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    let unsub: (() => void) | null = null;
    void getSupabase().then(async (client) => {
      if (!alive) return;
      if (!client) {
        setState({ status: 'none' });
        return;
      }
      const set = (session: Session | null) => {
        if (alive) setState(session ? { status: 'signed_in', client, session } : { status: 'signed_out', client });
      };
      const { data } = await client.auth.getSession();
      set(data.session);
      const sub = client.auth.onAuthStateChange((_e, session) => set(session));
      unsub = () => sub.data.subscription.unsubscribe();
    });
    return () => {
      alive = false;
      unsub?.();
    };
  }, []);
  return state;
}
