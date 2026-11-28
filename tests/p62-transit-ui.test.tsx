/**
 * P62 §2-3 단지 카드 '가까운 역' 한 줄: 머리 = 첫 역 "대치역 · 직선 362m · 걸어서 약 5분(직선 기준)", 펼치면 두 번째 역·노선·고정 설명,
 * 2 km 밖·위치 없음·한 곳만, 7단계 줄이기(거리 숫자 뺌), 카드를 열 때 한 번만 받음.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import TransitSection from '../src/components/transit/TransitSection';
import { transitLoader } from '../src/data/loadTransit';
import { COMPLEX_TRANSIT_URL } from '../src/data/transit';
import { TRANSIT_COPY } from '../src/config/station';
import { forbiddenIn } from '../src/lib/wording';
import { installFetch, requested } from './helpers/smokeHarness';

const EUNMA = 'kapt:A13583507';
const BEYOND = 'kapt:A13519001';
const ONE = 'kapt:A10027985';

beforeEach(() => {
  installFetch();
  transitLoader.reset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P62 가까운 역 한 줄', () => {
  it('은마: 머리 한 줄 · 펼치면 두 역·노선·고정 설명 · 받기 한 번', async () => {
    render(<TransitSection complexId={EUNMA} hasLocation />);
    await waitFor(() => expect(screen.getByTestId('transit-line').dataset.transit).toBe('ok'));
    expect(screen.getByTestId('dash-sec-transit-summary').textContent).toBe('대치역 · 직선 362m · 걸어서 약 5분(직선 기준)');
    // 머리 요약 칸 안에는 요소를 두지 않는다(말줄임으로 잘린 요소가 창 밖으로 재어짐 — P49 규칙)
    expect(screen.getByTestId('dash-sec-transit-summary').children).toHaveLength(0);
    fireEvent.click(screen.getByTestId('dash-sec-transit-head'));
    const items = screen.getAllByTestId('transit-station');
    expect(items.map((i) => i.textContent)).toEqual(['대치역 · 직선 362m · 걸어서 약 5분(직선 기준)노선 3호선', '학여울역 · 직선 465m · 걸어서 약 6분(직선 기준)노선 3호선']);
    expect(screen.getByTestId('transit-note').textContent).toBe('직선 거리로 어림한 시간이에요. 실제 걷는 길은 더 멀 수 있어요.');
    expect(requested.filter((u) => u.includes('complex-transit'))).toEqual([COMPLEX_TRANSIT_URL]);
    expect(forbiddenIn(document.body.textContent ?? '')).toEqual([]);
  });
  it('7단계 줄이기: 머리에서 거리 숫자를 빼고 이름·분만', async () => {
    render(<TransitSection complexId={EUNMA} hasLocation short />);
    await waitFor(() => expect(screen.getByTestId('transit-line').dataset.transit).toBe('ok'));
    expect(screen.getByTestId('dash-sec-transit-summary').textContent).toBe('대치역 · 약 5분(직선)');
  });
  it('2 km 밖 · 한 곳만 · 위치 없음', async () => {
    render(<TransitSection complexId={BEYOND} hasLocation />);
    await waitFor(() => expect(screen.getByTestId('transit-line').dataset.transit).toBe('beyond'));
    expect(screen.getByTestId('transit-line').textContent).toBe(TRANSIT_COPY.beyond);
    cleanup();
    render(<TransitSection complexId={ONE} hasLocation />);
    await waitFor(() => expect(screen.getByTestId('transit-line').dataset.transit).toBe('ok'));
    fireEvent.click(screen.getByTestId('dash-sec-transit-head'));
    expect(screen.getAllByTestId('transit-station')).toHaveLength(1);
    expect(screen.getByTestId('transit-second-beyond').textContent).toBe(TRANSIT_COPY.secondBeyond);
    cleanup();
    render(<TransitSection complexId="kapt:없음" hasLocation={false} />);
    expect(screen.getByTestId('transit-line').textContent).toBe('가까운 역: 위치 확인 전');
  });
});
