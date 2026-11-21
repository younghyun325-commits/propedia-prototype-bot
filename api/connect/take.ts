/**
 * P42 C-2 POST /api/connect/take — 본문 { code, secret } → { status: waiting | ready | gone, fields?, dropped? }. ready면 서버에서 지운다.
 * 코드와 비밀값이 둘 다 맞아야 읽는다. 본문 8KB 이하. (P27) 웹 표준 형식 메서드 이름 내보내기, 상대 import는 `.js`.
 */
import { handleConnectFromEnv } from '../_lib/mcpBundle.js';

export const config = { runtime: 'nodejs' };

export function POST(req: Request): Promise<Response> {
  return handleConnectFromEnv(req, process.env, 'take');
}
export function OPTIONS(req: Request): Promise<Response> {
  return handleConnectFromEnv(req, process.env, 'take');
}
export function GET(req: Request): Promise<Response> {
  return handleConnectFromEnv(req, process.env, 'take');
}
