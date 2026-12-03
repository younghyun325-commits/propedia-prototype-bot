/**
 * P55 3-5 단지 카드 연결: "나에게 중요한 것"의 토지거래허가구역 항목에 "이 유형만 보기"(누르면 허가구역 밖 칩을 켜고 조건 패널을 엶),
 * 정비사업 항목도 같은 방식(정비사업 칩), 다른 규칙에는 없음. 오피스텔 카드에는 섹션 위 한 줄 "업무용인지 주거용인지는 이 자료로 알 수 없어요."
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { setCondition } from '../src/lib/conditionProfileStore';
import { useConditionUi } from '../src/lib/conditionUiStore';
import { TYPE_LENS_COPY as C } from '../src/lib/typeLensCopy';
import { installFetch } from './helpers/smokeHarness';
import { EUNMA_POINT, fitOf, openPurpose, renderCard, rulesReady } from './helpers/p54Card';
import { lensOn } from './helpers/p55Lens';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useMapStore.setState({ selected: null, future: { status: 'none', file: null } });
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose: 'remote_investor', pathTouchedByUser: false });
  setCondition('funding.totalAssetsMan', 120000, 'user');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P55 카드 "이 유형만 보기"', () => {
  it('토지거래허가구역 항목: 누르면 허가구역 밖 칩 켜짐 + 조건 패널 열림, 다른 규칙에는 링크 없음', async () => {
    renderCard();
    openPurpose();
    await rulesReady();
    const land = screen.getAllByTestId('purpose-rule').find((e) => e.getAttribute('data-id') === 'reg_land_permit')!;
    const link = within(land).getByTestId('purpose-rule-lens');
    expect(link.textContent).toBe(C.lensOnly);
    expect(link.getAttribute('data-lens')).toBe('outside_land_permit');
    for (const e of screen.getAllByTestId('purpose-rule').filter((x) => !['reg_land_permit', 'reg_redevelopment'].includes(x.getAttribute('data-id')!)))
      expect(within(e).queryByTestId('purpose-rule-lens')).toBeNull();
    fireEvent.click(link);
    expect(lensOn('outside_land_permit')).toBe(true);
    expect(useConditionUi.getState().panel).not.toBeNull();
  });
  it('오피스텔 카드: 섹션 위 업무용·주거용 한 줄, 아파트 카드에는 없음', () => {
    const off = { ...EUNMA_POINT, complexId: 'OF-1168010100-9cd4006a', assetType: 'officetel' as const, name: '오피스텔' };
    renderCard(fitOf('yellow', []), off);
    const note = screen.getByTestId('officetel-use-note');
    expect(note.textContent).toBe('업무용인지 주거용인지는 이 자료로 알 수 없어요.');
    // "나에게 중요한 것" 위
    expect(note.compareDocumentPosition(screen.getByTestId('dash-sec-purpose')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    renderCard();
    expect(screen.queryByTestId('officetel-use-note')).toBeNull();
  });
});
