/**
 * P35 E-1 건물 정보 카드: 높이 근거 4종 문구, 층수로 추정한 높이의 층고 "확인 전" 배지(규칙에서 읽음), 단지 건물은 인스펙터.
 * E-2 범례 '3D 건물' 줄(3D일 때만, 견본 색 = 지도 상수).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import type { Rule } from '../src/data/types';
import { buildingClickAction, buildingPopupText, FLOOR_HEIGHT_RULE, NO_HEIGHT_TEXT, popupPosition } from '../src/features/map/three/popup';
import { setRuleSpy, type RuleUse } from '../src/engine/ruleSpy';
import { building3d } from '../src/config/colors';

const RULES = (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/rules.json'), 'utf8')) as { rules: Rule[] }).rules;
const ASOF = '2026-11-09';

vi.mock('../src/data/loadRules', () => ({
  useRules: () => ({ status: 'ready', data: { rules: RULES }, error: null }),
}));

afterEach(() => cleanup());

describe('P35 E-1 문구(높이 근거 4종)', () => {
  it('register: 높이·층·근거 건축물대장(기준일)', () => {
    expect(buildingPopupText({ height_basis: 'register', h: 45.5, floors: 15 }, RULES, ASOF).text).toBe('높이 45.5 m · 지상 15층 · 근거: 건축물대장(2026-11-09)');
  });
  it('gis: 근거 GIS건물통합정보(기준일)', () => {
    expect(buildingPopupText({ height_basis: 'gis', h: 25, floors: 7 }, RULES, ASOF).text).toBe('높이 25 m · 지상 7층 · 근거: GIS건물통합정보(2026-11-09)');
  });
  it('floors: "높이 약 n m · 층수로 추정한 높이(층고 n m)" + 층고 규칙(확인 전) — 숫자는 규칙에서', () => {
    const rule = RULES.find((r) => r.rule_key === FLOOR_HEIGHT_RULE)!;
    const m = (rule.value as { m: number }).m;
    const t = buildingPopupText({ height_basis: 'floors', h: 30, floors: 10 }, RULES, ASOF);
    expect(t.text).toBe(`높이 약 30 m · 지상 10층 · 층수로 추정한 높이(층고 ${m}m)`);
    expect(t.rules).toEqual([{ rule_key: FLOOR_HEIGHT_RULE, verified: rule.verified, value_null: false }]);
    expect(rule.verified).toBe(false);
  });
  it('floors: 규칙 사용을 기록한다(rule-badges 감사)', () => {
    const seen: RuleUse[] = [];
    setRuleSpy((u) => seen.push(u));
    buildingPopupText({ height_basis: 'floors', h: 30, floors: 10 }, RULES, ASOF);
    setRuleSpy(null);
    expect(seen.map((u) => u.rule_key)).toContain(FLOOR_HEIGHT_RULE);
  });
  it('none: "높이 자료가 없어요"(높이를 지어내지 않음)', () => {
    expect(buildingPopupText({ height_basis: 'none', floors: 3 }, RULES, ASOF)).toEqual({ text: NO_HEIGHT_TEXT, rules: [] });
  });
  it('카드: floors면 같은 카드에 "확인 전" 배지, gis면 배지 없음, axe 0', async () => {
    const { BuildingPopup } = await import('../src/features/map/three/Buildings3D');
    const { container, rerender } = render(
      <BuildingPopup popup={{ x: 10, y: 10, props: { id: 'g1', pnu: '1168010100100010000', height_basis: 'floors', h: 30, floors: 10 } }} asOf={ASOF} onClose={() => {}} />,
    );
    const card = screen.getByTestId('building-popup');
    expect(card).toHaveAttribute('data-basis', 'floors');
    expect(card.querySelector('[data-rule-mark="unverified"]')).not.toBeNull();
    expect(screen.getByTestId('building-popup-rule-mark')).toHaveAttribute('data-calc-rules', FLOOR_HEIGHT_RULE);
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
    rerender(<BuildingPopup popup={{ x: 10, y: 10, props: { id: 'g2', pnu: '1168010100100010000', height_basis: 'gis', h: 25, floors: 7 } }} asOf={ASOF} onClose={() => {}} />);
    expect(screen.getByTestId('building-popup').querySelector('[data-rule-mark]')).toBeNull();
  });
});

describe('P35 E-1 카드 자리', () => {
  const area = { w: 1000, h: 700, insets: { top: 100, right: 50, bottom: 40, left: 300 } };
  it('누른 점 오른쪽 아래, 오른쪽·아래가 모자라면 왼쪽·위, 패널 여백 안으로', () => {
    expect(popupPosition({ x: 400, y: 200 }, area)).toEqual({ left: 410, top: 210 });
    expect(popupPosition({ x: 900, y: 650 }, area)).toEqual({ left: 570, top: 550 });
    expect(popupPosition({ x: 310, y: 105 }, area)).toEqual({ left: 320, top: 115 });
    // 영역을 모르면 누른 점 옆
    expect(popupPosition({ x: 5, y: 6 })).toEqual({ left: 15, top: 16 });
  });
  it('MapView: 카드는 범례·버튼 다음에 그린다(위에 보이게)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/MapView.tsx'), 'utf8');
    expect(src.indexOf('<BuildingPopup')).toBeGreaterThan(src.indexOf('<MapControls'));
    expect(src.indexOf('<BuildingPopup')).toBeGreaterThan(src.indexOf('<FitLegend'));
  });
});

describe('P35 E-1 단지 건물 → 인스펙터', () => {
  const points = [{ complexId: 'kapt:A1', name: '가' }];
  it('단지 점이 있는 단지 건물이면 인스펙터, 그 밖(단지 아님·점 없는 단지)은 작은 카드', () => {
    expect(buildingClickAction({ complex_id: 'kapt:A1' }, points)).toEqual({ type: 'inspector', point: points[0] });
    expect(buildingClickAction({}, points)).toEqual({ type: 'popup' });
    expect(buildingClickAction({ complex_id: 'kapt:ZZ' }, points)).toEqual({ type: 'popup' });
  });
  it('MapView: 핀·도형을 누르지 않았고 3D일 때만 건물을 찾는다', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/MapView.tsx'), 'utf8');
    expect(src).toMatch(/if \(!targets\.length && active3dRef\.current && map\)/);
    expect(src).toMatch(/act\.type === 'inspector'\) useMapStore\.getState\(\)\.select\(selectionFor\(act\.point\)\)/);
  });
});

describe('P35 E-2 범례 3D 건물 줄', () => {
  it('일반 건물·단지 건물(지금 색 기준)·높이 자료 없음, 안내 문장, 견본 = 지도 상수', async () => {
    const { Legend3DRow } = await import('../src/features/map/three/Buildings3D');
    const { container } = render(<Legend3DRow />);
    expect(screen.getByTestId('legend-3d-existing')).toHaveAttribute('data-fill', building3d.base.fill);
    expect(screen.getByTestId('legend-3d-flat')).toHaveAttribute('data-fill', building3d.base.fill);
    expect(screen.getByTestId('legend-3d-complex')).toHaveTextContent('단지 건물(조건 비교 색)');
    expect(screen.getByTestId('legend-3d-note')).toHaveTextContent('단지가 아닌 곳에는 철거된 옛 건물이 남아 있을 수 있어요.');
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });
  it('3D일 때만 범례에 넣는다(MapView)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/MapView.tsx'), 'utf8');
    expect(src).toMatch(/\{active3d && \(\s*<Suspense fallback=\{null\}>\s*<Legend3DRow \/>/);
  });
});
