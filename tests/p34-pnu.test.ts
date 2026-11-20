import { describe, expect, it } from 'vitest';
import { hubParamsToPnu, pnuToHubParams } from '../scripts/register/pnu';

describe('P34 A-3 PNU → 건축HUB 요청 변수', () => {
  it('일반 필지(11번째 1) → platGbCd 0, 번·지 앞자리 0 보존', () => {
    expect(pnuToHubParams('1168010600103160000')).toEqual({ sigunguCd: '11680', bjdongCd: '10600', platGbCd: '0', bun: '0316', ji: '0000' });
    expect(pnuToHubParams('1168010100108320003')).toEqual({ sigunguCd: '11680', bjdongCd: '10100', platGbCd: '0', bun: '0832', ji: '0003' });
  });
  it('산(11번째 2) → platGbCd 1', () => {
    expect(pnuToHubParams('1168011200200120004')).toMatchObject({ platGbCd: '1', bun: '0012', ji: '0004' });
  });
  it('되돌리면 같은 PNU', () => {
    for (const p of ['1168010600103160000', '1168011200200120004', '1168011200106190000']) expect(hubParamsToPnu(pnuToHubParams(p))).toBe(p);
  });
  it('형식이 틀리면 오류(19자리·대지 구분)', () => {
    expect(() => pnuToHubParams('11680106001031600')).toThrow();
    expect(() => pnuToHubParams('1168010600303160000')).toThrow();
    expect(() => pnuToHubParams('11680106001031600AB')).toThrow();
  });
});
