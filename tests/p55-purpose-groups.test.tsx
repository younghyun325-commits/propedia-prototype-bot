/**
 * P55 D186 목적별 "목적별 유형" 묶음: 원정 투자자 = 허가구역 밖·정비사업·오피스텔(이 순서), 갈아타기 = 정비사업, 무주택·unset = 묶음 없음(새 칩은 "더 보기"에만).
 * 제목 "{목적} 목적에서 규칙이 다르게 적용되는 유형", 칩 옆 "N곳". 목적은 칩을 켜지 않는다. 경매 카드는 원정·갈아타기면 묶음 아래, 그 밖은 "더 보기" 안.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { installFetch } from './helpers/smokeHarness';
import { countsReady, groupChipIds, lensOn, moreChipIds, renderLens, resetWithPurpose } from './helpers/p55Lens';
import { insideZoneCount, officetelCount } from './helpers/dataCounts';
import { TYPE_LENS_COPY as C } from '../src/lib/typeLensCopy';
import { TYPE_LENS_IDS } from '../src/engine/typeLens';
import { setPurposeWithPreselect } from '../src/lib/purposeStore';

beforeEach(() => {
  localStorage.clear();
  installFetch();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P55 목적별 유형 묶음', () => {
  it('원정 투자자: 세 칩 이 순서, 제목, N곳, 경매 카드는 묶음 아래', async () => {
    resetWithPurpose('remote_investor');
    renderLens();
    expect(screen.getByTestId('lens-group-title').textContent).toBe('원정 투자자 목적에서 규칙이 다르게 적용되는 유형');
    expect(groupChipIds()).toEqual(['outside_land_permit', 'in_redevelopment', 'officetel_only']);
    expect(screen.queryByTestId('lens-more')).toBeNull();
    await countsReady();
    // P63-0 §5 개수를 박지 않음 — 오피스텔 단지 수(P61-2 기준 218), 계획 사업 구역 안 대표점 단지 수(P61-2 기준 3: 은마·한양7차·도곡개포한신)
    expect(screen.getByTestId('lens-count-officetel_only').textContent).toBe(C.count(officetelCount()));
    expect(screen.getByTestId('lens-count-in_redevelopment').textContent).toBe(C.count(insideZoneCount()));
    expect(screen.getByTestId('auction-card')).toBeInTheDocument();
  });
  it('갈아타기: 정비사업 하나, 나머지 둘은 더 보기', async () => {
    resetWithPurpose('move_up');
    renderLens();
    expect(groupChipIds()).toEqual(['in_redevelopment']);
    fireEvent.click(screen.getByTestId('lens-more-toggle'));
    expect(moreChipIds()).toEqual(['outside_land_permit', 'officetel_only']);
    expect(screen.getByTestId('auction-card').closest('[data-testid="lens-more-body"]')).toBeNull();
  });
  it('무주택·unset: 묶음 없음, 새 칩 셋은 더 보기에만, 경매 카드도 더 보기 안', () => {
    for (const p of ['first_home', 'unset'] as const) {
      resetWithPurpose(p);
      renderLens();
      expect(screen.queryByTestId('lens-group')).toBeNull();
      expect(screen.queryByTestId('auction-card')).toBeNull();
      fireEvent.click(screen.getByTestId('lens-more-toggle'));
      expect(moreChipIds()).toEqual([...TYPE_LENS_IDS]);
      expect(screen.getByTestId('auction-card').closest('[data-testid="lens-more-body"]')).not.toBeNull();
      cleanup();
    }
  });
  it('목적은 칩을 켜지 않는다(목적을 바꿔도 모두 꺼짐)', () => {
    resetWithPurpose('unset');
    renderLens();
    for (const p of ['remote_investor', 'move_up', 'first_home'] as const) {
      act(() => void setPurposeWithPreselect(p));
      for (const id of TYPE_LENS_IDS) expect(lensOn(id), `${p} ${id}`).toBe(false);
    }
  });
});
