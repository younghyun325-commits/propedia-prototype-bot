/**
 * DS10 S5(D532) 레이어 패널·지도 버튼: 묶음 표(모든 레이어 한 번씩) · 지도 설정 저장(깨지면 기본) · 대출 더해 보기를 끄면 대출 없이 쓸 수 있는 돈 ·
 * 색 기준 '건물 나이'(같은 나이 함수) · 준공 연차 글 · 멀리 점은 나이 기준이면 모두 · 범례 상자(색 기준 전환 처음 보임) · 공식 지도는 켜기 전 요청 0.
 */
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_LAYERS, DEFAULT_MAP_PREFS, LIST_LAYERS, WMS_LAYER_IDS, moneyForLoanSwitch, parseMapPrefs } from '../../src/app/v2/list/listV2Model';
import { LAYER_GROUPS } from '../../src/app/v2/list/layerPanel';
import { AGE_COLORS, farFilter, styledPins, type FitPinFeature } from '../../src/app/v2/list/fitMapModel';
import { classOfYears } from '../../src/engine/age';
import FitLegend from '../../src/app/v2/list/FitLegend';
import { plainList as L } from '../../src/copy/plainList';

const feat = (yrs: number, band = '12억대'): FitPinFeature => ({
  type: 'Feature',
  properties: { cx: `c${yrs}`, url: 'u', color: 'green', yrs, band, old: 0, reg: 0, bjd: '1168010100' },
  geometry: { type: 'Point', coordinates: [127.05, 37.5] },
});
const fc = (fs: FitPinFeature[]) => ({ type: 'FeatureCollection' as const, features: fs });

describe('DS10 S5 레이어 패널', () => {
  it('묶음 표에 레이어 버튼이 모두 한 번씩(멀리 보기 스위치는 범례 안)', () => {
    const inGroups = LAYER_GROUPS.flatMap((g) => g.layers);
    // DS12-C C5(D603) 늘 켜진 레이어(단지·단지 경계·개발 계획)는 패널 밖
    expect([...inGroups].sort()).toEqual(LIST_LAYERS.map((l) => l.id).filter((id) => !['complex', 'area', 'redev'].includes(id)).sort());
    expect(new Set(inGroups).size).toBe(inGroups.length);
    for (const id of WMS_LAYER_IDS) expect(DEFAULT_LAYERS[id]).toBe(false);
  });
  it('지도 설정 저장값: 깨지거나 모르는 값이면 기본', () => {
    expect(parseMapPrefs(null)).toEqual(DEFAULT_MAP_PREFS);
    expect(parseMapPrefs('{')).toEqual(DEFAULT_MAP_PREFS);
    expect(parseMapPrefs('{"color":"age","basemap":"moon","loan":false,"ageBadge":true}')).toEqual({ color: 'age', basemap: 'base', loan: false, ageBadge: true, future: false, autoLayers: true, watchOnly: false }); // DS10 S8 future 칸 · S12 자동 레이어·찜만
  });
  it('대출 더해 보기를 끄면 돈 구간 = 대출 없이 쓸 수 있는 돈, 대출을 안 넣었으면 그대로', () => {
    const m = { lowMan: 150000, highMan: 180000, ownMoneyMan: 100000, loan: true, unverified: true };
    expect(moneyForLoanSwitch(m, true)).toBe(m);
    expect(moneyForLoanSwitch(m, false)).toEqual({ ...m, lowMan: 100000, highMan: 100000, loan: false });
    const noLoan = { ...m, loan: false };
    expect(moneyForLoanSwitch(noLoan, false)).toBe(noLoan);
    expect(moneyForLoanSwitch(null, false)).toBeNull();
  });
});

describe('DS10 S5 색 기준·준공 연차', () => {
  const th = { remodel: 15, rebuild: 30 };
  it('조건 비교 + 연차 끔이면 그대로(같은 객체)', () => {
    const x = fc([feat(10)]);
    expect(styledPins(x, 'fit', false, th)).toBe(x);
  });
  it('건물 나이: /pro 나이 함수(classOfYears)와 같은 구분, 날짜 없으면 unknown, 규칙 못 읽었으면 모두 unknown', () => {
    const out = styledPins(fc([feat(5), feat(20), feat(40), feat(-1)]), 'age', false, th);
    expect(out.features.map((f) => f.properties.color)).toEqual([5, 20, 40, null].map((y) => `age-${classOfYears(y, th)}`));
    expect(styledPins(fc([feat(5)]), 'age', false, null).features[0]!.properties.color).toBe('age-unknown');
  });
  it('준공 연차: 가격 글 옆 "n년", 가격이 없으면 "n년"만, 날짜 없으면 그대로', () => {
    const out = styledPins(fc([feat(12), feat(7, ''), feat(-1)]), 'fit', true, th);
    expect(out.features.map((f) => f.properties.band)).toEqual(['12억대 · 12년', '7년', '12억대']);
    expect(out.features[0]!.properties.color).toBe('green');
  });
  it('멀리 점: 나이 기준이면 모든 나이 색', () => {
    expect(farFilter({ farRed: false, farGray: false }, null, true)).toEqual(['in', ['get', 'color'], ['literal', [...AGE_COLORS]]]);
  });
});

describe('DS10 S5 범례 상자', () => {
  it('색 기준 전환 두 개가 처음 보이고, 대출 스위치는 대출을 넣었을 때만', () => {
    const prefs = { ...DEFAULT_MAP_PREFS };
    let got: unknown = null;
    const { rerender } = render(<FitLegend far={{ farRed: false, farGray: false }} blueOn prefs={prefs} onPrefs={(p) => (got = p)} />);
    expect(screen.getByTestId('v2l-colormode-fit').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('v2l-colormode-age'));
    expect(got).toEqual({ color: 'age' });
    expect(screen.queryByTestId('v2l-sw-loan')).toBeNull();
    rerender(<FitLegend far={{ farRed: false, farGray: false }} blueOn prefs={prefs} onPrefs={(p) => (got = p)} loanAvailable />);
    fireEvent.click(screen.getByTestId('v2l-sw-loan'));
    expect(got).toEqual({ loan: false });
    expect(screen.getByText(L.loanSwitchNote)).toBeTruthy();
  });
  it('건물 나이 기준: 나이 줄(규칙을 못 읽었으면 날짜 없음 한 줄) + 확인 전 안내', () => {
    render(<FitLegend far={{ farRed: false, farGray: false }} blueOn={false} prefs={{ ...DEFAULT_MAP_PREFS, color: 'age' }} onPrefs={() => undefined} ageReady />);
    expect(screen.getByTestId('v2l-age-rows').querySelectorAll('li')).toHaveLength(4);
    expect(screen.getByText(L.ageRuleNote)).toBeTruthy();
  });
});
