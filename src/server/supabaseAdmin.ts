/**
 * A08-2 서버 함수 전용 Supabase 클라이언트(비밀 키 SUPABASE_SERVICE_ROLE_KEY). 화면 코드(src/ 나머지)는 이 파일을 가져올 수 없다(eslint no-restricted-imports).
 * 주소는 origin만 쓴다(D347). 키가 없으면 null — 처리 함수는 503 SERVER_DISABLED.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type ServerEnv = Record<string, string | undefined>;

export function supabaseAdminFrom(env: ServerEnv): SupabaseClient | null {
  const raw = env.SUPABASE_URL ?? '';
  const key = env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  if (!raw || !key) return null;
  let origin: string;
  try {
    origin = new URL(raw).origin;
  } catch {
    return null;
  }
  return createClient(origin, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

/** SERVER_ENABLED='true'일 때만 서버 쓰기·읽기 API가 동작한다(기본 꺼짐) */
export const serverEnabled = (env: ServerEnv): boolean => env.SERVER_ENABLED === 'true';
