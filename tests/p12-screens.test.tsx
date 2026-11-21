/**
 * P12 화면(실제 public/data): S01 매물 유형·활용 방식·전월세 기준치 상자·교육 항목, S10 읽기 전용 활용 방식과 돌아오기,
 * S12 조건 칩 없음·유형 하나/둘·동 전월세 범위 표, S13이 같은 조건을 읽음, Ctrl K 법정동 검색. fetch는 같은 출처 /data/ 파일만.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetAllDataCaches } from '../src/data/resetData';
import {
  emptySections,
  pickSections,
  useAnalysisStore,
  type AnalysisSections,
} from '../src/store/analysis';
import { EXAMPLE_SECTIONS } from '../src/store/example';
import { RANGE_BASIS_TEXT } from '../src/lib/rentRangeView';
// P13: jsdom에는 WebGL이 없어 지도(MapLibre)는 가짜로 바꾼다(지도 그리기는 미리보기 스크린샷으로 확인)
vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));


const DATA = path.resolve(__dirname, '../public/data');
const files: Record<string, string> = {
  '/data/rules.json': fs.readFileSync(path.join(DATA, 'rules.json'), 'utf8'),
  '/data/rates.json': fs.readFileSync(path.join(DATA, 'rates.json'), 'utf8'),
};
for (const k of ['mortgage', 'credit', 'deposit', 'savings'])
  files[`/data/products/${k}.json`] = fs.readFileSync(
    path.join(DATA, 'products', `${k}.json`),
    'utf8',
  );
for (const k of [
  'rent-compare',
  'complexes',
  'index',
  'estimates',
  'gosi',
  'trades',
  'officetels-complexes',
  'officetel-estimates',
  'officetel-rent-compare',
  'rent-ranges',
])
  files[`/data/gangnam/${k}.json`] = fs.readFileSync(
    path.join(DATA, 'gangnam', `${k}.json`),
    'utf8',
  );

for (const k of ['layers/apartments.geojson', 'base/bjd.geojson', 'manifest.json', 'notices.json', 'projects.json', 'feed.json'])
  files[`/data/map/${k}`] = fs.readFileSync(path.join(DATA, 'map', ...k.split('/')), 'utf8');
files['/data/gangnam/officetels.json'] = fs.readFileSync(path.join(DATA, 'gangnam', 'officetels.json'), 'utf8');

let requested: string[] = [];
beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  useAnalysisStore.getState().reset();
  useAnalysisStore.setState({ recent: [], updatedAt: null });
  requested = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      requested.push(String(url));
      const body = files[String(url)];
      return body === undefined
        ? new Response('not found', { status: 404 })
        : new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderAt = (at: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [at] });
  render(<RouterProvider router={router} />);
  return router;
};
const setAll = (s: AnalysisSections) => useAnalysisStore.setState({ ...pickSections(s) });
const CASH = (man: number, p: Partial<AnalysisSections> = {}): AnalysisSections => ({
  ...emptySections(),
  funding: { cashMan: man, disposableAssetsMan: 0, loanChoice: 'none' },
  ...p,
});
const st = () => useAnalysisStore.getState();

describe('P12 S01 매물 조건', () => {
  it('매물 유형 복수 선택(빌라 등은 준비 중), 거래 방식 고정 문구, 활용 방식 설명, 전세 고르면 기준치 상자', async () => {
    setAll({ ...emptySections(), conditions: { regions: ['11680'] } });
    renderAt('/analyze/conditions');
    await screen.findByRole('heading', { name: '어떤 매물을 찾고 계세요?' });
    expect(screen.getByTestId('deal-fixed')).toHaveTextContent('매매(집을 사는 경우)');
    const types = screen.getByTestId('asset-types');
    fireEvent.click(within(types).getByRole('checkbox', { name: /오피스텔/ }));
    expect(st().listing.assetTypes).toEqual(['apartment', 'officetel']);
    expect(within(types).getByRole('checkbox', { name: /빌라/ })).toBeDisabled();
    expect(within(types).getByRole('checkbox', { name: /빌라/ })).toHaveTextContent('준비 중');
    const use = screen.getByTestId('use-card');
    expect(use).toHaveTextContent('매수 후 실거주');
    expect(use).toHaveTextContent('내가 직접 살아요');
    expect(use).toHaveTextContent('받은 보증금은 나중에 돌려줘야 해요');
    expect(screen.queryByTestId('rent-baseline')).toBeNull();
    fireEvent.click(within(use).getByRole('radio', { name: /매수 후 전세 놓기/ }));
    expect(st().listing.use).toBe('jeonse');
    const box = await screen.findByTestId('rent-baseline');
    await waitFor(() =>
      expect(within(box).getByTestId('rent-baseline-lines')).toHaveTextContent(
        '강남구 아파트 30평대 전세 중앙값 11억 원 (보통 8억 5천만~15억 원, 1,626건)',
      ),
    );
    expect(box).toHaveTextContent('강남구 오피스텔 전용 25~40㎡ 전세 중앙값');
    expect(box).toHaveTextContent('가운데 50% 거래 범위예요');
    expect(within(box).getByTestId('rent-baseline-basis')).toHaveTextContent(RANGE_BASIS_TEXT);
    // 상자 안 평형대 칩은 보기만 바꾸고 입력값을 바꾸지 않는다
    fireEvent.click(
      within(screen.getByTestId('baseline-band-chips')).getByRole('radio', { name: '20평대' }),
    );
    expect(box).toHaveTextContent('강남구 아파트 20평대 전세 중앙값');
    expect(st().conditions.sizeBand).toBeUndefined();
    // 월세
    fireEvent.click(within(use).getByRole('radio', { name: /매수 후 월세 놓기/ }));
    await waitFor(() =>
      expect(screen.getByTestId('rent-baseline')).toHaveTextContent('월세는 보통'),
    );
    expect(requested.every((u) => u.startsWith('/data/'))).toBe(true);
  });

  it('희망 자치구에 강남구 밖이 있으면 그 구는 "자료가 없어요"(강남구 값으로 대신하지 않음)', async () => {
    setAll({
      ...emptySections(),
      conditions: { regions: ['11680', '11650'], sizeMode: 'size', sizeBand: '30' },
      listing: { assetTypes: ['apartment'], use: 'jeonse' },
    });
    renderAt('/analyze/conditions');
    const lines = await screen.findByTestId('rent-baseline-lines', {}, { timeout: 5000 });
    await waitFor(() => expect(lines.querySelectorAll('li')).toHaveLength(2));
    expect(lines.querySelectorAll('li')[0]).toHaveTextContent('강남구 아파트 30평대 전세');
    expect(lines.querySelectorAll('li')[1]).toHaveTextContent(
      '서초구는 아직 자료가 없어요(지금은 강남구만 있어요).',
    );
    expect(lines.querySelectorAll('li')[1]).not.toHaveTextContent('억');
  });

  it("선호 조건(P17): 교육 항목은 기준 칩과 함께 preferences.education에 저장, '준비 중' 없음, '빼고 볼 매물' 없음", async () => {
    renderAt('/analyze/conditions');
    await screen.findByRole('heading', { name: '어떤 매물을 찾고 계세요?' });
    fireEvent.click(screen.getByRole('button', { name: /교육·인프라/ }));
    const edu = await screen.findByTestId('education-prefs');
    for (const label of ['초품아', '초등학교 가까움', '중학교 가까움', '학원가 가까움', '도서관 가까움']) {
      const chip = within(edu).getByRole('checkbox', { name: new RegExp(label) });
      expect(chip).not.toHaveTextContent('준비 중');
    }
    expect(edu).not.toHaveTextContent('지역 목록 반영 준비 중');
    fireEvent.click(within(edu).getByRole('checkbox', { name: /학원가 가까움/ }));
    fireEvent.click(within(edu).getByRole('checkbox', { name: /초품아/ }));
    expect(st().preferences.education).toEqual([
      { key: 'academy', threshold: 100 },
      { key: 'elementary', threshold: 300 },
    ]);
    expect(st().conditions.preferences ?? []).toEqual([]);
    expect(document.body).not.toHaveTextContent('빼고 볼 매물');
    expect(screen.queryByTestId('exclusions-count')).toBeNull();
    expect(JSON.stringify(localStorage)).not.toContain('exclusions');
  });
});

describe('P12 S10 활용 방식 읽기 전용', () => {
  it('입력 칸 대신 읽기 전용 줄, "매물 조건에서 바꾸기"로 S01에 갔다가 S10으로 돌아온다', async () => {
    setAll({
      ...EXAMPLE_SECTIONS,
      assumptions: { mortgageRatePct: 4.5 },
      listing: { assetTypes: ['apartment'], use: 'jeonse' },
    });
    renderAt('/analyze/opportunity');
    const ro = await screen.findByTestId('use-readonly', {}, { timeout: 5000 });
    expect(ro).toHaveTextContent('활용 방식: 매수 후 전세 놓기');
    const card = screen.getByTestId('use-card');
    expect(within(card).queryByRole('radio')).toBeNull();
    // 보증금 입력은 그대로(전세)
    expect(within(card).getByLabelText(/받을 전세 보증금/)).toBeInTheDocument();
    expect(within(card).queryByLabelText(/^월세$/)).toBeNull();
    fireEvent.click(screen.getByTestId('change-conditions'));
    await screen.findByRole('heading', { name: '어떤 매물을 찾고 계세요?' });
    expect(st().nav.returnTo).toBe('S10');
    const banner = screen.getByTestId('return-banner');
    expect(banner).toHaveTextContent('기회비용 기준');
    // S01에서 월세로 바꾸고 돌아오면 S10 입력이 월세로 바뀐다
    fireEvent.click(
      within(screen.getByTestId('use-card')).getByRole('radio', { name: /매수 후 월세 놓기/ }),
    );
    fireEvent.click(screen.getByTestId('return-button'));
    await waitFor(() =>
      expect(screen.getByTestId('use-readonly')).toHaveTextContent('매수 후 월세 놓기'),
    );
    expect(st().nav.returnTo).toBeUndefined();
    expect(
      within(screen.getByTestId('use-card')).getByLabelText(/월세 보증금/),
    ).toBeInTheDocument();
  });
});

describe('P12 S12 지역 목록', () => {
  it('아파트만·실거주: 조건 칩 없음, 조건 줄, 필요한 내 돈 열은 열 선택에도 없음, 동 전월세 표(자료 적음·월세 구간)', async () => {
    setAll(CASH(350000, { regions: { matchesOnly: false } }));
    renderAt('/analyze/regions');
    const line = await screen.findByTestId('s12-condition-line', {}, { timeout: 8000 });
    expect(line).toHaveTextContent('아파트 · 매수 후 실거주 · 30평대 · 최대 매입가 35억 원');
    expect(screen.queryByTestId('asset-chips')).toBeNull();
    expect(screen.queryByTestId('mode-chips')).toBeNull();
    expect(screen.queryByTestId('combined-view')).toBeNull();
    expect(screen.queryByTestId('funds-head')).toBeNull();
    // 열 선택 목록에도 '필요한 내 돈'이 없다
    const picker = screen.getByTestId('column-picker');
    expect(picker).not.toHaveTextContent('필요한 내 돈');
    // 신사동(아파트 10평대 신규 전세 1건) 펼치기
    const table = screen.getByTestId('regions-table');
    const row = within(table)
      .getAllByTestId('region-row')
      .find((r) => r.getAttribute('data-bjd') === '1168010700')!;
    fireEvent.click(within(row).getByRole('button', { name: '신사동' }));
    const ranges = (await screen.findAllByTestId('dong-rent-ranges'))[0]!;
    expect(ranges).toHaveTextContent('이 동 전월세 범위');
    expect(within(ranges).getByTestId('rent-range-basis')).toHaveTextContent(RANGE_BASIS_TEXT);
    expect(within(ranges).getAllByTestId('rent-range-row')).toHaveLength(4);
    expect(within(ranges).queryByTestId('rent-range-officetel')).toBeNull();
    expect(within(ranges).getAllByTestId('range-thin').length).toBeGreaterThan(0);
    expect(within(ranges).getAllByTestId('range-thin')[0]).toHaveTextContent('자료 적음');
    fireEvent.click(within(ranges).getAllByTestId('wolse-cell')[0]!);
    const bins = within(ranges).getByTestId('deposit-bins');
    expect(bins).toHaveTextContent('1천만 원 미만');
    expect(bins).toHaveTextContent('3억 원 이상');
  });

  it('전세 모드: 필요한 내 돈 열이 있고, 오피스텔만이면 조건 줄이 오피스텔', async () => {
    setAll(CASH(100000, { listing: { assetTypes: ['apartment'], use: 'jeonse' } }));
    renderAt('/analyze/regions');
    await screen.findByTestId('s12-condition-line', {}, { timeout: 8000 });
    expect(screen.getByTestId('funds-head')).toBeInTheDocument();
    cleanup();
    setAll(CASH(50000, { listing: { assetTypes: ['officetel'], use: 'live' } }));
    renderAt('/analyze/regions');
    const line = await screen.findByTestId('s12-condition-line', {}, { timeout: 8000 });
    expect(line).toHaveTextContent(/^오피스텔 · 매수 후 실거주 · 전용 25~40㎡ · 보유 자산 5억 원/);
    expect(screen.getByTestId('officetel-band-chips')).toBeInTheDocument();
  });
});

describe('P12 S13은 S01 조건을 읽는다', () => {
  it('유형 둘이면 "아파트·오피스텔", 활용 방식 문구도 같다', async () => {
    setAll(
      CASH(100000, {
        listing: { assetTypes: ['apartment', 'officetel'], use: 'wolse' },
        map: { bjd: '1168010600' },
      }),
    );
    renderAt('/analyze/map');
    // P13: '이 동' 탭에 유형별 숫자와 활용 방식
    const panel = await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 });
    expect(within(panel).getByTestId('dong-summary-apartment')).toHaveTextContent('아파트');
    expect(within(panel).getByTestId('dong-summary-officetel')).toHaveTextContent('오피스텔');
    expect(panel).toHaveTextContent('매수 후 월세 놓기');
  });
});

describe('P12 Ctrl K 법정동 검색', () => {
  it('동을 검색해 고르면 그 동 전월세 범위(고른 유형별)', async () => {
    setAll({
      ...emptySections(),
      listing: { assetTypes: ['apartment', 'officetel'], use: 'live' },
    });
    renderAt('/analyze/conditions');
    await screen.findByRole('heading', { name: '어떤 매물을 찾고 계세요?' });
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const input = await screen.findByRole('combobox');
    fireEvent.change(input, { target: { value: '대치' } });
    const opt = await screen.findByRole('option', { name: /대치동.*법정동/ }, { timeout: 5000 });
    fireEvent.click(opt);
    const sum = await screen.findByTestId('dong-summary');
    expect(sum).toHaveTextContent('강남구 대치동');
    await waitFor(() =>
      expect(within(sum).getByTestId('rent-range-apartment')).toBeInTheDocument(),
    );
    expect(within(sum).getByTestId('rent-range-officetel')).toBeInTheDocument();
    expect(within(sum).getByTestId('rent-range-basis')).toHaveTextContent(RANGE_BASIS_TEXT);
  });
});
