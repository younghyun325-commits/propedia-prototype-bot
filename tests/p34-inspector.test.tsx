/** P34 E-4 단지 인스펙터 건물 나이 칸: 날짜·범위·출처·동별 표·평형 요약, 자료마다 날짜가 다를 때 안내, 연한 "확인 전" */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import AgeCard, { UNITS_PENDING_NOTE } from '../src/components/age/AgeCard';
import type { ComplexBuildings, ComplexUnits } from '../src/data/buildings';
import type { Rule } from '../src/data/types';
import { computeComplexAges } from '../src/lib/ageStore';
import { forbiddenIn } from '../src/lib/wording';

const RULES = (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/rules.json'), 'utf8')) as { rules: Rule[] }).rules;
const B: ComplexBuildings = {
  complexId: 'kapt:T',
  assetType: 'apartment',
  approvedDate: '1998-03-10',
  approvedYear: 1998,
  approvedRange: ['1998-03-10', '2001-05-20'],
  dateBasis: 'gis_building',
  otherDate: { basis: 'kapt', date: '2000-01-01' },
  buildings: [
    { dongName: '101동', pnu: '1168010600100010000', approvedDate: '1998-03-10', heightM: 45.6, groundFloors: 15, householdCount: null },
    { dongName: '102동', pnu: '1168010600100010000', approvedDate: '2001-05-20', heightM: 0, groundFloors: 20, householdCount: null },
  ],
  source: { asOf: '2026-11-09', operation: ['GIS건물통합정보'] },
};
const ages = computeComplexAges(
  { generated_at: 'x', sources: [{ title: 't', url: 'https://example.org', fetched_at: '2026-11-09' }], as_of: '2026-11-09', register: { status: 'unavailable', reason: null, targetPnus: 0, fetchedPnus: 0 }, counts: {}, complexes: [B] },
  RULES,
);
afterEach(() => cleanup());

describe('P34 E-4 인스펙터 건물 나이', () => {
  it('대표 사용승인일·범위·나이 문장(+ 확인 전)·출처·자료마다 다른 날짜', () => {
    render(<AgeCard building={B} age={ages.byId['kapt:T']} ages={ages} units={undefined} />);
    const card = screen.getByTestId('age-card');
    expect(screen.getByTestId('age-card-date').textContent).toContain('1998.03.10 사용승인');
    expect(screen.getByTestId('age-card-range').textContent).toBe('1998~2001년 사용승인(동마다 다름)');
    const s = screen.getByTestId('age-card-sentence');
    expect(s.getAttribute('data-age')).toBe(ages.byId['kapt:T']!.cls);
    expect(s.textContent).toMatch(/^준공 28년 · /);
    expect(s.textContent).toContain('확인 전');
    expect(screen.getByTestId('age-card-mismatch').textContent).toBe('자료마다 날짜가 달라요: 공동주택 단지 정보 2000-01-01');
    expect(screen.getByTestId('age-card-source').textContent).toBe('출처: GIS건물통합정보(건축물대장 연계) · 기준일 2026-11-09');
    expect(forbiddenIn(card.textContent ?? '')).toEqual([]);
  });
  it('동별 높이·층수 표는 접혀 있고, 0·없음은 —(원자료 값은 그대로)', () => {
    render(<AgeCard building={B} age={ages.byId['kapt:T']} ages={ages} units={undefined} />);
    const d = screen.getByTestId('age-card-dongs') as HTMLDetailsElement;
    expect(d.open).toBe(false);
    const rows = within(d).getAllByRole('row').slice(1).map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent));
    expect(rows).toEqual([
      ['101동', '1998-03-10', '45.6', '15'],
      ['102동', '2001-05-20', '—', '20'],
    ]);
  });
  it('평형 구성: 있으면 "30평대 480세대 · 40평대 120세대", 없으면 대장 받은 뒤 안내', () => {
    const units: ComplexUnits = {
      complexId: 'kapt:T',
      bands: [
        { band: '30', exclusiveM2: [84, 85], supplyM2: [110, 112], units: 480 },
        { band: '40+', exclusiveM2: [120, 135], supplyM2: null, units: 120 },
      ],
      source: { asOf: '2026-11-21' },
    };
    const { unmount } = render(<AgeCard building={B} age={ages.byId['kapt:T']} ages={ages} units={units} />);
    expect(screen.getByTestId('age-card-units').textContent).toBe('30평대 480세대 · 40평대+ 120세대');
    unmount();
    render(<AgeCard building={{ ...B, approvedRange: null, otherDate: null }} age={ages.byId['kapt:T']} ages={ages} units={undefined} />);
    expect(screen.getByTestId('age-card-units').textContent).toBe(UNITS_PENDING_NOTE);
    expect(screen.queryByTestId('age-card-range')).toBeNull();
    expect(screen.queryByTestId('age-card-mismatch')).toBeNull();
  });
  it('날짜가 없으면 사용승인일 자료 없음, 자료가 없으면 칸 없음', () => {
    const none = { ...B, approvedDate: null, approvedYear: null, approvedRange: null, otherDate: null, dateBasis: 'none' as const, buildings: [] };
    const a = computeComplexAges({ generated_at: 'x', sources: [{ title: 't', url: 'https://example.org', fetched_at: 'x' }], as_of: '2026-11-09', register: { status: 'unavailable', reason: null, targetPnus: 0, fetchedPnus: 0 }, counts: {}, complexes: [none] }, RULES);
    const { unmount } = render(<AgeCard building={none} age={a.byId['kapt:T']} ages={a} units={undefined} />);
    expect(screen.getByTestId('age-card-sentence').textContent).toContain('사용승인일 자료가 없어요');
    expect(screen.getByTestId('age-card-date').textContent).toContain('사용승인일 자료 없음');
    unmount();
    const { container } = render(<AgeCard building={undefined} age={undefined} ages={null} units={undefined} />);
    expect(container.textContent).toBe('');
  });
});
