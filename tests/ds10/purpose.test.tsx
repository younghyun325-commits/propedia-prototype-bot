/**
 * DS10 S9(D537) 목적별 기능: 살펴볼 유형 칩(마스터 줄 판정·그리고·모르는 값 버림) · 경매 링크(공식) ·
 * 상세 "나에게 중요한 것"(해당 규칙만·목적 순서·요약 틀·문장에 숫자 없음·확인 전) · 더 알려 주기(이 기기에만, 판정 그대로).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { MasterRow } from '../../src/data/complexMaster';
import { COURT_AUCTION_URL, filterByTypes, isType, parseTypes, typeCounts } from '../../src/app/v2/list/typeChips';
import { applicableForRow, purposeDetailView } from '../../src/app/v2/list/purposeDetail';
import PurposeBox, { resetPurposeFiles } from '../../src/app/v2/list/PurposeBox';
import { isOfficialUrl } from '../../src/domain/officialUrl';
import { useAnalysisStore } from '../../src/store/analysis';
import { emptyPurposeAnswers } from '../../src/domain/purposeAnswers';
import { plainZoning as Z } from '../../src/copy/plainZoning';

const ROOT = process.cwd();
const pub = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', p.replace(/^\//, '')), 'utf8'));
const master = pub('/data/gangnam/complex-master.json') as { complexes: MasterRow[]; built_at: string };
const rows = new Map(master.complexes.map((r) => [r.cx_id, r]));
const eunma = rows.get('kapt:A13583507')!;
const officetel = master.complexes.find((r) => r.type === 'officetel')!;
const persona = pub('/data/persona-rules.json');
const today = master.built_at.slice(0, 10);

beforeEach(() => {
  useAnalysisStore.setState({ purpose: 'unset', purposeAnswers: emptyPurposeAnswers() });
});
afterEach(() => {
  vi.unstubAllGlobals();
  resetPurposeFiles();
});

describe('DS10 S9 살펴볼 유형 칩', () => {
  it('은마: 허가구역 안·정비구역 안·대단지·역 가까움(362m)·신축 아님', () => {
    expect(isType(eunma, 'outside_permit', today)).toBe(false);
    expect(isType(eunma, 'in_redev', today)).toBe(true);
    expect(isType(eunma, 'large', today)).toBe(true);
    expect(isType(eunma, 'station', today)).toBe(true);
    expect(isType(eunma, 'new_built', today)).toBe(false);
    expect(isType(eunma, 'officetel', today)).toBe(false);
    expect(isType(officetel, 'officetel', today)).toBe(true);
    expect(isType(undefined, 'large', today)).toBe(false);
  });
  it('여러 칩 = 모두 맞는 단지만 · 없으면 그대로 · 모르는 주소 값은 버림 · 개수는 순위가 아닌 수', () => {
    const items = master.complexes.map((r) => ({ cx_id: r.cx_id }));
    const both = filterByTypes(items, rows, ['in_redev', 'large'], today);
    expect(both.length).toBeGreaterThan(0);
    for (const x of both) expect(isType(rows.get(x.cx_id), 'in_redev', today) && isType(rows.get(x.cx_id), 'large', today)).toBe(true);
    expect(filterByTypes(items, rows, [], today)).toHaveLength(items.length);
    expect(parseTypes('large,nope,station')).toEqual(['large', 'station']);
    const c = typeCounts(items, rows, today);
    expect(c.officetel).toBe(master.complexes.filter((r) => r.type === 'officetel').length);
  });
  it('경매 안내는 법원경매정보 첫 화면 공식 주소만', () => {
    expect(isOfficialUrl(COURT_AUCTION_URL)).toBe(true);
    expect(new URL(COURT_AUCTION_URL).pathname).toBe('/');
  });
});

describe('DS10 S9 나에게 중요한 것', () => {
  it('은마 해당 규칙: 토지거래허가·조정·투기과열·정비·조합원 지위·대출·취득세(조건 규칙은 비교 상자 몫이라 없음)', () => {
    const ids = [...applicableForRow(eunma, []).keys()];
    expect(ids).toEqual(expect.arrayContaining(['reg_land_permit', 'reg_adjusted_area', 'reg_speculation_area', 'reg_redevelopment', 'reg_member_transfer', 'loan_limit', 'tax_acquisition_count']));
    expect(ids.some((id) => id === 'price' || id === 'band' || id.startsWith('pref.'))).toBe(false);
  });
  it('목적 순서(persona-rules order) · 문장에 숫자 없음(세율·기간·금액 가림) · 가격 때문에 빠지면 요약 틀 1', () => {
    for (const purpose of ['first_home', 'move_up', 'remote_investor'] as const) {
      const v = purposeDetailView({ purpose, row: eunma, color: 'red', priceFail: true, file: persona, dongNotices: [], use: 'live' });
      const orders = v.items.map((i) => persona.rules.find((r: { id: string }) => r.id === i.id).order[purpose]);
      expect(orders).toEqual([...orders].sort((a: number, b: number) => a - b));
      for (const i of v.items) if (i.myCase) expect(i.myCase).not.toMatch(/\d/);
      expect(v.summary?.id).toBe(1);
    }
  });
  it('아직 안 정함: 요약 없음·문장 없음(규제·대출·세금 규칙만)', () => {
    const v = purposeDetailView({ purpose: 'unset', row: eunma, color: 'green', priceFail: false, file: persona, dongNotices: [], use: 'live' });
    expect(v.summary).toBeNull();
    expect(v.items.every((i) => i.myCase === null)).toBe(true);
  });
});

describe('DS10 S9 상자 화면', () => {
  const stub = () => vi.stubGlobal('fetch', (u: string) => Promise.resolve({ ok: true, json: () => Promise.resolve(u.includes('persona') ? persona : { by_bjd: {}, items: [], documents: [], city_wide: [] }) }));
  it('목적이 없으면 한 줄 안내', async () => {
    stub();
    render(<PurposeBox row={eunma} color="red" priceFail use="live" desktop />);
    await waitFor(() => expect(screen.getByTestId('v2d-mine-unset').textContent).toBe(Z.mine.unset));
  });
  it('목적이 있으면 요약 + 규칙 3개 + 기타 규칙 n개 + 원문 ↗(공식) · 더 알려 주기 답은 store에만', async () => {
    useAnalysisStore.setState({ purpose: 'first_home' });
    stub();
    render(<PurposeBox row={eunma} color="red" priceFail use="live" desktop />);
    await waitFor(() => expect(screen.getByTestId('v2d-mine-summary')).toBeTruthy());
    expect(screen.getByTestId('v2d-mine-rules').querySelectorAll('li')).toHaveLength(3);
    expect(screen.getByTestId('v2d-mine-more').textContent).toContain('기타 규칙');
    for (const a of screen.queryAllByTestId('v2d-mine-official')) expect(isOfficialUrl((a as HTMLAnchorElement).href)).toBe(true);
    fireEvent.click(screen.getByTestId('v2d-mine-ask'));
    fireEvent.click(within(screen.getByTestId('v2d-mine-a-fh_first_purchase-yes')).getByRole('button'));
    expect(useAnalysisStore.getState().purposeAnswers.first_home.fh_first_purchase).toBe('yes');
  });
});
