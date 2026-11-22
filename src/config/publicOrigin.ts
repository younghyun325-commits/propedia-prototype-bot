/**
 * P41 MCP 경로 한 곳. 기준 주소(origin)는 P42f부터 api/_lib/origin.ts `getPublicOrigin` 하나가 정한다(서버 전용):
 *  - 서버 함수(api/mcp·api/connect): PUBLIC_ORIGIN → VERCEL_PROJECT_PRODUCTION_URL → VERCEL_URL → 기본값, ALLOWED_ORIGINS(링크에 써도 되는 origin)
 *  - 앱(설정 '내 AI 연결'의 MCP 주소·공유 링크): VITE_PUBLIC_ORIGIN(비밀 값 아님), 없으면 지금 창의 origin(lib/mcpUrl·lib/shareLink)
 */
export const MCP_PATH = '/api/mcp';
