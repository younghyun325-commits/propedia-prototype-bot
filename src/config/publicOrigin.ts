/**
 * P41 MCP 경로 한 곳. 기준 주소(origin)는 A01부터(D269) 사이트 주소 설정 한 곳이 정한다:
 *  - 서버 함수(api/mcp·api/connect): api/_lib/origin.ts — PUBLIC_SITE_URL → VERCEL_PROJECT_PRODUCTION_URL → VERCEL_URL → 로컬 개발 주소, ALLOWED_ORIGINS(링크에 써도 되는 origin)
 *  - 앱(설정 '내 AI 연결'의 MCP 주소·공유 링크·canonical): src/config/site.ts getSiteUrl — VITE_PUBLIC_SITE_URL(비밀 값 아님), 없으면 지금 창의 origin
 */
export const MCP_PATH = '/api/mcp';
