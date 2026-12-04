/**
 * DS12-C C0-1(D596) 카드 평수는 "전용" 없이 + 목록 위 한 줄 · 공급·전용이 섞이면 "전용" · 담기 시트에도 평수,
 * C0-2(D597) 토지거래허가 원문 = 국토교통부공고 제2025-1219호(1075072) — 아파트지구 소속을 모르면 한 줄만.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ListV2View, preloadListExtras } from '../../src/app/v2/list/ListV2';
import { FIXTURE_DETAIL_FIELDS, FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_RELAX, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { pyeongCardText } from '../../src/engine/shared/pyeong';
import { rowPyeongText } from '../../src/app/v2/list/rowPyeong';
import { REGULATION_DOCS } from '../../src/domain/officialDocs';
import { plainGroups as G } from '../../src/copy/plainGroups';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';

beforeAll(async () => {
  await preloadListExtras();
});
beforeEach(() => {
  clearAllState();
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const show = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <div data-ui="v2">
        <ListV2View items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} relax={FIXTURE_RELAX} rows={FIXTURE_ROWS} today={FIXTURE_TODAY} fields={FIXTURE_DETAIL_FIELDS} money={null} data={null} noMap viewport="desktop" />
      </div>
    </MemoryRouter>,
  );

describe('C0-1 평수 표기', () => {
  it('공급 먼저 · 전용만이면 범위만 · 섞인 화면이면 "전용"', () => {
    expect(pyeongCardText([84.97], [59.96], false)).toBe('25평');
    expect(pyeongCardText(null, [84.97, 114.8], false)).toBe('25~34평');
    expect(pyeongCardText(null, [84.97, 114.8], true)).toBe('전용 25~34평');
    expect(rowPyeongText(FIXTURE_ROWS.get('fx-1'))).not.toContain('전용');
  });
  it('목록 카드에 "전용" 없음 + 묶음 위 한 줄 "평수는 전용면적 기준이에요"', () => {
    show('/list');
    expect(screen.getByTestId('v2l-pyeong-note').textContent).toBe(G.pyeongNote);
    for (const a of screen.getAllByTestId('v2-card-area')) expect(a.textContent).not.toContain('전용');
  });
  it('담기 시트에도 평수(n/m 아래)', async () => {
    useAnalysisStore.setState({ checkCart: [{ cx_id: 'fx-1', url_id: 'fx-1', name: '[가상] 단지 1', areas: [], added_at: '' }] });
    show('/list');
    fireEvent.click(screen.getByTestId('v2l-cart-pill'));
    const sheet = await screen.findByTestId('v2-cart-sheet');
    expect(within(sheet).getByTestId('v2c-area').textContent).toBe(rowPyeongText(FIXTURE_ROWS.get('fx-1')));
  });
});

describe('C0-2 토지거래허가 원문', () => {
  it('상세 = 강남구 전체 아파트 · 원문 ↗(1075072) 한 줄(아파트지구 소속을 모르면 두 번째 줄 없음)', async () => {
    show('/list?c=fx-1&d=1');
    const d = await screen.findByTestId('v2-detail');
    fireEvent.click(within(d).getByTestId('v2d-row-reg'));
    const p = await within(d).findByTestId('v2d-permit');
    expect(within(p).getByTestId('v2d-permit-official').getAttribute('href')).toBe(REGULATION_DOCS['land-permit-seoul-apt'].url);
    expect(REGULATION_DOCS['land-permit-seoul-apt'].url).toContain('/1075072/');
    expect(within(p).queryByTestId('v2d-permit-doc-apgujeong')).toBeNull();
  });
});
