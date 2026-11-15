/**
 * P11 B-3 장소 → 지번 주소 → 지도 대시보드 링크. 순수 함수(React·fetch·Date·import.meta 없음).
 *
 * 원칙(CLAUDE.md 1-1 P11): 대시보드에는 지번 주소 1개만 넘긴다. 자산·소득·대출·보증금·활용 방식·최대 매입가·필요한 내 돈 등
 * 사용자 입력은 어떤 경로로도 넘기지 않는다. 링크 입력 타입은 {address} 하나뿐이고, 결과 URL 쿼리 키도 하나뿐이다.
 * 좌표는 쓰지 않는다.
 *
 * 주소 형식은 대시보드 core/address.py JIBUN_RE·jibun_text와 같게 맞춘다:
 *   "서울특별시 강남구 {법정동} {산 }{본번}{-부번}" (부번 0이면 생략, 앞자리 0 없음)
 */

export const GANGNAM_SGG = '11680';
const SIDO_SGG_TEXT = '서울특별시 강남구';
/** 대시보드 JIBUN_RE의 동 이름 규칙 */
const DONG_RE = /^[가-힣0-9]+동$/;

export type AddressFail =
  'pnu_format' | 'out_of_gangnam' | 'dong_name_invalid' | 'lot_number_zero' | 'no_pnu';

export const ADDRESS_FAIL_TEXT: Record<AddressFail, string> = {
  pnu_format: '필지 번호(PNU)가 19자리 숫자가 아니에요',
  out_of_gangnam: '강남구 밖 필지라 대시보드 조회 범위가 아니에요',
  dong_name_invalid: '법정동 이름을 확인하지 못했어요',
  lot_number_zero: '본번이 0이라 지번 주소를 만들 수 없어요',
  no_pnu: '이 단지의 필지 번호(지번)가 자료에 없어요',
};

export type AddressResult =
  { address: string; pnu: string } | { address: null; reason: AddressFail };

/** PNU 19자리(법정동 10 + 필지구분 1 + 본번 4 + 부번 4) + 법정동 이름 → 지번 주소 */
export function addressFromPnu(pnu: string, dongName: string): AddressResult {
  if (!/^\d{19}$/.test(pnu)) return { address: null, reason: 'pnu_format' };
  if (pnu.slice(0, 5) !== GANGNAM_SGG) return { address: null, reason: 'out_of_gangnam' };
  const kind = pnu[10];
  if (kind !== '1' && kind !== '2') return { address: null, reason: 'pnu_format' };
  const dong = dongName.trim();
  if (!DONG_RE.test(dong)) return { address: null, reason: 'dong_name_invalid' };
  const main = Number(pnu.slice(11, 15));
  const sub = Number(pnu.slice(15, 19));
  if (main === 0) return { address: null, reason: 'lot_number_zero' };
  const lot = `${kind === '2' ? '산 ' : ''}${main}${sub ? `-${sub}` : ''}`;
  return { address: `${SIDO_SGG_TEXT} ${dong} ${lot}`, pnu };
}

/** 대표 필지를 고른 기준 */
export type PlaceBasis =
  /** K-apt 단지 기본 정보의 대표 지번(complexes.json pnu, source kapt) */
  | 'kapt_representative'
  /** K-apt와 묶이지 않은 실거래 단지의 거래 지번(complexes.json pnu, source rtms_only) */
  | 'trade_jibun'
  /** 오피스텔 묶음의 실거래 지번 최빈값(officetels-complexes.json pnu) */
  | 'trade_mode';

export const PLACE_BASIS_TEXT: Record<PlaceBasis, string> = {
  kapt_representative: 'K-apt 대표 지번',
  trade_jibun: '실거래 지번',
  trade_mode: '실거래 지번 최빈값',
};

export type Place =
  | { address: string; pnu: string; basis: PlaceBasis; warnings: string[] }
  | { address: null; reason: AddressFail };

export interface ApartmentPlaceInput {
  asset_type: 'apartment';
  source: 'kapt' | 'rtms_only';
  pnu: string | null;
  dong_name: string;
}
export interface OfficetelPlaceInput {
  asset_type: 'officetel';
  /** officetels-complexes.json의 대표 PNU(실거래 지번 최빈값) */
  pnu?: string | null;
  dong_name: string;
  /** 대표 PNU가 없을 때만: 실거래 PNU 목록(최빈값을 쓴다) */
  trade_pnus?: readonly string[];
}

function modeOf(xs: readonly string[]): string | null {
  const c = new Map<string, number>();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  let best: string | null = null;
  let n = 0;
  for (const [k, v] of [...c.entries()].sort((a, b) => a[0].localeCompare(b[0])))
    if (v > n) [best, n] = [k, v];
  return best;
}

/**
 * 단지 → 넘길 지번 주소. 아파트: complexes.json pnu(K-apt 대표 지번 또는 실거래 지번).
 * 오피스텔: 대표 PNU → 실거래 PNU 최빈값 → 없으면 null.
 */
export function placeForComplex(c: ApartmentPlaceInput | OfficetelPlaceInput): Place {
  let pnu: string | null;
  let basis: PlaceBasis;
  const warnings: string[] = [];
  if (c.asset_type === 'apartment') {
    pnu = c.pnu;
    basis = c.source === 'kapt' ? 'kapt_representative' : 'trade_jibun';
  } else if (c.pnu) {
    pnu = c.pnu;
    basis = 'trade_mode';
  } else {
    const valid = (c.trade_pnus ?? []).filter((p) => /^\d{19}$/.test(p));
    pnu = valid.length ? modeOf(valid) : null;
    basis = 'trade_mode';
    if (pnu && new Set(valid).size > 1) warnings.push('trade_pnu_multiple');
  }
  if (!pnu) return { address: null, reason: 'no_pnu' };
  const a = addressFromPnu(pnu, c.dong_name);
  if (a.address === null) return a;
  return { address: a.address, pnu, basis, warnings };
}

// ── 대시보드 링크 ─────────────────────────────────────────────

/** 링크 입력은 지번 주소 하나뿐이다. 다른 필드가 붙은 값을 넘기면 타입 오류(NoExtra) */
export interface DashboardLinkInput {
  address: string;
}
type NoExtra<T, U> = T & Record<Exclude<keyof T, keyof U>, never>;

export interface DashboardConfig {
  /** 끝 슬래시 없는 주소(https://…) */
  base: string;
  /** '/lookup.html' */
  lookupPath: string;
  /** 'q' */
  addressParam: string;
}

/**
 * 대시보드 URL을 만드는 유일한 함수. `${base}${lookupPath}?${addressParam}=${encodeURIComponent(address)}`.
 * input에서 address만 읽는다(쿼리 키는 하나뿐).
 */
export function buildDashboardLink<T extends DashboardLinkInput>(
  input: NoExtra<T, DashboardLinkInput>,
  cfg: DashboardConfig,
): string {
  const address = String(input.address);
  return `${cfg.base}${cfg.lookupPath}?${cfg.addressParam}=${encodeURIComponent(address)}`;
}
