/**
 * P39 D-1 숫자 일치: 모든 동에서 '동별' 탭 줄 숫자 = 동 배지 숫자 = 그 동 핀 색 개수(+ 위치 없는 단지) = 동 안 목록 개수.
 * 셋 다 selectDongCounts 하나에서 나온다(배지 = dongBadgeView, 핀 = appCxFeatures(같은 신호등 상태), 목록 = DongView 묶음).
 * 실제 자료(시나리오 1 'baseline', 강남구 14개 동)로 본다.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DongTab } from '../src/features/map/panel/DongTab';
import { DashModeContext } from '../src/lib/dashMode';
import { useAppLayer, type AppPoint, type NoLocation } from '../src/features/map/state/appLayer';
import { useFitStore, selectComplexFitMap } from '../src/lib/fitStore';
import { useAgeStore } from '../src/lib/ageStore';
import { selectDongCounts } from '../src/domain/dongCounts';
import { dongBadgeView } from '../src/features/map/map/dongBadges';
import { appCxFeatures } from '../src/features/map/map/fitPins';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { classifyAll, FIT_STATUSES } from '../src/engine/fit';
import { countDataOf, readData } from './helpers/p31Data';
import { installFetch } from './helpers/smokeHarness';
import type { ComplexesFile } from '../src/data/gangnam';

const BJD = readData<{ features: { properties: { bjd_code: string; name: string } }[] }>('map', 'base', 'bjd.geojson');
const DONGS = BJD.features.map((f) => ({ bjd_code: f.properties.bjd_code, name: f.properties.name }));

const s = PRESETS.find((p) => p.id === 'baseline')!.build().sections;
const profile = profileFromSections(s, { now: '2026-11-20T00:00:00.000Z', batchId: 'p39' });
const FIT = classifyAll(profile, countDataOf(s));
const fitMap = selectComplexFitMap({ fit: FIT });
const complexes = readData<ComplexesFile>('gangnam', 'complexes.json').complexes;
const coord = new Map(complexes.map((c) => [c.complex_id, c] as const));
// 지도 점(S13MapPage와 같은 규칙: 상태 = 신호등 결과, 위치가 없으면 위치 없음 목록)
const POINTS: AppPoint[] = [];
const NO_LOC: NoLocation[] = [];
for (const [id, m] of Object.entries(FIT.value.meta)) {
  const c = coord.get(id);
  if (c && c.lat != null && c.lon != null)
    POINTS.push({ complexId: id, assetType: m.assetType, name: m.name, bjd: m.bjd, lon: c.lon, lat: c.lat, coord: 'gis_building', originId: null, status: fitMap[id]!.status, pnu: null });
  else NO_LOC.push({ complexId: id, name: m.name, assetType: m.assetType, bjd: m.bjd });
}

beforeEach(() => {
  installFetch();
  useFitStore.setState({ fit: FIT });
  useAgeStore.setState({ ages: null });
  useAppLayer.setState({ dongs: DONGS, points: POINTS, noLocation: NO_LOC, bjd: null, conditionsFilled: true, hoverDong: null });
});
afterEach(() => cleanup());

const wrap = () =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <DashModeContext.Provider value={true}>
          <DongTab />
        </DashModeContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );

describe('P39 D-1 사이드바 = 배지 = 핀 = 목록(14개 동, 시나리오 1)', () => {
  const counts = selectDongCounts({ fit: FIT.value, ages: {}, mode: 'fit', dongs: DONGS.map((d) => d.bjd_code) });
  it('구 전체 탭 줄 숫자 = 배지 = 핀(+ 위치 없음)', () => {
    wrap();
    const table: string[] = [];
    for (const d of DONGS) {
      const row = screen.getByTestId(`dong-row-${d.bjd_code}`);
      const side = Object.fromEntries([...row.querySelectorAll<HTMLElement>('[data-cat]')].map((e) => [e.dataset.cat, Number(e.dataset.count)]));
      const badge = Object.fromEntries(dongBadgeView(d.bjd_code, d.name, counts.byDong[d.bjd_code], 'fit', true, null).parts.map((p) => [p.cat, p.n]));
      const pins = appCxFeatures(POINTS, d.bjd_code, []).features;
      for (const st of FIT_STATUSES) {
        const pinN = pins.filter((f) => f.properties!.status === st).length + NO_LOC.filter((n) => n.bjd === d.bjd_code && fitMap[n.complexId]!.status === st).length;
        expect(pinN, `${d.name} ${st}`).toBe(counts.byDong[d.bjd_code]![st]);
        if (st === 'green' || st === 'yellow') {
          expect(side[st], `${d.name} 사이드바 ${st}`).toBe(counts.byDong[d.bjd_code]![st]);
          expect(badge[st], `${d.name} 배지 ${st}`).toBe(counts.byDong[d.bjd_code]![st]);
        }
      }
      const c = counts.byDong[d.bjd_code]!;
      table.push(`${d.name} 초록 ${c.green} · 노랑 ${c.yellow} · 빨강 ${c.red} · 회색 ${c.gray}`);
    }
    const t = counts.total;
    console.info(`[P39 7] 시나리오 1 동별\n${table.join('\n')}\n전체 초록 ${t.green} · 노랑 ${t.yellow} · 빨강 ${t.red} · 회색 ${t.gray} = ${t.total}, 동을 알 수 없음 ${counts.unknown.total}`);
  });

  it('동 범위: 색별 묶음 개수 = 그 동 수', () => {
    for (const d of DONGS.slice(0, 4)) {
      useAppLayer.setState({ bjd: d.bjd_code });
      wrap();
      for (const st of FIT_STATUSES) {
        const summary = screen.getByTestId(`dong-group-${st}-summary`).textContent;
        expect(summary, `${d.name} ${st}`).toBe(`${counts.byDong[d.bjd_code]![st]}곳`);
      }
      cleanup();
    }
  });
});
