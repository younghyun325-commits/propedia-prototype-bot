/**
 * A07b B-1·B-2 상세 교통 "2km 안 역 n곳"(사실 transit.stations.r2km — 이름·노선·직선거리, 0곳 문장) + '가장 가까운 역' 한 줄(기존 값) ·
 * 위치 섹션 로드뷰 링크(점이 있을 때만, 카카오맵 주소 형식, 새 창 noopener).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { openList, seed } from '../listup/listHarness';
import { TransitCommuteSection } from '../../../src/app/complex/sections/InfoSections';
import { COMPLEX_COPY as C } from '../../../src/app/complex/complexCopy';
import { KAKAO_ROADVIEW_BASE, roadviewUrl } from '../../../src/app/complex/roadview';
import { loadListupData } from '../../../scripts/listup/loadData';
import type { Fact } from '../../../src/engine/facts/types';
import { SAMPLE } from './samples';

vi.setConfig({ testTimeout: 60_000 });
afterEach(() => cleanup());
const ROOT = path.resolve(__dirname, '..', '..', '..');
const data = loadListupData(ROOT);
const rowOf = (u: string) => data.master.complexes.find((r) => r.url_id === u)!;
const factsOf = (u: string) => (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts', `${u}.json`), 'utf8')) as { facts: Fact[] }).facts;
const f = (id: string, value: Fact['value']): Fact => ({ id, value, unit: '', source: 's', as_of: '2026-12-01', status: value === null ? 'unknown' : 'ok' });

describe('A07b 2km 안 역', () => {
  it('은마: 가장 가까운 역 한 줄(기존 값) + 2km 안 역 목록(노선 · 직선거리, 최대 6곳)', () => {
    const facts = factsOf(SAMPLE.eunma);
    render(
      <MemoryRouter>
        <TransitCommuteSection row={rowOf(SAMPLE.eunma)} facts={facts} hub={null} hubFile={null} />
      </MemoryRouter>,
    );
    const nearest = facts.find((x) => x.id === 'transit.station.nearest')!.value as string;
    expect(screen.getByTestId('transit-nearest').textContent).toContain(`${nearest}역`);
    const items = within(screen.getByTestId('transit-stations')).getAllByRole('listitem');
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThanOrEqual(6); // DS5-3 D485 최대 6곳
    expect(items[0]!.textContent).toMatch(/^대치역\(3호선\) · 직선거리 362m$/);
    expect(screen.getByText(C.transitStations(items.length))).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/걸어서|도보/);
  });
  it('0곳이면 "2km 안에 역이 없어요", 자료 없음이면 확인 불가', () => {
    const row = rowOf(SAMPLE.eunma);
    const { unmount } = render(
      <MemoryRouter>
        <TransitCommuteSection row={row} facts={[f('transit.stations.r2km', [])]} hub={null} hubFile={null} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('transit-stations-none').textContent).toBe(C.transitNone2km);
    unmount();
    render(
      <MemoryRouter>
        <TransitCommuteSection row={row} facts={[f('transit.stations.r2km', null)]} hub={null} hubFile={null} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('transit-stations-unknown')).toBeTruthy();
  });
});

describe('A07b 로드뷰 링크', () => {
  it('주소 형식 = 카카오맵 로드뷰(위도,경도), 점이 없으면 null', () => {
    expect(roadviewUrl({ lat: 37.4995, lng: 127.0637 })).toBe(`${KAKAO_ROADVIEW_BASE}37.4995,127.0637`);
    expect(KAKAO_ROADVIEW_BASE).toBe('https://map.kakao.com/link/roadview/');
    expect(roadviewUrl(null)).toBeNull();
    expect(roadviewUrl({ lat: Number.NaN, lng: 127 })).toBeNull();
  });
  it('상세 위치 섹션: 점이 있으면 새 창 링크(noopener noreferrer)', async () => {
    seed('N2c');
    openList(`/complex/${SAMPLE.eunma}`);
    const a = await screen.findByTestId('roadview-link', {}, { timeout: 20_000 });
    const c = rowOf(SAMPLE.eunma).center!;
    expect(a.getAttribute('href')).toBe(`${KAKAO_ROADVIEW_BASE}${c.lat},${c.lng}`);
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a.textContent).toBe(C.roadview);
  });
  it('점이 없는 단지는 링크를 숨김', async () => {
    const none = data.master.complexes.find((r) => !r.center && !r.retired)!;
    seed('N2c');
    openList(`/complex/${none.url_id}`);
    await screen.findByTestId('location-placeholder', {}, { timeout: 20_000 });
    expect(screen.queryByTestId('roadview-link')).toBeNull();
  });
});
