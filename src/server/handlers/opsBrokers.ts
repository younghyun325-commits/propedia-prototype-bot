/**
 * A08-4 `GET /api/ops/brokers` — 운영자만, 테스트 사무소 목록(id·상호·전화 글자·수신 거부·오늘/이번 주 횟수). brokers 표는 공개 키로 못 읽어서(정책 없음) 서버가 준다.
 * 대표자명 칸은 표에 없다(D7). 운영자가 아니면 404.
 */
import { countCalls } from '../../engine/calls/canPlaceCall';
import { fail, json } from '../http';
import { authenticate, type ServerDeps } from './common';

export async function handleOpsBrokers(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'GET') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  if (!(await a.db.isOperator(a.user.id))) return fail(404, 'NOT_FOUND');
  const now = deps.now();
  const brokers = await a.db.listTestBrokers();
  const rows = await Promise.all(
    brokers.map(async (b) => ({
      id: b.id,
      office_name: b.office_name,
      phone: b.phone,
      opted_out: b.opted_out,
      counts: countCalls((await a.db.brokerCallTimes(b.id)).map((t) => new Date(t)), now),
    })),
  );
  return json(200, { brokers: rows });
}
