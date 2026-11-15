/**
 * P11 B-3 PNU → 지번 주소(순수 함수). P13에서 외부 대시보드 링크(buildDashboardLink·placeForComplex)는 지웠다(지도는 이 앱 S13).
 * P14 필지 조회에서 다시 쓸 수 있어 지번 함수만 남긴다.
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
