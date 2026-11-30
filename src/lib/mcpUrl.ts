/**
 * P41 F 설정 '내 AI 연결'의 MCP 주소: 사이트 주소(A01 D269 — src/config/site.ts getSiteUrl: VITE_PUBLIC_SITE_URL → 지금 창의 origin) 뒤에 /api/mcp.
 * (서버 함수는 import.meta.env가 없어 이 파일을 쓰지 않는다 — 서버는 api/_lib/origin.ts PUBLIC_SITE_URL.)
 */
import { MCP_PATH } from '../config/publicOrigin';
import { siteUrlFrom } from '../config/site';

export function mcpUrl(
  envOrigin: string | undefined = import.meta.env?.VITE_PUBLIC_SITE_URL as string | undefined,
  here: string = typeof window === 'undefined' ? '' : window.location.origin,
): string {
  return `${siteUrlFrom(envOrigin, here)}${MCP_PATH}`;
}
