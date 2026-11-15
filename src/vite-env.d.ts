/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** P13 지도 진짜 흐림(backdrop-filter) 측정용. '1'이면 켠다(비밀 값 아님, 기본 꺼짐) */
  readonly VITE_MAP_FOCUS_BLUR?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.mjs?url' {
  const url: string;
  export default url;
}
