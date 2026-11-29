/**
 * P30 E 지도 위 규제 칩 3개: 누르기·Enter로 인스펙터 규제 화면이 한 번에 열리고(중간 단계 없음), 접힌 인스펙터는 펴지고,
 * 같은 칩을 다시 눌러도 닫히지 않는다. '고시' 탭의 규제 항목도 한 번에 연다. 인스펙터 화면 구성(E-4)과 axe 위반 0.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useUiPrefs } from '../src/store/uiPrefs';
import { REGULATION_CAUTION } from '../src/lib/regulationText';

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

const DOCS = { 'land-permit-seoul-apt': 'D6', 'adjusted-area': 'D7', 'overheated-district': 'D8' } as const;

async function openMap() {
  await renderReady('baseline', 'S13', undefined, '?bjd=1168010600');
  const chips = await screen.findByTestId('regulation-chips', {}, { timeout: 15_000 });
  await waitFor(() => expect(chips.querySelectorAll('[data-testid="regulation-chip"]').length).toBe(3), { timeout: 10_000 });
  return chips;
}

describe('P30 E 규제 칩 → 인스펙터', () => {
  it('칩 3개(순서: 토지거래허가·조정대상지역·투기과열지구), 이름 한 줄·배지 없음(P63-2d H-53 일괄 승인)', async () => {
    const chips = await openMap();
    const list = within(chips).getAllByTestId('regulation-chip');
    expect(list.map((c) => c.getAttribute('data-regulation'))).toEqual(['land-permit-seoul-apt', 'adjusted-area', 'overheated-district']);
    expect(list[0]!.textContent).toContain('서울 전역 아파트 토지거래허가구역');
    for (const c of list) {
      expect(c.className).toMatch(/whitespace-nowrap/);
      expect(c.className).toMatch(/shrink-0/);
      expect(c.querySelector('[data-regulation-mark="unverified"]')).toBeNull();
    }
  }, 60_000);

  for (const [reg, doc] of Object.entries(DOCS))
    it(`${reg}: 한 번 누르면 바로 인스펙터 규제 화면, Enter도 같음, 다시 눌러도 닫히지 않음`, async () => {
      const chips = await openMap();
      const chip = chips.querySelector(`[data-regulation="${reg}"]`) as HTMLButtonElement;
      act(() => fireEvent.click(chip));
      const info = await screen.findByTestId('regulation-info', {}, { timeout: 10_000 });
      expect(info.getAttribute('data-regulation')).toBe(reg);
      expect(useMapStore.getState().selected).toEqual({ kind: 'regulation', id: doc });
      expect(chip.getAttribute('aria-current')).toBe('true');
      // 다시 눌러도 그대로
      act(() => fireEvent.click(chip));
      expect(screen.getByTestId('regulation-info').getAttribute('data-regulation')).toBe(reg);
      // Enter: 키보드로 버튼을 누르면 click이 난다(브라우저 동작) — 선택을 지운 뒤 Enter·click으로 다시 연다
      act(() => useMapStore.getState().clearSelection());
      await waitFor(() => expect(screen.queryByTestId('regulation-info')).toBeNull());
      chip.focus();
      expect(document.activeElement).toBe(chip);
      act(() => {
        fireEvent.keyDown(chip, { key: 'Enter' });
        fireEvent.click(chip);
      });
      expect((await screen.findByTestId('regulation-info', {}, { timeout: 10_000 })).getAttribute('data-regulation')).toBe(reg);
    }, 60_000);

  it('접힌 인스펙터는 칩을 누르면 펴진다(같은 칩을 다시 눌러도)', async () => {
    const chips = await openMap();
    const chip = chips.querySelector('[data-regulation="adjusted-area"]') as HTMLButtonElement;
    act(() => fireEvent.click(chip));
    await screen.findByTestId('regulation-info', {}, { timeout: 10_000 });
    act(() => useUiPrefs.getState().setCollapsed('mapRight', true));
    await screen.findByTestId('inspector-collapsed');
    act(() => fireEvent.click(chip));
    await screen.findByTestId('regulation-info', {}, { timeout: 10_000 });
    expect(useUiPrefs.getState().collapsed.mapRight).toBe(false);
  }, 60_000);

  it('고시 탭의 규제 항목도 한 번에 인스펙터 규제 화면', async () => {
    await openMap();
    fireEvent.click(screen.getByTestId('left-tab-notices'));
    const list = await screen.findByTestId('notice-list');
    await waitFor(() => expect(list.querySelectorAll('button[data-testid="notice-chip"]').length).toBe(3), { timeout: 10_000 });
    expect(list.querySelector('[data-testid="notice-open-inspector"]')).toBeNull();
    for (const [reg, doc] of Object.entries(DOCS)) {
      act(() => fireEvent.click(list.querySelector(`[data-doc="${doc}"]`)!));
      await waitFor(() => expect(screen.getByTestId('regulation-info').getAttribute('data-regulation')).toBe(reg), { timeout: 10_000 });
    }
  }, 60_000);

  it('인스펙터 규제 화면 구성(E-4): 이름(쉬운 설명)·쉬운 설명·어디에·무엇에·언제·나에게·출처·확인한 날·고정 안내, axe 위반 0', async () => {
    const chips = await openMap();
    act(() => fireEvent.click(chips.querySelector('[data-regulation="land-permit-seoul-apt"]')!));
    const info = await screen.findByTestId('regulation-info', {}, { timeout: 10_000 });
    const title = screen.getByTestId('inspector-title');
    expect(title.textContent).toContain('서울 전역 아파트 토지거래허가구역');
    expect(title.querySelector('[data-regulation-mark="unverified"]')).toBeNull(); // P63-2d H-53 일괄 승인 — 배지 없음
    const order = ['regulation-plain', 'regulation-where', 'regulation-what', 'regulation-when', 'regulation-impact', 'regulation-sources', 'regulation-caution'];
    const nodes = order.map((id) => within(info).getByTestId(id));
    for (let i = 1; i < nodes.length; i++) expect(nodes[i - 1]!.compareDocumentPosition(nodes[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(info).getByTestId('regulation-as-of').textContent).toBe('이 내용을 확인한 날: 2026-11-20');
    expect(within(info).getByTestId('regulation-caution').textContent).toBe(REGULATION_CAUTION);
    expect(within(info).getByTestId('regulation-period').textContent).toBe('2025-10-20부터 2026-12-31까지');
    expect(within(info).getByTestId('regulation-pending').textContent).toContain('2026년 12월');
    expect(within(info).getByTestId('regulation-highlight-note')).toBeTruthy();
    // 시나리오 1은 실거주·아파트 → 직접 살 집 문장
    expect(within(info).getByTestId('regulation-impact-line').getAttribute('data-severity')).toBe('none');
    // 출처 링크: 새 탭, referrer 없음
    for (const a of within(info).getByTestId('regulation-sources').querySelectorAll('a')) {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toMatch(/noreferrer/);
    }
    // 조정대상지역: 강남구 전체 문구(지도 강조 없음), 무엇에 칸 없음
    act(() => fireEvent.click(chips.querySelector('[data-regulation="adjusted-area"]')!));
    await waitFor(() => expect(screen.getByTestId('regulation-info').getAttribute('data-regulation')).toBe('adjusted-area'));
    expect(screen.getByTestId('regulation-gu-wide').textContent).toBe('강남구 전체가 대상이에요.');
    expect(screen.queryByTestId('regulation-what')).toBeNull();
    const res = await axe(document.body, { rules: { 'color-contrast': { enabled: false }, 'color-contrast-enhanced': { enabled: false }, region: { enabled: false } } });
    expect(res.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
  }, 60_000);
});
