/** A07-1 B-1 주소 처리 5가지(순수) + 보기 설정 쿼리 */
import { describe, expect, it } from 'vitest';
import { areaFromQuery, parseComplexQuery, resolveComplex } from '../../../src/app/complex/resolveComplex';
import type { MasterRow } from '../../../src/data/complexMaster';
import { COMPLEX_SAMPLE_ROUTES } from '../../../scripts/review/quickRoutes';
import { SAMPLE_IDS } from './samples';

const row = (cx: string, extra: Partial<MasterRow> = {}) => ({ cx_id: cx, url_id: cx.replace(':', '-'), name: cx, type: 'apt', ...extra }) as MasterRow;
const rows = new Map([row('kapt:A1'), row('kapt:A2', { retired: true }), row('kapt:NEW')].map((r) => [r.cx_id, r]));

describe('A07 표본 4곳 = 화면 검사 주소', () => {
  it('tests/app/complex/samples = scripts/review/quickRoutes COMPLEX_SAMPLE_ROUTES', () => {
    expect([...COMPLEX_SAMPLE_ROUTES]).toEqual(SAMPLE_IDS.map((x) => `/complex/${x}`));
  });
});

describe('A07-1 resolveComplex', () => {
  it('① 형식 오류', () => {
    expect(resolveComplex('../etc', rows, {}).kind).toBe('bad');
    expect(resolveComplex('a/b', rows, {}).kind).toBe('bad');
    expect(resolveComplex('', rows, {}).kind).toBe('bad');
    expect(resolveComplex('<script>', rows, {}).kind).toBe('bad');
  });
  it('② 옛 id → 새 주소(replace 이동)', () => {
    expect(resolveComplex('kapt-OLD', rows, { 'kapt:OLD': 'kapt:NEW' })).toEqual({ kind: 'alias', urlId: 'kapt-NEW' });
    // 별칭 대상이 마스터에 없으면 따라가지 않음 → 없음
    expect(resolveComplex('kapt-OLD', rows, { 'kapt:OLD': 'kapt:GONE' }).kind).toBe('not_found');
  });
  it('③ 없음 · ④ retired · ⑤ 정상(정식 id 콜론 주소도 받음)', () => {
    expect(resolveComplex('kapt-ZZ', rows, {}).kind).toBe('not_found');
    expect(resolveComplex('kapt-A2', rows, null).kind).toBe('retired');
    expect(resolveComplex('kapt-A1', rows, null).kind).toBe('ok');
    expect(resolveComplex('kapt:A1', rows, null).kind).toBe('ok');
  });
  it('쿼리: area(평형대 코드·㎡)·section만, 모르는 값은 버림', () => {
    expect(parseComplexQuery(new URLSearchParams('area=30&section=price'))).toEqual({ area: '30', section: 'price' });
    expect(parseComplexQuery(new URLSearchParams('area=evil&section=x&cash=9'))).toEqual({ area: null, section: null });
    expect(areaFromQuery('84', 'apt', ['20', '30'])).toBe('30');
    expect(areaFromQuery('84', 'apt', ['20'])).toBeNull();
    expect(areaFromQuery('130', 'apt', ['40p'])).toBe('40p');
    expect(areaFromQuery('30', 'apt', ['30'])).toBe('30');
    expect(areaFromQuery('35', 'officetel', ['O2'])).toBe('O2');
  });
});
