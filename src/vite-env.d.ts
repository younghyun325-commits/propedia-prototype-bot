/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** P13 지도 진짜 흐림(backdrop-filter) 측정용. '1'이면 켠다(비밀 값 아님, 기본 꺼짐) */
  readonly VITE_MAP_FOCUS_BLUR?: string;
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
