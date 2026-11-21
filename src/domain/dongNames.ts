/**
 * P42 A-4 강남구 법정동 14개 이름 ↔ 코드 표(순수, 브라우저 전용 코드 없음 — 앱·서버 함수가 같이 쓴다).
 * 값은 동 경계 자료(public/data/map/base/bjd.geojson, 브이월드 2D 데이터 `lt_c_ademd_info`, P39 동 조사)의 bjd_code·name을 그대로 옮겼다.
 * tests/p42-dong-names가 동 경계 자료와 같은지 확인한다. 지도·동 목록 자료를 기다리지 않고 동 이름을 코드로 바꾼다.
 *
 * 받는 쓰기: "역삼동" · "역삼" · "역삼 1동"·"역삼1동"(행정동 번호는 떼고 법정동으로) · "일원본동" · "강남구 역삼동" · "서울 강남구 역삼동" · 코드 10자리.
 * 강남구 밖: 다른 구 이름이 붙었거나("서초구 반포동"), 이 표에 없는 '…동' 이름이거나, 11680으로 시작하지 않는 코드 → 'outside'.
 */
export interface GangnamDong {
  code: string;
  name: string;
}

/** 코드 순(동 경계 자료와 같은 이름·코드) */
export const GANGNAM_DONGS: readonly GangnamDong[] = [
  { code: '1168010100', name: '역삼동' },
  { code: '1168010300', name: '개포동' },
  { code: '1168010400', name: '청담동' },
  { code: '1168010500', name: '삼성동' },
  { code: '1168010600', name: '대치동' },
  { code: '1168010700', name: '신사동' },
  { code: '1168010800', name: '논현동' },
  { code: '1168011000', name: '압구정동' },
  { code: '1168011100', name: '세곡동' },
  { code: '1168011200', name: '자곡동' },
  { code: '1168011300', name: '율현동' },
  { code: '1168011400', name: '일원동' },
  { code: '1168011500', name: '수서동' },
  { code: '1168011800', name: '도곡동' },
];

export const GANGNAM_SGG = '11680';
const BY_CODE = new Map(GANGNAM_DONGS.map((d) => [d.code, d]));
const BY_STEM = new Map(GANGNAM_DONGS.map((d) => [d.name.replace(/동$/, ''), d]));

/** 코드 → 이름(모르면 null) */
export const dongNameOf = (code: string): string | null => BY_CODE.get(code)?.name ?? null;
/** 관심 동 선택지(코드 순) */
export const dongOptionList = (): { value: string; label: string }[] => GANGNAM_DONGS.map((d) => ({ value: d.code, label: d.name }));

export type DongResolve = { ok: true; code: string } | { ok: false; reason: 'outside' | 'unknown' };

/** 동 이름·코드 하나 → 코드 */
export function resolveDong(input: string): DongResolve {
  let t = input.normalize('NFC').replace(/\s+/g, '');
  if (!t) return { ok: false, reason: 'unknown' };
  if (/^\d{10}$/.test(t)) return BY_CODE.has(t) ? { ok: true, code: t } : { ok: false, reason: t.startsWith(GANGNAM_SGG) ? 'unknown' : 'outside' };
  t = t.replace(/^(서울특별시|서울시|서울)/, '');
  // 행정동 번호·'본동'을 떼고 법정동 이름 줄기로(역삼1동 → 역삼, 일원본동 → 일원, 개포 4동 → 개포)
  const stemOf = (x: string) => BY_STEM.get(x.replace(/(본동|제?\d+동|동)$/, ''));
  // 구 이름보다 동 이름을 먼저 본다('압구정'을 '압구' + '정'으로 나누지 않게)
  const direct = stemOf(t);
  if (direct) return { ok: true, code: direct.code };
  if (t.startsWith('강남구')) {
    const hit = stemOf(t.slice(3));
    return hit ? { ok: true, code: hit.code } : { ok: false, reason: t.length > 3 && /동$/.test(t) ? 'outside' : 'unknown' };
  }
  // 다른 구 이름이 앞에 붙음("서초구 반포동") → 강남구 밖
  if (/^[가-힣]{1,3}구[가-힣]+/.test(t)) return { ok: false, reason: 'outside' };
  return { ok: false, reason: /동$/.test(t) ? 'outside' : 'unknown' };
}

/** 이름·코드 → 코드(모르면 null) — 옛 DongResolver 자리 */
export const dongCodeOf = (input: string): string | null => {
  const r = resolveDong(input);
  return r.ok ? r.code : null;
};
