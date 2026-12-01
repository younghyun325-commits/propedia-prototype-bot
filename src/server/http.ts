/** A08 서버 함수 공용: JSON 응답·본문 읽기(상한)·Bearer 토큰. 응답은 늘 `no-store`, 오류 본문은 `{ error, fields? }`(값을 돌려주지 않음). */
export const BODY_LIMIT_BYTES = 8 * 1024;

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
export const fail = (status: number, error: string, extra: Record<string, unknown> = {}) => json(status, { error, ...extra });

export function bearer(req: Request): string | null {
  const h = req.headers.get('authorization') ?? '';
  const m = /^Bearer\s+(\S+)$/i.exec(h);
  return m ? m[1]! : null;
}

export type BodyResult = { ok: true; value: unknown } | { ok: false; res: Response };

export async function readJson(req: Request): Promise<BodyResult> {
  const len = Number(req.headers.get('content-length') ?? '0');
  if (len > BODY_LIMIT_BYTES) return { ok: false, res: fail(413, 'BODY_TOO_LARGE') };
  let text: string;
  try {
    text = await req.text();
  } catch {
    return { ok: false, res: fail(400, 'BAD_BODY') };
  }
  if (new TextEncoder().encode(text).length > BODY_LIMIT_BYTES) return { ok: false, res: fail(413, 'BODY_TOO_LARGE') };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, res: fail(400, 'BAD_JSON') };
  }
}
