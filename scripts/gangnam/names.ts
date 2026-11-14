/**
 * 단지·건물 이름 정규화(매칭용). 순수 함수.
 *   1) 괄호와 그 안 내용 제거  2) 사람이 관리하는 별칭(data-src/name-aliases.yaml) 치환
 *   3) "아파트"·"APT" 제거  4) 공백·특수문자 제거, 영문은 소문자. 숫자·"차"(1차·2차)는 남긴다.
 * 유사도로 억지로 붙이지 않는다. 같은지·포함하는지만 본다(match.ts).
 */

export interface NameAlias {
  /** 이 표기를 */
  from: string;
  /** 이 표기로 바꾼다 */
  to: string;
}

const BRACKETS = /\([^)]*\)|\[[^\]]*\]|（[^）]*）/g;

export function normalizeName(name: string, aliases: readonly NameAlias[] = []): string {
  let s = name.normalize('NFKC').replace(BRACKETS, ' ');
  s = s.toLowerCase();
  for (const a of aliases) {
    const from = a.from.normalize('NFKC').toLowerCase();
    if (from) s = s.split(from).join(a.to.normalize('NFKC').toLowerCase());
  }
  s = s.replace(/아파트/g, '').replace(/apt/g, '');
  // 한글·영문·숫자만 남긴다
  s = s.replace(/[^0-9a-z가-힣]/g, '');
  return s;
}

/** 같거나 한쪽이 다른 쪽을 포함(둘 다 2글자 이상일 때만) */
export function namesCompatible(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length < 2 || b.length < 2) return false;
  return a.includes(b) || b.includes(a);
}
