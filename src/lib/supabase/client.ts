/**
 * A08-2 브라우저 Supabase 클라이언트. **동적 import로만** 받는다(`/` 첫 화면 묶음에 @supabase가 들어가지 않게 — check:dist가 검사).
 * 공개 키(VITE_SUPABASE_ANON_KEY)만 쓴다 — 쓰기는 모두 서버 함수(비밀 키)를 거치고, 브라우저는 RLS로 자기 행만 읽는다.
 * 주소는 origin만 쓴다(D347 — .env.local 값 뒤에 /rest/v1 등이 붙어 있어도). 환경 변수가 없으면 null(화면은 "서버 연결 준비 중").
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { reviewRole } from '../reviewSession';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/** 순수: 환경 변수 → 설정(없거나 모양이 틀리면 null) */
export function supabaseConfigFrom(env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string }): SupabaseConfig | null {
  const raw = env.VITE_SUPABASE_URL ?? '';
  const anonKey = env.VITE_SUPABASE_ANON_KEY ?? '';
  if (!raw || !anonKey) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') return null;
    return { url: u.origin, anonKey };
  } catch {
    return null;
  }
}

export const supabaseConfig = (): SupabaseConfig | null => supabaseConfigFrom(import.meta.env);

let pending: Promise<SupabaseClient | null> | null = null;

/** 세션당 클라이언트 하나(처음 부를 때 SDK를 받음) */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (pending) return pending;
  // A13-1 검사 전용 가짜 세션(개발·화면 검사 빌드만 — 운영 빌드는 이 갈래가 통째로 빠짐)
  if (import.meta.env.DEV || import.meta.env.MODE === 'review') {
    const role = reviewRole();
    if (role) return (pending = import('../../features/auth/devSession').then((m) => m.startDevSession(role)));
  }
  const cfg = supabaseConfig();
  if (!cfg) return (pending = Promise.resolve(null));
  pending = import('@supabase/supabase-js')
    .then(({ createClient }) => createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } }))
    .catch(() => null);
  return pending;
}

/** 시험용: 클라이언트를 바꿔 끼움(null이면 처음 상태로) */
export function __setSupabaseForTest(client: SupabaseClient | null | undefined): void {
  pending = client === undefined ? null : Promise.resolve(client);
}
