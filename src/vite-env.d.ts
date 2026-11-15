/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** P11 지도 대시보드 주소(비밀 값 아님). 없으면 src/config/dashboard.ts 기본 주소 */
  readonly VITE_DASHBOARD_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
