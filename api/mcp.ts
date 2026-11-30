/**
 * P41 D 원격 MCP(읽기 전용, POST /api/mcp — Streamable HTTP, 상태 없음). **다음 push 때 함께 공개된다**(Vercel이 api/ 함수를 자동으로 올림).
 * 사용자가 자기 AI에 이 주소를 연결하면 AI가 조건 양식을 채워 **조건 링크**를 만든다. 사용자가 링크를 눌러야 앱에 들어간다.
 * 이 함수는 아무것도 저장하지 않는다(세션·요청 본문·조건 값 없음). 로그는 도구 이름과 걸린 시간만.
 * 처리는 api/_lib/mcpBundle.js(npm run build:mcp가 src/mcp/entry.ts를 묶은 생성 파일 — 손으로 고치지 않음).
 * 환경 변수(선택, 비밀 값 아님): PUBLIC_SITE_URL(사이트 주소, A01 D269), ALLOWED_ORIGINS(링크 앞부분으로 써도 되는 origin, 쉼표로 나눔).
 * (P27) 웹 표준 형식 메서드 이름 내보내기, 상대 import는 `.js`.
 */
import { handleRequestFromEnv } from './_lib/mcpBundle.js';

export const config = { runtime: 'nodejs' };

const handle = (req: Request): Promise<Response> => handleRequestFromEnv(req, process.env);

export function POST(req: Request): Promise<Response> {
  return handle(req);
}
export function GET(req: Request): Promise<Response> {
  return handle(req);
}
export function DELETE(req: Request): Promise<Response> {
  return handle(req);
}
export function OPTIONS(req: Request): Promise<Response> {
  return handle(req);
}
