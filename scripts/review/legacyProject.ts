/**
 * A01 C-1 (D269) 원본(동결, `freeze-v5.2-p51s` = P63-2d `49a8fda`)의 운영 주소·Vercel 프로젝트 이름 — **설명하는 글에만** 쓰는 상수 한 곳.
 * 관문 확인표(list:gate-sheets)·영현 할 일(list:my-todo)이 원본 공개 기록을 그대로 적을 때만 가져다 쓴다.
 * 이 저장소의 링크·서버·배포 주소로 쓰지 않는다(그건 PUBLIC_SITE_URL — api/_lib/origin.ts). tests/pivot/no-legacy-host.test.ts의 예외는 이 파일 하나뿐이다.
 */
export const LEGACY_VERCEL_PROJECT = 'propedia-prototype-mcp';
export const LEGACY_PROD_ORIGIN = `https://${LEGACY_VERCEL_PROJECT}.vercel.app`;
