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

/** 포함 관계를 쓰는 짧은 쪽 최소 글자 수(P5.3: 2글자 이하면 포함 관계를 쓰지 않는다) */
export const CONTAIN_MIN_LENGTH = 3;

/**
 * 긴 이름에서 짧은 이름을 뺀 나머지가 "다른 단지"를 뜻하는지(P5.3 A-3).
 * 숫자(11차·1단지·101동), '차', '단지', 로마자 차수(ii·iii·iv…)가 있으면 다른 단지로 본다.
 */
export function remainderBlocksContain(rest: string): boolean {
  if (/\d/.test(rest)) return true;
  if (/차|단지/.test(rest)) return true;
  if (/(^|[^a-z])(i{1,3}|iv|vi{0,3}|ix|x)(?![a-z])/.test(rest)) return true;
  if (/[ⅰ-ⅿⅠ-Ⅿ]/.test(rest)) return true;
  return false;
}

/**
 * 같거나 한쪽이 다른 쪽을 포함. 포함 관계는
 *   - 짧은 쪽이 CONTAIN_MIN_LENGTH(3)글자 이상이고
 *   - 긴 쪽에서 짧은 쪽을 뺀 나머지에 숫자·'차'·'단지'·로마자 차수가 없을 때만 인정한다.
 * 예: '신현대11차' vs '현대' ✗(짧은 쪽 2글자, 나머지 '신11차'), '래미안대치팰리스1단지' vs '래미안대치팰리스' ✗.
 */
export function namesCompatible(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < CONTAIN_MIN_LENGTH) return false;
  const i = long.indexOf(short);
  if (i < 0) return false;
  const rest = long.slice(0, i) + long.slice(i + short.length);
  return !remainderBlocksContain(rest);
}

/** 검토 목록용 느슨한 포함 관계(P5.2까지의 규칙). 연결에는 쓰지 않는다 */
export function namesLooselyRelated(a: string, b: string): boolean {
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
