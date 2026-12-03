/**
 * P33 E 생활 인프라 무지개(src/config/infraColors.ts): 목록 순서 = 무지개 순서, 학교 세 줄, 그림 대비 3:1, 목록 색 = 지도 색.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { INK_DARK, contrastRatio, infraRainbow9 } from '../src/config/colors';
import {
  INFRA_GROUPS,
  INFRA_GROUP_COLOR,
  INFRA_GROUP_LABEL,
  INFRA_KEY_GROUP,
  INFRA_ROW_KEYS,
  SCHOOL_LEVEL_KEY,
  infraColorOf,
} from '../src/config/infraColors';
import { CHIPS } from '../src/features/map/infra/icons';
import { SCHOOL_ICON_EXPR } from '../src/features/map/infra/layers';
import { POI_KEYS } from '../src/features/map/infra/poiSelect';
import { ChipSwatch, SchoolLevelRows } from '../src/features/map/panel/InfraRows';

describe('P33 E-1 목록 순서 = 무지개 순서', () => {
  it('줄 11개(학교 셋으로 나눔) → 색 묶음 9개(장보기·병원·약국 묶음), 8~9개 표 그대로', () => {
    expect(INFRA_ROW_KEYS).toEqual([
      'school-elementary', 'school-middle', 'school-high', 'station', 'bus',
      'supermarket', 'convenience', 'medical', 'pharmacy', 'cafe', 'academy',
    ]);
    expect(INFRA_GROUPS).toHaveLength(9);
    INFRA_GROUPS.forEach((g, i) => expect(INFRA_GROUP_COLOR[g].fill, g).toBe(infraRainbow9[i]));
    // 줄 순서대로 색 묶음이 처음 나오는 순서 = 무지개 순서
    const firstSeen = [...new Set(INFRA_ROW_KEYS.map((k) => INFRA_KEY_GROUP[k]))];
    expect(firstSeen).toEqual([...INFRA_GROUPS]);
    expect(INFRA_KEY_GROUP.supermarket).toBe(INFRA_KEY_GROUP.convenience);
    expect(INFRA_KEY_GROUP.medical).toBe(INFRA_KEY_GROUP.pharmacy);
    expect(INFRA_GROUP_LABEL.shop).toBe('장보기(슈퍼마켓·편의점)');
  });
  it('편의시설 분류 순서(레이어 패널)가 무지개 줄 순서와 같다', () => {
    expect(INFRA_ROW_KEYS.filter((k) => (POI_KEYS as readonly string[]).includes(k))).toEqual([...POI_KEYS]);
  });
  it('학교 세 줄: 자료 level로 나누고 나누지 못한 학교 0곳(초 34·중 24·고 21)', () => {
    const fc = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/map/layers/schools.geojson'), 'utf8')) as {
      features: { properties: { level: string } }[];
    };
    const n: Record<string, number> = {};
    for (const f of fc.features) n[f.properties.level] = (n[f.properties.level] ?? 0) + 1;
    expect(n).toEqual({ 초등학교: 34, 중학교: 24, 고등학교: 21 });
    expect(fc.features.filter((f) => !(f.properties.level in SCHOOL_LEVEL_KEY))).toHaveLength(0);
    expect(SCHOOL_ICON_EXPR).toEqual(['match', ['get', 'level'], '초등학교', 'chip-school-elementary', '중학교', 'chip-school-middle', '고등학교', 'chip-school-high', 'chip-school']);
    const { getAllByTestId } = render(<SchoolLevelRows />);
    expect(getAllByTestId('infra-row').map((r) => r.textContent)).toEqual(['초등학교', '중학교', '고등학교']);
  });
});

describe('P33 E-2 모양·대비', () => {
  it('그림과 바탕 대비 3:1 이상, 그림 색은 계획서 표(흰색/검정)와 같다', () => {
    const planInk = ['#ffffff', INK_DARK, INK_DARK, INK_DARK, '#ffffff', INK_DARK, INK_DARK, '#ffffff', '#ffffff'];
    INFRA_GROUPS.forEach((g, i) => {
      const c = INFRA_GROUP_COLOR[g];
      expect(contrastRatio(c.fill, c.ink), g).toBeGreaterThanOrEqual(3);
      expect(c.ink, g).toBe(planInk[i]);
    });
  });
  it('노랑·주황(중·고)은 진한 테두리 1px, 나머지는 흰 테두리', () => {
    expect(INFRA_GROUP_COLOR.middle).toMatchObject({ border: INK_DARK, borderWidth: 1 });
    expect(INFRA_GROUP_COLOR.high).toMatchObject({ border: INK_DARK, borderWidth: 1 });
    expect(INFRA_GROUP_COLOR.academy.border).toBe('#ffffff');
  });
});

describe('P33 E-3 목록 색 = 지도 색', () => {
  it('지도 칩(icons.ts CHIPS)의 바탕·그림 색 = 같은 상수', () => {
    for (const k of INFRA_ROW_KEYS) {
      const chip = CHIPS.find((c) => c.icon === k && c.id === `chip-${k}`);
      expect(chip, k).toBeTruthy();
      expect(chip!.fill, k).toBe(infraColorOf(k)!.fill);
      expect(chip!.ink, k).toBe(infraColorOf(k)!.ink);
    }
    for (const id of ['chip-bus-central', 'chip-bus-route']) expect(CHIPS.find((c) => c.id === id)!.fill).toBe(INFRA_GROUP_COLOR.bus.fill);
  });
  it('레이어 패널 색 칩(ChipSwatch)의 바탕·그림 색 = 지도 칩', () => {
    for (const k of INFRA_ROW_KEYS) {
      const el = render(<ChipSwatch icon={k} />).container.querySelector('[data-chip]')!;
      const chip = CHIPS.find((c) => c.id === `chip-${k}`)!;
      expect(el.getAttribute('data-fill'), k).toBe(chip.fill);
      expect(el.getAttribute('data-ink'), k).toBe(chip.ink);
    }
  });
});
