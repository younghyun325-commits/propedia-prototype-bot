/**
 * P18 B-3 쓰면 안 되는 말 검사(src/lib/wording.ts)의 고유명사 예외를 한 곳에 모은다.
 *
 * - PROPER_NOUN_TEXT_ALLOW: 화면 문구에 그대로 나오는 기관명·고유명사. 검사 전에 지운다
 *   (예: '한국교육시설안전원'에는 금지어 '안전'이 들어 있지만 출처 기관명이다).
 * - PROPER_NOUN_FIELDS: 결과 파일에서 고유명사라 검사하지 않는 필드(단지명·법정동명·도로명·은행명·출처 제목 등).
 *   단지·사무소 이름은 자료마다 달라 값 목록 대신 필드 이름으로 허용한다.
 * 테스트(tests/p18.test.ts·estimate-p61.test.ts·p17-screens.test.tsx)가 이 목록을 읽는다.
 */
export const PROPER_NOUN_TEXT_ALLOW = ['한국교육시설안전원'] as const;

export const PROPER_NOUN_FIELDS = [
  'name',
  'name_variants',
  'apt_name',
  'building_name',
  'dong_name',
  'road_address',
  'jibun_address',
  'kapt_addr_raw',
  'bank',
  'title',
  'label',
  // P18 중개사무소: 사무소명(사업자 상호)·대표자·주소는 원자료 고유명사
  'rep_name',
  'address',
] as const;

/** 허용 고유명사를 지운 문자열(검사 전 처리) */
export function stripAllowedNouns(text: string): string {
  let out = text;
  for (const w of PROPER_NOUN_TEXT_ALLOW) out = out.replaceAll(w, '');
  return out;
}
