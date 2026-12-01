/**
 * A08-2 서버 함수 부르기(같은 출처 /api/*). 세션 토큰을 Authorization: Bearer로만 보낸다. 본문에 돈 원값·연락처를 넣지 않는다.
 */
export interface MeInfo {
  isTester: boolean;
  isOperator: boolean;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string };

export async function callApi<T>(path: string, token: string, body?: unknown, fetchImpl: typeof fetch = fetch): Promise<ApiResult<T>> {
  try {
    const r = await fetchImpl(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const json = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    if (r.ok) return { ok: true, data: json as T };
    return { ok: false, status: r.status, code: typeof json.error === 'string' ? json.error : `HTTP_${r.status}` };
  } catch {
    return { ok: false, status: 0, code: 'NETWORK' };
  }
}

export const fetchMe = (token: string, fetchImpl?: typeof fetch) => callApi<MeInfo>('/api/me', token, undefined, fetchImpl);
