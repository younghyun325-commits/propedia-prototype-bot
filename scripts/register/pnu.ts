/**
 * P34 A-3 PNU(19자리) → 건축HUB 건축물대장 요청 변수.
 * 시군구 5 · 법정동 5 · 대지구분 1(PNU 1 일반 → '0', 2 산 → '1') · 번 4 · 지 4. 앞자리 0은 그대로 둔다(문자열).
 */
export interface HubParams {
  sigunguCd: string;
  bjdongCd: string;
  platGbCd: '0' | '1';
  bun: string;
  ji: string;
}

export function pnuToHubParams(pnu: string): HubParams {
  if (!/^\d{19}$/.test(pnu)) throw new Error(`PNU는 19자리 숫자여야 해요: ${pnu}`);
  const land = pnu[10];
  if (land !== '1' && land !== '2') throw new Error(`PNU 11번째 자리(대지 구분)는 1(일반) 또는 2(산)여야 해요: ${pnu}`);
  return {
    sigunguCd: pnu.slice(0, 5),
    bjdongCd: pnu.slice(5, 10),
    platGbCd: land === '2' ? '1' : '0',
    bun: pnu.slice(11, 15),
    ji: pnu.slice(15, 19),
  };
}

/** 요청 변수 → PNU(역변환, 검사용) */
export function hubParamsToPnu(p: HubParams): string {
  return `${p.sigunguCd}${p.bjdongCd}${p.platGbCd === '1' ? '2' : '1'}${p.bun}${p.ji}`;
}
