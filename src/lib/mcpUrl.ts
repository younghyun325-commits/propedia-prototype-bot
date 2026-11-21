/**
 * P41 F 설정 '내 AI 연결'의 MCP 주소: 환경 변수 VITE_PUBLIC_ORIGIN(비밀 값 아님, 운영 주소) → 없으면 지금 창의 origin, 뒤에 /api/mcp.
 * (서버 함수는 import.meta.env가 없어 이 파일을 쓰지 않는다 — 서버는 config/publicOrigin의 값만.)
 */
import { MCP_PATH } from '../config/publicOrigin';

export function mcpUrl(
  envOrigin: string | undefined = import.meta.env?.VITE_PUBLIC_ORIGIN as string | undefined,
  here: string = typeof window === 'undefined' ? '' : window.location.origin,
): string {
  return `${(envOrigin || here).replace(/\/+$/, '')}${MCP_PATH}`;
}
