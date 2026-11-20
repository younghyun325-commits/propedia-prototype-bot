/**
 * P30 D-3 조정대상지역 범위 문구가 상단 칩·고시 탭 항목·필지 패널·인스펙터·S12에서 모두 같다(regulationText 한 곳).
 * 화면 글 어디에도 "21개 구"가 범위 자세히 문장 밖에서 따로 나오지 않는다(자료 파일 원래 문구가 남지 않음).
 * 필지 패널은 은마(1168010600103160000) 토지이용계획 지정이 있는 조회 결과를 store에 넣어 그린다(서버 호출 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { composeParcelAt, type ParcelContext, type ServerParcel } from '../src/features/map/parcel/compose';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const ROOT = path.resolve(__dirname, '..');
const ctx = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'map', 'parcel-context.json'), 'utf8')) as ParcelContext;
const SCOPE = '서울 25개 구 전체';
const DETAIL = '강남·서초·송파·용산 4개 구는 그 전부터 지정, 나머지 21개 구는 2025-10-16 새로 지정';
const EUNMA = '1168010600103160000';

beforeEach(() => {
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function eunmaParcel() {
  const s: ServerParcel = {
    status: 'ok',
    message: null,
    pnu: EUNMA,
    jibun_address: '서울특별시 강남구 대치동 316',
    boundary: null,
    centroid: { lat: 37.4995, lon: 127.0628, source: 'test' },
    land: {
      status: 'ok',
      jimok: '대',
      area_m2: 1000,
      land_use_zone: '제3종일반주거지역',
      land_use_zone2: null,
      zones: [{ name: '토지거래계약에관한허가구역', relation: '포함' }],
      official_price: null,
      use_situation: '아파트',
      source: '브이월드',
      note: null,
    },
    as_of: '2026-11-20',
    source: 'test',
  };
  return composeParcelAt(s, ctx, [], null);
}

/** 화면 글에서 범위 자세히 문장(scope-detail)을 뺀 글 */
function textOutsideDetail(): string {
  const clone = document.body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[data-testid="regulation-scope-detail"]').forEach((e) => e.remove());
  return clone.textContent ?? '';
}

const scopeOf = (root: Element | null, reg = 'adjusted-area') =>
  root?.querySelector(`[data-regulation="${reg}"] [data-testid="regulation-scope"], [data-regulation="${reg}"][data-testid="regulation-chip"] [data-testid="regulation-scope"]`)?.textContent ?? null;

describe('P30 D-3 조정대상지역 범위 문구 일치', () => {
  it('S13: 상단 칩 = 고시 탭 항목 = 고시 피드 = 인스펙터 = 필지 패널', async () => {
    await renderReady('baseline', 'S13', undefined, '?bjd=1168010600');
    const chips = await screen.findByTestId('regulation-chips', {}, { timeout: 15_000 });
    await waitFor(() => expect(chips.querySelectorAll('[data-testid="regulation-chip"]').length).toBe(3), { timeout: 10_000 });
    const chip = chips.querySelector('[data-regulation="adjusted-area"]')!;
    expect(chip.querySelector('[data-testid="regulation-scope"]')!.textContent).toBe(SCOPE);

    // 고시 탭(목록 + 피드)
    fireEvent.click(screen.getByTestId('left-tab-notices'));
    const list = await screen.findByTestId('notice-list');
    await waitFor(() => expect(list.querySelectorAll('[data-testid="regulation-summary"]').length).toBe(3), { timeout: 10_000 });
    expect(scopeOf(list)).toBe(SCOPE);
    const feed = await screen.findByTestId('feed', {}, { timeout: 10_000 });
    await waitFor(() => expect(scopeOf(feed)).toBe(SCOPE));

    // 인스펙터
    act(() => fireEvent.click(chip));
    const info = await screen.findByTestId('regulation-info', {}, { timeout: 10_000 });
    expect(within(info).getByTestId('regulation-scope').textContent).toBe(SCOPE);
    expect(within(info).getByTestId('regulation-scope-detail').textContent).toBe(DETAIL);
    expect(textOutsideDetail()).not.toMatch(/21개 구/);

    // 필지 패널('서울 전역' 층)
    act(() => {
      useMapStore.getState().select(null);
      useMapStore.setState({ parcel: { status: 'done', reqId: 99, data: eunmaParcel(), fit: false } });
    });
    const card = await screen.findByTestId('parcel-card-body', {}, { timeout: 10_000 });
    fireEvent.click(within(card).getByTestId('parcel-layer-city'));
    const items = await within(card).findByTestId('parcel-layer-items');
    await waitFor(() => expect(scopeOf(items)).toBe(SCOPE));
    // 필지 패널 토지거래허가 줄(F-3): 은마는 아파트 단지 → 적용
    await waitFor(() => expect(within(card).getByTestId('land-permit-status').getAttribute('data-status')).toBe('applies'), { timeout: 10_000 });
    expect(textOutsideDetail()).not.toMatch(/21개 구/);
  }, 60_000);

  it('S12: 서울 전역 고시 목록의 조정대상지역도 같은 범위 문구, "21개 구 신규" 제목이 없다', async () => {
    await renderReady('baseline', 'S12');
    const wide = await screen.findByTestId('area-wide', {}, { timeout: 15_000 });
    const sum = wide.querySelector('summary');
    if (sum) fireEvent.click(sum);
    await waitFor(() => expect(scopeOf(wide)).toBe(SCOPE), { timeout: 10_000 });
    expect(wide.textContent).not.toMatch(/21개 구/);
    expect(textOutsideDetail()).not.toMatch(/21개 구/);
  }, 60_000);
});
