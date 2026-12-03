/**
 * P39 테스트 공용 가상 자료(동 3개, 단지 이름은 가나다 정렬을 볼 수 있게). 판정 결과는 손으로 정한 값이다(fit.ts를 부르지 않음 —
 * 동별 탭·배지·핀이 같은 결과를 읽는지만 본다). 실제 자료로 세는 검사는 tests/p39-dong-counts.test.ts.
 */
import type { FitAll, FitResult, FitStatus } from '../../src/engine/fit';
import type { AgeClass } from '../../src/engine/age';
import type { AppPoint, NoLocation } from '../../src/features/map/state/appLayer';
import type { ComplexAges } from '../../src/lib/ageStore';
import { useFitStore } from '../../src/lib/fitStore';
import { useAgeStore } from '../../src/lib/ageStore';
import { useAppLayer } from '../../src/features/map/state/appLayer';

export const D = { yeoksam: '1168010100', gaepo: '1168010300', daechi: '1168010600' } as const;
export const DONGS = [
  { bjd_code: D.yeoksam, name: '역삼동' },
  { bjd_code: D.gaepo, name: '개포동' },
  { bjd_code: D.daechi, name: '대치동' },
];

type Row = { id: string; name: string; bjd: string; status: FitStatus; age: AgeClass; located: boolean };
// 역삼: 초록 9(7곳 넘음 → 더 보기) · 노랑 1 · 빨강 1 / 개포: 초록 0 · 노랑 2 · 회색 1 / 대치: 빨강 1(초록·노랑 0 → 모두 접힘)
const ROWS: Row[] = [
  ...['하늘', '가람', '나래', '다솜', '라온', '마루', '바다', '사랑', '아라'].map((n, i) => ({
    id: `kapt:Y${i}`,
    name: `${n}아파트`,
    bjd: D.yeoksam,
    status: 'green' as const,
    age: (i % 2 ? 'young' : 'remodel') as AgeClass,
    located: i !== 8,
  })),
  { id: 'kapt:Y9', name: '역삼노랑', bjd: D.yeoksam, status: 'yellow', age: 'rebuild', located: true },
  { id: 'kapt:Y10', name: '역삼빨강', bjd: D.yeoksam, status: 'red', age: 'unknown', located: true },
  { id: 'kapt:G1', name: '개포B', bjd: D.gaepo, status: 'yellow', age: 'young', located: true },
  { id: 'kapt:G2', name: '개포A', bjd: D.gaepo, status: 'yellow', age: 'rebuild', located: true },
  { id: 'kapt:G3', name: '개포회색', bjd: D.gaepo, status: 'gray', age: 'young', located: false },
  { id: 'kapt:C1', name: '대치빨강', bjd: D.daechi, status: 'red', age: 'rebuild', located: true },
];

const result = (status: FitStatus): FitResult => ({ status, band: '30', items: [], priceBasis: 'maxPrice', priceLimitMan: 150000, perBand: [] }) as unknown as FitResult;

export const FIT: FitAll = {
  byId: Object.fromEntries(ROWS.map((r) => [r.id, result(r.status)])),
  meta: Object.fromEntries(ROWS.map((r) => [r.id, { bjd: r.bjd, assetType: 'apartment' as const, name: r.name }])),
};

export const POINTS: AppPoint[] = ROWS.filter((r) => r.located).map((r, i) => ({
  complexId: r.id,
  assetType: 'apartment',
  name: r.name,
  bjd: r.bjd,
  lon: 127.03 + i * 0.002,
  lat: 37.49 + i * 0.001,
  coord: 'gis_building',
  originId: null,
  status: r.status,
  age: r.age,
  pnu: null,
}));
export const NO_LOCATION: NoLocation[] = ROWS.filter((r) => !r.located).map((r) => ({ complexId: r.id, name: r.name, assetType: 'apartment', bjd: r.bjd }));

export const AGES: ComplexAges = {
  asOf: '2026-11-09',
  thresholds: { remodel: 15, rebuild: 30 } as ComplexAges['thresholds'],
  byId: Object.fromEntries(ROWS.map((r) => [r.id, { cls: r.age, years: null, yearOnly: false }])),
  rules: [],
};

/** 가상 자료를 화면 상태에 넣는다(대시보드 S13MapPage가 하는 일과 같은 자리) */
export function seedP39(o: { filled?: boolean; bjd?: string | null } = {}): void {
  useFitStore.setState({ fit: { value: FIT, trace: { formula: '', rules: [], assumptions: [], warnings: [] } } });
  useAgeStore.setState({ ages: AGES });
  useAppLayer.setState({
    dongs: DONGS,
    points: POINTS,
    noLocation: NO_LOCATION,
    bjd: o.bjd ?? null,
    conditionsFilled: o.filled ?? true,
    hoverDong: null,
    adjacency: {},
  });
}
