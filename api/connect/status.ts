/**
 * P42 C-2 GET /api/connect/status — { enabled }(연결 코드 저장소 환경 변수가 있으면 true). 앱은 false면 연결 코드 탭·단추를 보이지 않는다.
 * (P27) 웹 표준 형식 메서드 이름 내보내기, 상대 import는 `.js`.
 */
import { handleConnectFromEnv } from '../_lib/mcpBundle.js';

export const config = { runtime: 'nodejs' };

export function GET(req: Request): Promise<Response> {
  return handleConnectFromEnv(req, process.env, 'status');
}
export function OPTIONS(req: Request): Promise<Response> {
  return handleConnectFromEnv(req, process.env, 'status');
}
export function POST(req: Request): Promise<Response> {
  return handleConnectFromEnv(req, process.env, 'status');
}
