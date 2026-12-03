/**
 * P32 F 3D용 선택자 selectComplexFitMap: classifyAll 결과를 그대로(다시 계산하지 않음, 같은 입력이면 같은 객체),
 * S13 지도 핀 색과 모든 단지에서 같다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, waitFor } from '@testing-library/react';
import { installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { publishFit, selectComplexFitMap, useFitStore } from '../src/lib/fitStore';
import { classifyAll } from '../src/engine/fit';
import { profileFromSections } from '../src/engine/conditions/profile';
import { PRESETS } from '../src/dev/presets';
import { countDataOf } from './helpers/p31Data';

vi.mock('../src/features/map/map/MapView', () => ({
  default: () => <div data-testid="map-mock" />,
}));

beforeEach(() => {
  installFetch();
  useFitStore.setState({ fit: null });
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], conditionBar: null });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P32 selectComplexFitMap', () => {
  it('classifyAll 결과를 그대로 옮기고, 같은 결과면 같은 객체', () => {
    const s = PRESETS[0]!.build().sections;
    const a = classifyAll(
      profileFromSections(s, { now: '2026-11-20T00:00:00.000Z', batchId: 'm' }),
      countDataOf(s),
    );
    publishFit(a);
    const m = selectComplexFitMap(useFitStore.getState());
    expect(Object.keys(m).length).toBe(Object.keys(a.value.byId).length);
    for (const [id, r] of Object.entries(a.value.byId))
      expect(m[id]).toEqual({ status: r.status, band: r.band });
    expect(selectComplexFitMap(useFitStore.getState())).toBe(m);
    expect(selectComplexFitMap({ fit: null })).toEqual({});
  });

  for (const id of ['baseline', 'officetel_wolse'] as const)
    it(`${id}: S13 지도 핀 색 = 선택자(모든 단지)`, async () => {
      await renderReady(id, 'S13');
      await waitFor(
        () => {
          expect(useFitStore.getState().fit).not.toBeNull();
          expect(useAppLayer.getState().points.length).toBeGreaterThan(0);
          const m = selectComplexFitMap(useFitStore.getState());
          for (const p of useAppLayer.getState().points)
            expect([p.complexId, p.status]).toEqual([
              p.complexId,
              m[p.complexId]?.status ?? 'gray',
            ]);
        },
        { timeout: 30000 },
      );
      const m = selectComplexFitMap(useFitStore.getState());
      const pts = useAppLayer.getState().points;
      expect(pts.filter((p) => m[p.complexId]).length).toBeGreaterThan(pts.length * 0.8);
    }, 120_000);
});
