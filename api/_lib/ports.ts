/**
 * A01 C-3 (D270) 로컬 포트 한 곳. 원본(`propedia-prototype-front - MCP`)과 같은 PC에서 같이 띄워도 포트가 겹치지 않게 원본 + 10.
 * 포트가 같으면 브라우저 저장소(localStorage `propedia-analysis-v1`)를 같이 써서 원본 데모 저장값이 깨질 수 있다.
 * vite.config.ts(개발·미리보기 서버, strictPort)·scripts(화면 검사·MCP 로컬 주소)·api/_lib/origin.ts(로컬 기본 주소)가 이 파일만 읽는다.
 * src/는 이 파일을 가져오지 않는다(P14 — src는 api/_lib를 가져오지 않음).
 */

/** Vite 개발 서버(원본 5173) */
export const DEV_PORT = 5183;
/** `vite preview`(원본 4173) */
export const PREVIEW_PORT = 4183;
/**
 * 화면 검사·운영 캡처가 띄우는 미리보기 서버 범위(원본 4180~4189). +10인 4190은 브라우저·fetch가 막는 포트(ManageSieve, "bad port")라
 * 4200~4209로 둔다(A01에서 확인 — Chrome도 ERR_UNSAFE_PORT).
 */
export const REVIEW_PORT_RANGE = [4200, 4209] as const;

/** 로컬 사이트 주소(서버 기본값 — PUBLIC_SITE_URL·Vercel 주소가 모두 없을 때) */
export const LOCAL_SITE_URL = `http://localhost:${DEV_PORT}`;
