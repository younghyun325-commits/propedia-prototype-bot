/**
 * 지번 → PNU(필지고유번호 19자리) = 법정동코드 10 + 산 여부 1 + 본번 4 + 부번 4.
 * 산 여부: 일반 1, 산 2(토지대장 기준). 순수 함수.
 */

export interface Jibun {
  san: boolean;
  main: number;
  sub: number;
}

/** "1014-3" · "506" · "산 12-1" · "산12" → Jibun. 숫자가 없거나 형식이 다르면 null. */
export function parseJibun(text: string | null | undefined): Jibun | null {
  if (!text) return null;
  const t = text.trim().replace(/\s+/g, '');
  const m = /^(산)?(\d{1,4})(?:-(\d{1,4})?)?$/.exec(t); // "894-"(부번 없이 - 만)도 허용
  if (!m) return null;
  const main = Number(m[2]);
  if (main <= 0) return null;
  return { san: Boolean(m[1]), main, sub: m[3] ? Number(m[3]) : 0 };
}

export function formatJibun(j: Jibun): string {
  return `${j.san ? '산' : ''}${j.main}${j.sub ? `-${j.sub}` : ''}`;
}

export function makePnu(bjdCode: string, j: Jibun): string {
  if (!/^\d{10}$/.test(bjdCode)) throw new Error(`법정동 코드가 10자리가 아닙니다: ${bjdCode}`);
  return `${bjdCode}${j.san ? '2' : '1'}${String(j.main).padStart(4, '0')}${String(j.sub).padStart(4, '0')}`;
}

/** 법정동코드 + 지번 문자열 → PNU. 지번을 못 읽으면 null */
export function pnuOf(bjdCode: string, jibunText: string | null | undefined): string | null {
  const j = parseJibun(jibunText);
  return j ? makePnu(bjdCode, j) : null;
}

/**
 * K-apt 법정동 주소(예: "서울특별시 강남구 역삼동 795-41 역삼동월드메르디앙아파트",
 * "서울특별시 강남구 개포동 12, 13 개포자이") 에서 동 이름 뒤의 지번들을 꺼낸다.
 * 첫 지번이 대표, 나머지는 보조(pnu_alt). "외 N필지" 같은 표현은 대표만 쓴다.
 */
export function jibunsFromAddress(address: string, dongName: string): Jibun[] {
  const idx = address.indexOf(dongName);
  if (idx < 0) return [];
  const rest = address.slice(idx + dongName.length);
  const out: Jibun[] = [];
  // 동 이름 바로 뒤부터 쉼표로 이어진 지번만 읽는다(단지명 속 숫자는 읽지 않는다)
  const re = /^\s*(산\s*)?(\d{1,4})(?:-(\d{1,4})?)?(?:번지)?\s*(,|외|\s|$)/;
  let s = rest;
  for (let guard = 0; guard < 20; guard++) {
    const m = re.exec(s);
    if (!m) break;
    const j = parseJibun(`${m[1] ? '산' : ''}${m[2]}${m[3] ? `-${m[3]}` : ''}`);
    if (j) out.push(j);
    if (m[4] !== ',') break;
    s = s.slice(m[0].length);
  }
  return out;
}
