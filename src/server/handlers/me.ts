/** A08-2 `GET /api/me` → `{ isTester, isOperator }`만(이메일·이름 같은 값은 돌려주지 않음 — 화면은 세션에서 읽음). */
import { fail, json } from '../http';
import { authenticate, type ServerDeps } from './common';

export async function handleMe(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'GET') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  try {
    const [isTester, isOperator] = await Promise.all([a.db.isTester(a.user), a.db.isOperator(a.user.id)]);
    deps.log('me', { status: 200 });
    return json(200, { isTester, isOperator });
  } catch {
    deps.log('me', { status: 500 });
    return fail(500, 'SERVER_ERROR');
  }
}
