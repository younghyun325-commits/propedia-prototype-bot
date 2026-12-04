/**
 * DS9 R1 새 지도 색·멀리 보기 규칙(src/app/v2/list/fitMapModel.ts)과 지도 코드에 옛 핀·묶음이 남지 않았는지.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bandImageId, bandOf, dongBoxes, farFilter, farVisible, FIT_HEX, fitPinFeatures, priceBandText, type FitPinFeature } from '../../src/app/v2/list/fitMapModel';
import { fitStatus } from '../../src/config/colors';
import { toFitColor } from '../../src/engine/listup/color';
import { listupRun } from '../../src/engine/listup/run';
import { loadListupData } from '../../scripts/listup/loadData';
import { listupPresets } from '../../scripts/listup/presets';
import { hasPermit } from '../../src/app/v2/list/listV2Model';
import { ROOT, TODAY } from '../listup/helpers';

const feat = (color: FitPinFeature['properties']['color'], bjd = '1168010100', xy: [number, number] = [127.05, 37.5]): FitPinFeature => ({
  type: 'Feature',
  properties: { cx: `c-${color}-${xy[0]}`, url: 'u', color, yrs: -1, band: '', old: 0, reg: 0, bjd },
  geometry: { type: 'Point', coordinates: xy },
});

describe('DS9 R1 가격대 글', () => {
  it('10억 이상은 n억대, 10억 미만은 소수 1자리, 없으면 빈 글', () => {
    expect(priceBandText(123000)).toBe('12억대');
    expect(priceBandText(100000)).toBe('10억대');
    expect(priceBandText(250000)).toBe('25억대');
    expect(priceBandText(95000)).toBe('9.5억');
    expect(priceBandText(99999)).toBe('9.9억');
    expect(priceBandText(8000)).toBe('0.8억');
    expect(priceBandText(0)).toBe('');
  });
  it('최근 1년 거래가 없으면 1~3년 전 거래로 정하고 연한 글씨 표시(old 1), 거래가 없으면 글 없음', () => {
    const base = { summary: { trade_recent: null, trade_last: null } } as never;
    expect(bandOf(base)).toEqual({ band: '', old: 0 });
    const recent = { summary: { trade_recent: { '30': { d: '2026-10-01', p: 123000, m2: 84, n: 3 } }, trade_last: null } } as never;
    expect(bandOf(recent)).toEqual({ band: '12억대', old: 0 });
    const last = { summary: { trade_recent: null, trade_last: { '30': { d: '2024-05-01', p: 95000, m2: 84, y: 2 } } } } as never;
    expect(bandOf(last)).toEqual({ band: '9.5억', old: 1 });
  });
});

describe('DS9 R1 멀리 보기(줌 15 미만)', () => {
  const off = { farRed: false, farGray: false };
  it('초록·파랑만 늘 보이고 빨강·노랑·회색은 안 보임', () => {
    expect(['green', 'blue', 'yellow', 'red', 'gray'].map((c) => farVisible(c as never, off, false))).toEqual([true, true, false, false, false]);
  });
  it('예외 — 고른 단지는 색과 상관없이 보임', () => {
    expect(farVisible('yellow', off, true)).toBe(true);
    expect(farVisible('red', off, true)).toBe(true);
  });
  it('범례 스위치: 안 맞는(빨강)·판단 못 한(회색)만 켬, 노랑은 스위치로도 안 켜짐', () => {
    expect(farVisible('red', { farRed: true, farGray: false }, false)).toBe(true);
    expect(farVisible('gray', { farRed: false, farGray: true }, false)).toBe(true);
    expect(farVisible('yellow', { farRed: true, farGray: true }, false)).toBe(false);
  });
  it('지도 필터 식이 같은 규칙(고른 단지는 any로 더함)', () => {
    expect(JSON.stringify(farFilter(off, null))).toBe(JSON.stringify(['in', ['get', 'color'], ['literal', ['green', 'blue']]]));
    expect(JSON.stringify(farFilter({ farRed: true, farGray: true }, 'X'))).toContain('"red","gray"');
    expect(farFilter(off, 'X')[0]).toBe('any');
  });
  it('동 유리 상자: 초록·파랑·노랑 셈, 셋 다 0이면 없음, 대출 더해 보기를 끄면 파랑 칸을 세지 않음', () => {
    const fs1 = [feat('green', 'A'), feat('blue', 'A', [127.06, 37.5]), feat('yellow', 'A', [127.07, 37.5]), feat('red', 'B'), feat('gray', 'B')];
    expect(dongBoxes(fs1, true)).toMatchObject([{ bjd: 'A', green: 1, blue: 1, yellow: 1 }]);
    expect(dongBoxes(fs1, false)).toMatchObject([{ bjd: 'A', green: 1, blue: 0, yellow: 1 }]);
    expect(dongBoxes([feat('red', 'B')], true)).toEqual([]);
  });
});

describe('DS9 R1 색은 한 함수(toFitColor) — 지도 점 = 카드 점', () => {
  const data = loadListupData(ROOT);
  const rows = new Map(data.master.complexes.map((r) => [r.cx_id, r]));
  for (const p of listupPresets(ROOT).filter((x) => /c$/.test(x.id))) {
    it(`${p.id}: 강남구 전체(남은 단지 + 빠진 단지) 점 색이 toFitColor와 같고, 색 값은 /pro 신호등 상수`, () => {
      const r = listupRun(p.profile, data, { today: TODAY });
      const fc = fitPinFeatures(r.items, r.excluded, rows, p.profile.money, hasPermit);
      const want = new Map([...r.items, ...r.excluded].map((x) => [x.cx_id, toFitColor(x, p.profile.money)]));
      const bad = fc.features.filter((f) => f.properties.color !== want.get(f.properties.cx)).map((f) => f.properties.cx);
      expect(bad).toEqual([]);
      // 위치 있는 단지 모두 점(위치 없는 단지만 빠짐)
      const withLoc = [...r.items, ...r.excluded].filter((x) => rows.get(x.cx_id)?.center).length;
      expect(fc.features.length).toBe(withLoc);
    });
  }
  it('색 값 = /pro 신호등(config/colors fitStatus)', () => {
    expect(FIT_HEX).toEqual({ green: fitStatus.match.fill, blue: fitStatus.blue.fill, yellow: fitStatus.check.fill, red: fitStatus.outside.fill, gray: fitStatus.noData.fill });
  });
});

describe('DS9 R1 지도 코드', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/app/v2/list/ListMap.tsx'), 'utf8');
  it('옛 가격 상자 핀·묶음(cluster) 레이어가 없다 — 가까이는 경계 + 같은 색 가격 글씨', () => {
    expect(src).not.toMatch(/cluster: true/);
    expect(src).not.toMatch(/createPricePinElement/);
    expect(src).not.toMatch(/id: 'pins'/);
    expect(src).toMatch(/id: 'band-lbl'/);
    expect(src).toMatch(/id: 'far-dot'/);
    expect(src).toMatch(/id: 'dong-box'/);
    expect(src).toMatch(/'fit-pat-'/);
  });
  it('범례는 접힌 채 시작(details), 스위치 두 개는 버튼이 아니라 체크 상자(레이어 저장값과 같은 칸), 기본 끔', () => {
    const lg = fs.readFileSync(path.join(ROOT, 'src/app/v2/list/FitLegend.tsx'), 'utf8');
    expect(lg).toMatch(/<details data-testid="v2l-fitlg"/); // DS10 S5: 색 기준 전환이 상자 맨 위에 보이고 범례는 그 아래 접힘
    expect(lg).not.toMatch(/<details[^>]*\bopen\b/);
    expect(lg).toMatch(/type="checkbox" role="switch"/);
    // DS10 S5: 버튼은 색 기준 전환(radio) — 스위치는 체크 상자 그대로. DS10 S7(D535): 2D·3D도 radio, 그 밖 버튼은 "북쪽 위로" 하나
    expect(lg.match(/<button[^>]*>/g)?.every((b) => b.includes('role="radio"') || b.includes('data-testid="v2l-north"'))).toBe(true);
    // DS10 S11(D540) 빨간 테두리 범례도 이 상자 안(reg)
    expect(src).toMatch(/<FitLegend reg=\{!!layers\.reg\} far=\{far\}/);
  });
  it('규제 레이어를 켜면 허가 대상 단지 가격 글씨에 빨간 테두리(그림 이름 마지막 칸), 끄면 없음', () => {
    const p = { band: '12억대', color: 'green' as const, old: 0 as const, reg: 1 as const };
    expect(bandImageId(p, true)).toBe('band|12억대|green|0|1');
    expect(bandImageId(p, false)).toBe('band|12억대|green|0|0');
    expect(src).toMatch(/\[layers\.reg, ready\]/);
  });
  it('가격 글씨는 겹치면 숨기고(allow-overlap false) 고른 단지는 늘(band-sel allow-overlap true)', () => {
    expect(src).toMatch(/id: 'band-lbl'[^\n]*'icon-allow-overlap': false/);
    expect(src).toMatch(/id: 'band-sel'[^\n]*'icon-allow-overlap': true/);
  });
});
