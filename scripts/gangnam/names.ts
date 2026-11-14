/**
 * 단지·건물 이름 정규화(매칭용). 순수 함수.
 *   0) NFKC, 소문자
 *   1) 브랜드 표기 통일(data-src/brand-map.yaml, `brand: true` 항목). 대소문자 무시, 영문 표기는 단어 경계에서만
 *      바꾼다("THE H"가 "THE HILL"을 바꾸지 않도록).
 *   2) 괄호와 그 안 내용 제거  3) 사람이 관리하는 별칭(data-src/name-aliases.yaml) 치환
 *   4) "아파트"·"APT" 제거  5) 공백·특수문자 제거. 숫자·"차"(1차·2차)는 남긴다.
 * 유사도로 억지로 붙이지 않는다. 같은지·포함하는지만 본다(match.ts).
 */

export interface NameAlias {
  /** 이 표기를 */
  from: string;
  /** 이 표기로 바꾼다 */
  to: string;
  /** brand-map.yaml에서 온 브랜드 표기(정규화 첫 단계, 단어 경계 적용) */
  brand?: boolean;
}

const BRACKETS = /\([^)]*\)|\[[^\]]*\]|（[^）]*）/g;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isAsciiLetter = (ch: string | undefined) => !!ch && /[a-z]/.test(ch);

/** 브랜드 표기 하나를 정규식으로: 영문으로 시작·끝나면 그쪽에 영문이 붙어 있지 않을 때만 */
export function brandPattern(from: string): RegExp {
  const f = from.normalize('NFKC').toLowerCase();
  const head = isAsciiLetter(f[0]) ? '(?<![a-z])' : '';
  const tail = isAsciiLetter(f[f.length - 1]) ? '(?![a-z])' : '';
  return new RegExp(`${head}${escapeRe(f)}${tail}`, 'g');
}

export function applyBrands(s: string, brands: readonly NameAlias[]): string {
  // 긴 표기부터(“THE SHARP”를 “THE H”보다 먼저)
  const sorted = [...brands].sort((a, b) => b.from.length - a.from.length);
  let out = s;
  for (const b of sorted) {
    if (!b.from) continue;
    out = out.replace(brandPattern(b.from), b.to.normalize('NFKC').toLowerCase());
  }
  return out;
}

export function normalizeName(name: string, aliases: readonly NameAlias[] = []): string {
  let s = name.normalize('NFKC').toLowerCase();
  s = applyBrands(
    s,
    aliases.filter((a) => a.brand),
  );
  s = s.replace(BRACKETS, ' ');
  for (const a of aliases) {
    if (a.brand) continue;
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

/** 정규화 이름 속 차수(“11차” → 11). 없으면 null */
export function phaseOf(norm: string): number | null {
  const m = /(\d+)차/.exec(norm);
  return m ? Number(m[1]) : null;
}
