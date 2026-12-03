/**
 * P57 5-4 평형 줄 [평면도]: 그 단지·면적(±0.5㎡)에 기록이 있을 때만 줄 끝에 버튼, 누르면 그 자리 아래 출처 카드, 기록이 없으면 버튼 없음(빈 버튼 금지).
 * 테스트용 가짜 기록은 이 파일 안에서만(평면도 결과 JSON 응답만 바꿔치기).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import AreaInfoBody from '../src/components/area/AreaInfoBody';
import { floorplansLoader, FLOORPLANS_URL } from '../src/data/loadFloorplans';
import { resetComplexAreasCache } from '../src/data/loadComplexAreas';
import { installFetch, overrideBody } from './helpers/smokeHarness';

const EUNMA = 'kapt:A13583507';
const FAKE = {
  source: 'data-src/manual/floorplans.yaml',
  version: 1,
  complexes: {
    [EUNMA]: [{ exclusive_m2: 84.5, source_org: '검사용 기관', source_title: '검사용 가짜 기록', source_date: null, source_url: 'https://www.applyhome.co.kr/test', rights: 'link_only', image: null, confirmed: true }],
  },
};

beforeEach(() => {
  installFetch();
  resetComplexAreasCache();
  floorplansLoader.reset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P57 평면도 버튼', () => {
  it('기록이 있는 면적 줄에만 버튼(84.43 ← 84.5 기록), 누르면 출처 카드', async () => {
    overrideBody.set(FLOORPLANS_URL, JSON.stringify(FAKE));
    render(<AreaInfoBody complexId={EUNMA} myBands={[]} />);
    await waitFor(() => expect(screen.getAllByTestId('area-row')).toHaveLength(2));
    await waitFor(() => expect(screen.getAllByTestId('area-floorplan-button')).toHaveLength(1));
    const rows = screen.getAllByTestId('area-row');
    expect(rows[1]!.querySelector('[data-testid="area-floorplan-button"]')).not.toBeNull();
    expect(rows[0]!.querySelector('[data-testid="area-floorplan-button"]')).toBeNull();
    const b = screen.getByTestId('area-floorplan-button');
    expect(b.textContent).toBe('평면도');
    expect(b).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(b);
    expect(b).toHaveAttribute('aria-expanded', 'true');
    const card = screen.getByTestId('area-floorplan-card');
    expect(card.textContent).toContain('검사용 가짜 기록');
    expect(card.querySelector('a')!.getAttribute('rel')).toBe('noopener noreferrer');
  });
  it('기록이 0건(실제 파일)이면 버튼이 하나도 없음', async () => {
    render(<AreaInfoBody complexId={EUNMA} myBands={[]} />);
    await waitFor(() => expect(screen.getAllByTestId('area-row')).toHaveLength(2));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId('area-floorplan-button')).toBeNull();
    expect(screen.queryByTestId('area-floorplan')).toBeNull();
  });
});
