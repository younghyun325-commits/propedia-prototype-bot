/**
 * A08-3 확인 요청 서버 보내기(VITE_SERVER_ENABLED='true'일 때만 화면이 부름). 보낼 값은 buildPayload(허용 목록) + 지금 동의 문구 버전·해시 + 동의한 항목 id.
 * 로그인이 안 돼 있으면 보내지 않고 `/login?next=/check/new`. 응답 오류 코드는 사람이 읽는 문장으로(값을 보이지 않음).
 */
import type { CheckPayload } from '../../engine/check/payloadSchema';
import { CONSENT_TEXTS, consentTextHash } from '../../engine/check/consentHash';
import { getSupabase } from '../../lib/supabase/client';
import { serverFlagOn } from '../../lib/reviewSession';

export const serverSubmitOn = (): boolean => serverFlagOn();

export const SUBMIT_ERROR_TEXT: Record<string, string> = {
  BETA_ONLY: '지금은 초대된 테스터만 확인 요청을 보낼 수 있어요.',
  CONSENT_OUTDATED: '동의 문구가 바뀌었어요. 다시 확인해 주세요.',
  SCRIPT_OUTDATED: '대본이 바뀌었어요. 4단계에서 대본을 다시 확인해 주세요.',
  SERVER_DISABLED: '잠시 후 다시 시도해 주세요.',
  RATE_LIMITED: '요청이 많아요. 한 시간 뒤 다시 보내 주세요.',
  UNAUTHORIZED: '로그인이 끝났어요. 다시 로그인해 주세요.',
  BAD_PAYLOAD: '보낼 내용에 빠진 칸이 있어요. 처음 단계부터 다시 확인해 주세요.',
  BAD_CONSENT: '필수 동의를 확인해 주세요.',
  NETWORK: '연결이 끊겼어요. 잠시 후 다시 시도해 주세요.',
};
export const submitErrorText = (code: string): string => SUBMIT_ERROR_TEXT[code] ?? SUBMIT_ERROR_TEXT.SERVER_DISABLED!;

export type SubmitResult = { kind: 'login' } | { kind: 'ok'; id: string } | { kind: 'error'; code: string };

export async function submitCheck(payload: CheckPayload, consentIds: readonly string[], fetchImpl: typeof fetch = fetch): Promise<SubmitResult> {
  const client = await getSupabase();
  if (!client) return { kind: 'error', code: 'SERVER_DISABLED' };
  const { data } = await client.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { kind: 'login' };
  const body = { payload, consent: { text_version: CONSENT_TEXTS.text_version, text_hash: await consentTextHash(), items: [...consentIds] } };
  try {
    const r = await fetchImpl('/api/check/create', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
    if (r.ok && typeof j.id === 'string') return { kind: 'ok', id: j.id };
    return { kind: 'error', code: j.error ?? 'SERVER_DISABLED' };
  } catch {
    return { kind: 'error', code: 'NETWORK' };
  }
}
