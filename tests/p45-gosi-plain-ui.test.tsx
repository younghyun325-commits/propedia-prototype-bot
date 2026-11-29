/**
 * P45 D-2 "쉽게 말하면" 상자: 상세 자리 네 곳(근거 창·고시 상세 인스펙터·규제 칩 → 인스펙터·사업 카드)에 있고 목록 줄에는 없다.
 * 줄 순서(종류 → 건별 → 관계 → 원문 안내) 최대 4줄, 검토 전 표시, D6~D8은 regulationText, link_basis 문구 재사용,
 * 불러오기 실패 안내, 첫 화면(목록) 요청 0, 글자 예산 120자.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import Inspector from '../src/features/map/inspector/Inspector';
import EvidenceModal from '../src/features/map/ui/EvidenceModal';
import { GosiPlainBox } from '../src/features/map/ui/GosiPlainBox';
import { openDocEvidence } from '../src/features/map/ui/openDocEvidence';
import { DashProjectsTab } from '../src/features/map/panel/DashProjectsTab';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { gosiPlainLoader, pagesManifestLoader } from '../src/lib/pageImage';
import { regulationsLoader } from '../src/data/loadRegulations';
import { GOSI_PLAIN_CAUTION, GOSI_PLAIN_DRAFT, GOSI_PLAIN_ERROR, GOSI_PLAIN_MORE, plainLines, regulationLine } from '../src/lib/gosiPlainCopy';
import { GOSI_KIND_EXPLAIN } from '../src/config/gosiExplain';
import { linkBasisText } from '../src/data/gosi';
import { regulationText } from '../src/lib/regulationText';
import { regulationById, type RegulationsFile } from '../src/data/regulations';
import { failing, installFetch, requested } from './helpers/smokeHarness';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';
import type { GosiPlainFile } from '../src/data/gosiPlain';

const PLAIN = JSON.parse(readFileSync('public/data/gangnam/gosi-plain.json', 'utf8')) as GosiPlainFile;
const REGS = JSON.parse(readFileSync('public/data/regulations.json', 'utf8')) as RegulationsFile;

beforeEach(() => {
  localStorage.clear();
  installFetch();
  gosiPlainLoader.reset();
  pagesManifestLoader.reset();
  regulationsLoader.reset();
  useMapStore.setState({ evidence: null, selected: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function wrap(ui: React.ReactNode, dash = true) {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DashModeContext.Provider value={dash}>{ui}</DashModeContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}
const lineKinds = (box: HTMLElement) => [...box.querySelectorAll('[data-line]')].map((x) => x.getAttribute('data-line'));
const plainUrl = () => requested.filter((u) => u.includes('gosi-plain.json'));

describe('P45 상자 줄 만들기(순수)', () => {
  it('종류 → 건별 → (관계) → 원문 안내, 최대 4줄, 관계는 자리가 있을 때만', () => {
    const d1 = PLAIN.plain.find((p) => p.doc_id === 'D1')!;
    const rel = linkBasisText({ link_basis: 'map_reading', verified: false });
    const a = plainLines({ docKind: 'gongram', entry: d1, relation: rel });
    expect(a.lines.map((l) => l.kind)).toEqual(['kind', 'plain', 'relation', 'more']);
    expect(a.lines[0]!.text).toBe(GOSI_KIND_EXPLAIN.gongram.line);
    expect(a.lines[2]!.text).toBe(rel);
    expect(a.lines[3]!.text).toBe(GOSI_PLAIN_MORE);
    // P63-2d H-52 일괄 승인: 실제 원고는 검토 끝 → 검토 전 표시 없음, 검토 전 사본이면 표시
    expect(a.draft).toBe(false);
    expect(plainLines({ docKind: 'gongram', entry: { ...d1, review_status: 'draft' }, relation: rel }).draft).toBe(true);
    const two = { ...d1, lines: [d1.lines[0]!, d1.lines[0]!] };
    const b = plainLines({ docKind: 'gongram', entry: two, relation: rel });
    expect(b.lines.map((l) => l.kind)).toEqual(['kind', 'plain', 'plain', 'more']);
  });
  it('규제 연결 문서는 ①·② 대신 regulationText 한 줄', () => {
    const reg = regulationById(REGS, 'adjusted-area')!;
    const r = plainLines({ docKind: 'designation', entry: null, reg: { reg, today: '2026-11-24' } });
    expect(r.lines.map((l) => l.kind)).toEqual(['regulation', 'more']);
    expect(r.lines[0]!.text).toBe(regulationLine(regulationText(reg, 'inspector', '2026-11-24')));
    expect(r.lines[0]!.text).toContain(reg.name);
  });
});

describe('P45 상세 자리', () => {
  it('근거 창 오른쪽 위(대시보드): 상자, [원문 보기] 단추 없음, 고지 한 줄', async () => {
    act(() => useMapStore.getState().openEvidence([{ doc_id: 'D10', short_title: 'x', title: null, gosi_no: null, published_at: null, pdf_page: 1, page_label: null, evidence: null, page_image: null, docs_url: null, label: '' }], 0));
    wrap(<EvidenceModal />);
    const box = await screen.findByTestId('gosi-plain');
    expect(box.getAttribute('data-doc')).toBe('D10');
    expect(lineKinds(box)).toEqual(['kind', 'plain', 'more']);
    expect(box.textContent).toContain(GOSI_KIND_EXPLAIN.restriction.line);
    expect(box.textContent).not.toContain(GOSI_PLAIN_DRAFT); // P63-2d H-52 일괄 승인 — 검토 전 표시 없음
    expect(within(box).queryByTestId('gosi-plain-open')).toBeNull();
    expect(screen.getByTestId('gosi-plain-caution').textContent).toBe(GOSI_PLAIN_CAUTION);
  });

  it('근거 창(대시보드 아님, 옛 흐름)에는 상자를 넣지 않는다', async () => {
    act(() => useMapStore.getState().openEvidence([{ doc_id: 'D10', short_title: 'x', title: null, gosi_no: null, published_at: null, pdf_page: 1, page_label: null, evidence: null, page_image: null, docs_url: null, label: '' }], 0));
    wrap(<EvidenceModal />, false);
    await screen.findByTestId('evidence-image');
    expect(screen.queryByTestId('gosi-plain')).toBeNull();
  });

  it('고시 상세 인스펙터(D5): 제목 아래 상자, [원문 보기] → 근거 창', async () => {
    useMapStore.setState({ selected: { kind: 'regulation', id: 'D5' } });
    wrap(<Inspector style={{}} />);
    const box = await screen.findByTestId('gosi-plain', {}, { timeout: 5000 });
    expect(box.getAttribute('data-doc')).toBe('D5');
    expect(box.textContent).toContain(PLAIN.plain.find((p) => p.doc_id === 'D5')!.lines[0]!.text);
    fireEvent.click(within(box).getByTestId('gosi-plain-open'));
    expect(useMapStore.getState().evidence?.items[0]?.doc_id).toBe('D5');
    expect(useMapStore.getState().evidence?.items[0]?.pdf_page).toBe(1);
  });

  it('규제 칩 → 인스펙터(D7): regulationText 한 줄(새 원고 없음)', async () => {
    useMapStore.setState({ selected: { kind: 'regulation', id: 'D7' } });
    wrap(<Inspector style={{}} />);
    const box = await screen.findByTestId('gosi-plain', {}, { timeout: 5000 });
    expect(lineKinds(box)).toEqual(['regulation', 'more']);
    expect(box.textContent).toContain(regulationById(REGS, 'adjusted-area')!.name);
    expect(screen.getByTestId('regulation-info')).not.toBeNull();
  });

  it('사업 카드(대청마을, D9): "현재 단계 근거" 아래(접힌 개요 안), 펼치기 전 기본 상태 글자 예산 그대로', async () => {
    useMapStore.setState({ selected: { kind: 'project', id: '2' } });
    wrap(<Inspector style={{}} />);
    const card = await screen.findByTestId('dash-project-card', {}, { timeout: 5000 });
    expect(within(card).queryByTestId('gosi-plain')).toBeNull();
    const m = measureTextBudget(document).find((x) => x.area === 'inspector');
    expect(m && netChars(m)).toBeLessThanOrEqual(160);
    fireEvent.click(within(card).getByTestId('dash-project-sec-overview').querySelector('button')!);
    const box = await within(card).findByTestId('gosi-plain');
    expect(box.getAttribute('data-doc')).toBe('D9');
    expect(box.textContent).toContain(PLAIN.plain.find((p) => p.doc_id === 'D9')!.lines[0]!.text);
  });

  it('목록 줄(사업·고시 탭 고시 목록)에는 상자가 없고 gosi-plain.json도 받지 않는다(첫 화면 요청 0)', async () => {
    useMapStore.setState({ panelTab: 'notices' });
    wrap(<DashProjectsTab />);
    await screen.findByTestId('feed-list', {}, { timeout: 5000 });
    expect(screen.queryByTestId('gosi-plain')).toBeNull();
    expect(plainUrl()).toEqual([]);
    expect(requested.filter((u) => u.includes('/data/pages/'))).toEqual([]);
  });

  it('지도 선택이 없는 고시(D2)를 목록에서 누르면 근거 창이 그 문서로', async () => {
    useMapStore.setState({ panelTab: 'notices' });
    wrap(<DashProjectsTab />);
    // D2는 8번째 이후라 [더 보기] 안
    fireEvent.click(await screen.findByTestId('feed-list-more', {}, { timeout: 5000 }));
    const row = await waitFor(() => {
      const r = document.querySelector<HTMLElement>('[data-testid="feed-card"][data-doc="D2"] button');
      expect(r).not.toBeNull();
      return r!;
    });
    fireEvent.click(row);
    await waitFor(() => expect(useMapStore.getState().evidence?.items[0]?.doc_id).toBe('D2'));
    expect(useMapStore.getState().evidence?.items[0]?.pdf_page).toBe(12);
    expect(await openDocEvidence('DI-seoul-2025-655', null)).toBe(true);
    expect(useMapStore.getState().evidence?.items[0]?.pdf_page).toBeNull();
  });

  it('불러오기 실패면 상자 대신 안내 한 줄', async () => {
    failing.set('/data/gangnam/gosi-plain.json', '404');
    wrap(<GosiPlainBox docId="D1" />);
    expect((await screen.findByTestId('gosi-plain-error')).textContent).toBe(GOSI_PLAIN_ERROR);
    expect(screen.queryByTestId('gosi-plain')).toBeNull();
  });

  it('글자 예산: 상자 하나 120자 이하(대상 10건 + 규제 3건)', async () => {
    for (const d of PLAIN.docs.map((x) => x.doc_id)) {
      const r = wrap(<GosiPlainBox docId={d} />);
      const box = await screen.findByTestId('gosi-plain', {}, { timeout: 5000 });
      expect(box.getAttribute('data-text-budget')).toBe('gosi-plain');
      const m = measureTextBudget(document).find((x) => x.area === 'gosi-plain')!;
      expect(netChars(m), d).toBeLessThanOrEqual(120);
      expect(lineKinds(box).length, d).toBeLessThanOrEqual(4);
      r.unmount();
    }
  });
});
