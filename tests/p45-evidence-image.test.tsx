/**
 * P45 C-3 근거 창 원문 쪽 이미지: manifest 쪽은 이미지·alt, 없는 쪽은 지금 문구, 계획서·보도자료는 원문 주소 줄,
 * 이전/다음 넘기기, manifest는 근거 창을 처음 열 때만 받음, 사업 카드 숫자 → 이미지가 있으면 근거 창.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import EvidenceModal from '../src/features/map/ui/EvidenceModal';
import { FutureProjectCard } from '../src/features/map/future/FutureCard';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { gosiPlainLoader, pageImageUrl, pagesManifestLoader } from '../src/lib/pageImage';
import { PAGE_EXCLUDED_NOTE } from '../src/lib/gosiPlainCopy';
import type { EvidenceItem } from '../src/features/map/api/feature';
import { installFetch, requested } from './helpers/smokeHarness';
import { REAL_FILE, renderQ, setFuture } from './helpers/futureView';

const item = (doc_id: string, pdf_page: number | null, short_title = doc_id): EvidenceItem => ({
  doc_id, short_title, title: null, gosi_no: null, published_at: null, pdf_page, page_label: null, evidence: null, page_image: null, docs_url: null, label: '',
});

beforeEach(() => {
  localStorage.clear();
  installFetch();
  pagesManifestLoader.reset();
  gosiPlainLoader.reset();
  useMapStore.setState({ evidence: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openModal(items: EvidenceItem[], index = 0, dash = true) {
  act(() => useMapStore.getState().openEvidence(items, index));
  return render(
    <DashModeContext.Provider value={dash}>
      <EvidenceModal />
    </DashModeContext.Provider>,
  );
}

const manifestUrl = () => requested.filter((u) => u.includes('/data/pages/manifest.json'));

describe('P45 근거 창 원문 쪽 이미지', () => {
  it('manifest에 있는 쪽은 이미지·alt "짧은 제목 n쪽 원문"·lazy', async () => {
    openModal([item('D1', 1, '한양7차 재건축 정비계획(안) 공람')]);
    const img = await screen.findByTestId('evidence-image');
    expect(img.getAttribute('src')).toBe('/data/pages/D1/p001.jpg');
    expect(img.getAttribute('alt')).toBe('한양7차 재건축 정비계획(안) 공람 1쪽 원문');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(screen.queryByTestId('evidence-no-image')).toBeNull();
  });

  it('manifest에 없는 쪽은 지금 문구 그대로', async () => {
    openModal([item('D1', 3)]);
    await waitFor(() => expect(manifestUrl().length).toBe(1));
    await waitFor(() => expect(screen.getByTestId('evidence-no-image').textContent).toContain('원문 이미지는 이 앱에 없음'));
    expect(screen.queryByTestId('evidence-image')).toBeNull();
    expect(screen.queryByTestId('evidence-excluded')).toBeNull();
  });

  it('계획서(D2)·보도자료(D8)는 이미지 없음 + "원문 주소에서 볼 수 있어요" + 원문 주소(있을 때, 새 창)', async () => {
    openModal([item('D2', 12)]);
    const ex = await screen.findByTestId('evidence-excluded');
    expect(ex.textContent).toContain(PAGE_EXCLUDED_NOTE);
    const a = screen.getByTestId('evidence-source-url');
    expect(a.getAttribute('href')).toBe('https://urban.seoul.go.kr/view/html/PMNU3040000001');
    expect(a.getAttribute('target')).toBe('_blank');
    cleanup();
    useMapStore.setState({ evidence: null });
    openModal([item('D8', 5)]);
    const ex8 = await screen.findByTestId('evidence-excluded');
    expect(ex8.textContent).toContain(PAGE_EXCLUDED_NOTE);
    expect(screen.queryByTestId('evidence-source-url')).toBeNull();
  });

  it('등록함 고시(DI)는 원본에 쪽 이미지가 없어 지금 문구', async () => {
    openModal([item('DI-seoul-2025-655', null)]);
    await waitFor(() => expect(manifestUrl().length).toBe(1));
    await waitFor(() => expect(screen.getByTestId('evidence-no-image')).not.toBeNull());
    expect(screen.queryByTestId('evidence-excluded')).toBeNull();
  });

  it('이전/다음 넘기기: 다음 칸이 목록에 없는 쪽이면 그 칸은 "이미지 없음"', async () => {
    openModal([item('D9', 10), item('D9', 4)]);
    expect((await screen.findByTestId('evidence-image')).getAttribute('src')).toBe('/data/pages/D9/p010.jpg');
    fireEvent.click(screen.getByTestId('evidence-next'));
    await waitFor(() => expect(screen.queryByTestId('evidence-image')).toBeNull());
    expect(screen.getByTestId('evidence-position').textContent).toContain('2');
    fireEvent.click(screen.getByTestId('evidence-prev'));
    expect((await screen.findByTestId('evidence-image')).getAttribute('src')).toBe('/data/pages/D9/p010.jpg');
  });

  it('manifest는 근거 창을 열 때 한 번만 받는다(열기 전 0)', async () => {
    expect(manifestUrl()).toEqual([]);
    openModal([item('D1', 1)]);
    await screen.findByTestId('evidence-image');
    act(() => useMapStore.getState().setEvidenceIndex(0));
    expect(manifestUrl()).toHaveLength(1);
  });

  it('pageImageUrl: 목록에 있으면 경로, 아니면 null', async () => {
    const m = await pagesManifestLoader.load();
    expect(pageImageUrl(m, 'D7', 2)).toBe('/data/pages/D7/p002.jpg');
    expect(pageImageUrl(m, 'D7', 3)).toBeNull();
    expect(pageImageUrl(m, 'D2', 12)).toBeNull();
    expect(pageImageUrl(null, 'D1', 1)).toBeNull();
  });
});

describe('P45 사업 카드 핵심 숫자 → 근거 창', () => {
  it('한양7차 숫자(D1 7쪽, 이미지 있음)는 누르면 근거 창이 그 쪽으로', async () => {
    const file = REAL_FILE();
    setFuture(file);
    const p = file.projects.find((x) => x.id === 'apgujeong-6-1-hanyang7')!;
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderQ(<FutureProjectCard id={p.id} />);
    // 자료(manifest·문서 머리)가 오면 칸이 글자(div)에서 단추(button)로 바뀐다
    const btn = await waitFor(() => {
      const t = screen.getByTestId('future-stat-floors');
      expect(t.tagName).toBe('BUTTON');
      return t;
    });
    expect(btn.getAttribute('aria-label')).toContain('원문 보기');
    fireEvent.click(btn);
    const ev = useMapStore.getState().evidence!;
    expect(ev.items[0]!.doc_id).toBe('D1');
    expect(ev.items[0]!.pdf_page).toBe(p.numbers.max_floors!.page);
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it('은마 숫자(등록함 고시, 이미지 없음)는 지금처럼(주소가 없어 누를 수 없음)', async () => {
    const file = REAL_FILE();
    setFuture(file);
    const p = file.projects.find((x) => x.id === 'daechi-eunma')!;
    renderQ(<FutureProjectCard id={p.id} />);
    await screen.findByTestId('future-stat-floors');
    await waitFor(() => expect(requested.some((u) => u.includes('gosi-plain.json'))).toBe(true));
    await act(async () => {
      await gosiPlainLoader.load();
      await pagesManifestLoader.load();
    });
    const tile = screen.getByTestId('future-stat-floors');
    expect(tile.tagName).toBe('DIV');
    fireEvent.click(tile);
    expect(useMapStore.getState().evidence).toBeNull();
  });
});
