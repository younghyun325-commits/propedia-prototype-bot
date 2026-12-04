/**
 * DS10 S10(D539) MCP 응답 공통 조각: 사실 한 줄(값·단위·기준일·확인 전·자료 없음·출처 번호), 출처 번호 매기기, 사이트 링크.
 * tools.ts(get_complex)와 tools10.ts(새 도구)가 같이 쓴다.
 */
import type { SiteFact } from './siteView';

/** 사이트 단지 상세(ComplexGate가 새 상세로 넘김 — D435) */
export const complexSiteLink = (origin: string, urlId: string): string => `${origin}/list?c=${encodeURIComponent(urlId)}&d=1`;
/** 사이트 단지 목록 지도 */
export const listSiteLink = (origin: string): string => `${origin}/list`;

/** 출처 글을 번호로(같은 출처 한 번만) — 사실 줄은 src 번호만 들고 다녀 응답이 짧다 */
export class SourceBook {
  readonly list: string[] = [];
  idx(s: string | undefined | null): number | undefined {
    if (!s) return undefined;
    let i = this.list.indexOf(s);
    if (i < 0) i = this.list.push(s) - 1;
    return i + 1;
  }
}

export interface FactOut {
  id: string;
  value: unknown;
  unit?: string;
  as_of: string | null;
  /** 확인 전(규칙 원문 확인 전) 사실 */
  unverified?: true;
  /** 자료 없음 */
  unknown?: true;
  /** 출처 번호(응답 sources 목록의 순서, 1부터) */
  src?: number;
}

export function factOut(f: SiteFact, book: SourceBook): FactOut {
  return {
    id: f.id,
    value: f.value,
    ...(f.unit ? { unit: f.unit } : {}),
    as_of: f.as_of ?? null,
    ...(f.status === 'unverified' ? { unverified: true as const } : {}),
    ...(f.status === 'unknown' ? { unknown: true as const } : {}),
    ...(f.source ? { src: book.idx(f.source) } : {}),
  };
}
