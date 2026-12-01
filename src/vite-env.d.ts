/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** P13 지도 진짜 흐림(backdrop-filter) 측정용. '1'이면 켠다(비밀 값 아님, 기본 꺼짐) */
  readonly VITE_MAP_FOCUS_BLUR?: string;
  /** P38 C-1 되돌리기 스위치: '1'이면 P37 구조(첫 화면 = 분석 흐름)로 빌드한다(기본 꺼짐 = 지도 대시보드) */
  readonly VITE_LEGACY_HOME?: string;
  /** P51 화면 검사용 빌드만(.env.review): '1'이면 공식 참고 WMS 3종을 켠다(운영은 FEATURES.wmsLayers) */
  readonly VITE_WMS_REVIEW?: string;
  /** A08-2 Supabase 주소·공개 키(공개해도 되는 키 — RLS가 지킴). 비면 로그인 화면은 "서버 연결 준비 중" */
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** A08-3 'true'일 때만 /check/new가 서버로 보낸다(아니면 지금처럼 이 기기에만 저장) */
  readonly VITE_SERVER_ENABLED?: string;
}
/** P37 F 가상 예시 모드(vite.config.ts define): 화면 검사용 빌드 + VITE_FUTURE_FIXTURE=1일 때만 true. 배포 빌드·테스트는 false */
declare const __FUTURE_FIXTURE__: boolean;
interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.mjs?url' {
  const url: string;
  export default url;
}
