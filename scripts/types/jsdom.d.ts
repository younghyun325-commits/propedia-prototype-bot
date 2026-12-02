/**
 * DS2-2 화면 검사(ds1-ui 절)가 브라우저 HTML을 다시 읽을 때 쓰는 jsdom(이미 vitest 환경으로 있는 개발 의존성)의 최소 타입.
 * @types/jsdom을 새로 넣지 않으려고 쓰는 부분만 적는다.
 */
declare module 'jsdom' {
  export class JSDOM {
    constructor(html?: string);
    readonly window: { readonly document: Document };
  }
}
