/**
 * P44 평형 정보 문구: 금지어(wording.ts)·순위·인기·"많이 팔린"·"인기 평형"이 없고, 평 환산 숫자(예: "25.7평")를 쓰지 않는다(D100).
 * 문구 한 곳(src/lib/areaInfoCopy.ts)·구간 이름(src/config/areaInfo.ts)·화면 부품(src/components/area/) 원문을 본다(주석 제외).
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forbiddenIn } from '../src/lib/wording';
import { AREA_INFO_COPY, areaSummary, areaRowCounts, areaRowLast, areaRowName, kaptSourceLine, tradeSourceLine } from '../src/lib/areaInfoCopy';
import { KAPT_BUCKETS } from '../src/config/areaInfo';

const EXTRA = ['추천', '순위', '인기', '유망', '평점', '많이 팔린', '인기 평형', '랭킹', '1위'];
const PYEONG_NUMBER = /\d+(?:\.\d+)?\s*평(?!대|형)/;
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

const row = { m2: 84.97, band: '30' as const, sale: 12, rent: 30, last_sale: '2026-09', last_rent: '2026-10' };
const texts = [
  ...Object.values(AREA_INFO_COPY),
  ...KAPT_BUCKETS.map((b) => b.label),
  areaSummary({ bands: ['20', '30'], kapt: true })!,
  areaSummary({ bands: ['20', '30', '40+'], kapt: true })!,
  areaSummary({ bands: [], kapt: true })!,
  areaRowName(row),
  areaRowCounts(row),
  areaRowLast(row)!,
  Object.values(tradeSourceLine({ from: '2023-12', to: '2026-11' })).join(''),
  Object.values(kaptSourceLine('2026-11-14T13:51:36.049Z')).join(''),
];
const SRC = ['src/lib/areaInfoCopy.ts', 'src/config/areaInfo.ts', 'src/components/area/AreaInfoBody.tsx', 'src/components/area/AreaInfoSection.tsx'].map((f) =>
  stripComments(fs.readFileSync(f, 'utf8')),
);

describe('P44 평형 정보 문구', () => {
  it('금지어·순위 느낌 말 없음', () => {
    for (const t of [...texts, ...SRC]) {
      expect(forbiddenIn(t), t.slice(0, 40)).toEqual([]);
      for (const w of EXTRA) expect(t.includes(w), `${w} in ${t.slice(0, 40)}`).toBe(false);
    }
  });
  it('평 환산 숫자 없음(㎡와 평형대 이름만)', () => {
    for (const t of [...texts, ...SRC]) expect(t, t.slice(0, 40)).not.toMatch(PYEONG_NUMBER);
    expect(areaRowName(row)).toBe('전용 84.97㎡');
  });
});
