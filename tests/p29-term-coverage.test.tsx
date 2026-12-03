/**
 * P29 E 첫 등장 규칙: S01~S17(지도 S13은 기본 상태 — 왼쪽 패널·인스펙터 포함, 단지를 고른 상태)에서 사전 용어가 처음 나오는 자리가
 * <Term>(점선 밑줄 + ?) 안인지 본다. 시나리오 1(기준) 상태. 예외는 src/config/termExceptions.ts(이유와 함께) 한 곳.
 * 실패하면 화면·용어·위치(요소 경로)·앞뒤 글을 출력한다. 범위는 화면 본문과 요약 패널(사이드바·상단 바는 모든 화면에 같은 껍데기라 밖).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, waitFor } from '@testing-library/react';
import { FLOW_ORDER, installFetch, renderReady } from './helpers/smokeHarness';
import { coverageRoots, scanTermCoverage } from './helpers/termCoverage';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { presetById } from '../src/dev/presets';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function s13Search(): string {
  const fav = presetById('baseline').build().favorites.find((x) => x.kind === 'complex');
  return fav ? `?bjd=${fav.bjd_code}&sel=${encodeURIComponent(`cx:${fav.id}`)}` : '';
}

describe('P29 E 사전 용어 첫 등장은 <Term> 안', () => {
  for (const id of FLOW_ORDER) {
    it(`${id}`, async () => {
      await renderReady('baseline', id, undefined, id === 'S13' ? s13Search() : '');
      // 지도: 고른 단지의 인스펙터 카드(이 앱 단지 카드)까지 그려진 기본 상태
      if (id === 'S13')
        await waitFor(
          () => {
            expect(document.querySelector('[data-testid="app-card-body"]')).not.toBeNull();
            expect(document.querySelector('[data-testid="apartment-view"]')).not.toBeNull();
          },
          { timeout: 20_000 },
        );
      await new Promise((r) => setTimeout(r, 300));
      const { misses } = scanTermCoverage(coverageRoots());
      expect(misses.map((m) => `${id} · ${m.text}(${m.id}) · ${m.where} · …${m.context}…`)).toEqual([]);
    });
  }
});
