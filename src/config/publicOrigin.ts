/**
 * P41 운영 주소(조건 링크·MCP 주소의 앞부분) 한 곳. 배포 주소가 정해지면 환경 변수로 바꾼다(코드 기본값은 그대로 둠):
 *  - 서버 함수(api/mcp): PUBLIC_ORIGIN(운영 주소), ALLOWED_ORIGINS(링크에 써도 되는 origin, 쉼표로 나눔) — Vercel 환경 변수
 *  - 앱(설정 '내 AI 연결'의 MCP 주소): VITE_PUBLIC_ORIGIN(비밀 값 아님), 없으면 지금 창의 origin
 * 기본값은 이 저장소가 이미 쓰는 배포 주소 기본값과 같다(api/_lib/vworld.ts DEFAULT_DOMAIN, docs/deploy/VERCEL_PREVIEW.md).
 */
export const DEFAULT_PUBLIC_ORIGIN = 'https://propedia-prototype.vercel.app';
export const MCP_PATH = '/api/mcp';
