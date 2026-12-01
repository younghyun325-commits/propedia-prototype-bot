/** A04 J-3 계획서 15-2 확인 4가지(프리셋 N1~N4 × 원래 판·모두 확인됨 판) */
import { describe, expect, it } from 'vitest';
import { runPresets } from '../../scripts/listup/review';
import { ROOT } from './helpers';

const runs = new Map(runPresets(ROOT).map((r) => [r.preset.id, r]));
const res = (id: string) => runs.get(id)!.result;
const find = (id: string, name: string) => [...res(id).items, ...res(id).excluded].find((x) => x.name === name);

describe('A04 프리셋', () => {
  it('8개(원래 판 + 모두 확인됨 판)', () => {
    expect([...runs.keys()]).toEqual(['N1', 'N1c', 'N2', 'N2c', 'N3', 'N3c', 'N4', 'N4c']);
  });
  it('N1: 원래 판은 추론된 평형이 확인 전이라 안 쓰고(평형 필터 없음), 확인 판은 평형 필터가 걸림', () => {
    expect(res('N1').ignoredProfile).toContainEqual({ field: 'area_m2', reason: 'unconfirmed' });
    expect(res('N1').excluded.some((x) => x.reasons.some((y) => y.code === 'NO_AREA'))).toBe(false);
    expect(res('N1c').usedProfile.map((u) => u.field)).toContain('area_m2');
    expect(res('N1c').excluded.some((x) => x.reasons.some((y) => y.code === 'NO_AREA'))).toBe(true);
  });
  it('N2: 최대 매입가 구간 = A02 값(16.12억~18.47억), 강남자곡힐스테이트 남음, 은마는 가격으로 빠짐', () => {
    const m = runs.get('N2')!.preset.profile.money!;
    expect([m.lowMan, m.highMan]).toEqual([161_200, 184_700]);
    expect(res('N2').items.some((x) => x.name === '강남자곡힐스테이트아파트')).toBe(true);
    const eunma = find('N2', '은마') as { reasons?: { code: string }[] };
    expect(eunma.reasons?.map((r) => r.code)).toEqual(['PRICE']);
  });
  it('N3: 오피스텔이 남은 단지에 들어가고 등급 상한 B가 실림', () => {
    const offs = res('N3c').items.filter((x) => x.type === 'officetel');
    expect(offs.length).toBeGreaterThan(0);
    expect(offs.every((x) => x.gradeCap === 'B')).toBe(true);
    for (const x of offs) if (x.priceBasis?.kind === 'estimate') expect(x.priceBasis.grade).not.toBe('A');
  });
  it('N4: 토지거래허가 아파트는 REG로 빠지고 규칙 id·rule_status가 있음, 돈 조건 풀기 제안은 없음', () => {
    const reg = res('N4').excluded.filter((x) => x.reasons.some((y) => y.code === 'REG'));
    expect(reg.length).toBeGreaterThan(0);
    for (const x of reg) expect(x.reasons.find((y) => y.code === 'REG')).toMatchObject({ rule_id: 'land-permit-seoul-apt', rule_status: expect.stringMatching(/^(verified|unverified)$/) });
    for (const r of [res('N4'), res('N4c')]) for (const s of r.relax) expect(s.id).not.toMatch(/cash|income|loan|price|money/);
  });
});
