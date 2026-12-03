/**
 * P17 화면(실제 public/data): A S10 중앙값 선택지·S11 중앙값 행·원금 배수, B-3 S01 교육 칩, B-4 S12 조건 칩·교육 열·빠진 수·빈 상태,
 * B-5 S13 '이 동' 교육 요약·이 앱 카드 교육 칸·통학구역 레이어 기본 꺼짐·진한 표시 제외, B-6 S14 카드 교육 줄. 지도 그리기는 가짜 MapView.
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
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { forbiddenIn } from '../src/lib/wording';
import { EDU_EMPTY_TEXT } from '../src/pages/analyze/S12Education';

vi.mock('../src/features/map/map/MapView', () => ({
  default: () => <div data-testid="map-mock" />,
}));

const DATA = path.resolve(__dirname, '../public/data');
const read = (...p: string[]) => fs.readFileSync(path.join(DATA, ...p), 'utf8');
const files: Record<string, string> = {
  '/data/rules.json': read('rules.json'),
  '/data/rates.json': read('rates.json'),
  '/data/indices.json': read('indices.json'),
};
for (const k of ['mortgage', 'credit', 'deposit', 'savings'])
  files[`/data/products/${k}.json`] = read('products', `${k}.json`);
for (const k of [
  'rent-compare',
  'complexes',
  'index',
  'estimates',
  'gosi',
  'trades',
  'officetels',
  'officetels-complexes',
  'officetel-estimates',
  'officetel-rent-compare',
  'rent-ranges',
  'complex-pnu-overrides',
  'complex-education',
])
  files[`/data/gangnam/${k}.json`] = read('gangnam', `${k}.json`);
files['/data/gangnam/school-zones.geojson'] = read('gangnam', 'school-zones.geojson');
for (const k of [
  'layers/apartments.geojson',
  'base/bjd.geojson',
  'manifest.json',
  'notices.json',
  'projects.json',
  'feed.json',
  'SNAPSHOT.json',
  'snapshot-summary.json',
])
  files[`/data/map/${k}`] = read('map', ...k.split('/'));

const EDU = JSON.parse(files['/data/gangnam/complex-education.json']!) as {
  complexes: { id: string; bjd_code: string; elem: { zone: { name: string } | null } }[];
};

let requested: string[] = [];
beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), recent: [], updatedAt: null, favorites: [] });
  useAppLayer.setState({
    bjd: null,
    points: [],
    noLocation: [],
    dongs: [],
    zoneLayer: null,
    zones: null,
  });
  useMapStore.setState({ selected: null });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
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

const renderAt = (url: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [url] })} />);
const setAll = (s: AnalysisSections) => useAnalysisStore.setState({ ...pickSections(s) });
const st = () => useAnalysisStore.getState();
const T = { timeout: 8000 };
/** 시나리오 ②: 보유 자산 10억, 대출 없음, 전세, 30평대 */
const S2 = (p: Partial<AnalysisSections> = {}): AnalysisSections => ({
  ...emptySections(),
  funding: { cashMan: 100000, disposableAssetsMan: 0, loanChoice: 'none' },
  listing: { assetTypes: ['apartment'], use: 'jeonse' },
  ...p,
});

describe('P17 A S10·S11 KOSPI 과거 중앙값', () => {
  it('S10 기간에 중앙값 선택지, 고르면 basis 저장 / S11 표에 KOSPI 10년 아래 중앙값 행, 100% 넘는 총 상승률은 원금 배수', async () => {
    setAll({
      ...EXAMPLE_SECTIONS,
      assumptions: { mortgageRatePct: 4.5 },
      opportunity: { benchmark: { kind: 'index', series: 'kospi', years: 5 } },
    });
    renderAt('/analyze/opportunity');
    const tab = await screen.findByTestId('index-tab', {}, T);
    const med = await within(tab).findByRole('radio', { name: /5년 연평균의 과거 중앙값/ }, T);
    expect(med.textContent).toContain('한 달씩 옮겨 가며 잰 값의 가운데 값이에요');
    fireEvent.click(med);
    expect(st().opportunity.benchmark).toEqual({
      kind: 'index',
      series: 'kospi',
      years: 5,
      basis: 'rolling5_median',
    });
    cleanup();
    // S11: 3년 기준(총 필요 상승률 100% 넘음) → 원금 배수
    setAll({
      ...EXAMPLE_SECTIONS,
      assumptions: { mortgageRatePct: 4.5 },
      opportunity: { benchmark: { kind: 'index', series: 'kospi', years: 3 } },
    });
    renderAt('/analyze/required-return');
    const table = await screen.findByTestId('benchmark-table', {}, T);
    const keys = [...table.querySelectorAll('tbody tr')].map((r) => (r as HTMLElement).dataset.row);
    expect(keys.indexOf('kospi_median')).toBe(keys.indexOf('kospi_10') + 1);
    const medRow = table.querySelector('tr[data-row="kospi_median"]')!;
    expect(medRow.textContent).toMatch(/KOSPI 5년 연평균의 과거 중앙값\(\+5\.31%, 지난 \d+년\)/);
    expect(screen.getByTestId('g-total-multiple').textContent).toMatch(/^\(원금의 \d+\.\d{2}배\)$/);
    expect(forbiddenIn(table.textContent ?? '')).toEqual([]);
  });
});

describe('P17 B-3 S01 교육 칩', () => {
  it('기본값 표시, 기준 칩 저장, 판정 방식(통학구역) 문구, 어린이집·유치원은 자료 확보 전, 준비 중 없음', async () => {
    renderAt('/analyze/conditions');
    await screen.findByRole('heading', { name: '어떤 매물을 찾고 계세요?' });
    fireEvent.click(screen.getByRole('button', { name: /교육·인프라/ }));
    const edu = await screen.findByTestId('education-prefs');
    expect(edu).toHaveTextContent('기본값은 화면 기본값이에요(바꿀 수 있어요)');
    expect(edu).not.toHaveTextContent('준비 중');
    const elem = within(edu).getByTestId('edu-item-elementary');
    expect(within(elem).getByRole('radio', { name: /300m/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(elem).toHaveTextContent('직선거리 기준');
    await waitFor(() =>
      expect(within(elem).getByTestId('edu-rule-elementary')).toHaveTextContent(
        '판정 방식: 통학구역',
      ),
    );
    expect(within(elem).getByTestId('edu-rule-elementary')).toHaveTextContent(
      '실제 배정은 교육지원청에 확인해야 해요',
    );
    // 기준 칩을 누르면 그 항목이 기준과 함께 저장된다
    fireEvent.click(within(elem).getByRole('radio', { name: /400m/ }));
    fireEvent.click(
      within(within(edu).getByTestId('edu-item-academy')).getByRole('radio', { name: /200곳/ }),
    );
    expect(st().preferences.education).toEqual([
      { key: 'elementary', threshold: 400 },
      { key: 'academy', threshold: 200 },
    ]);
    const cc = within(edu).getByTestId('edu-item-childcare');
    expect(cc).toHaveTextContent('자료 확보 전 — 판정하지 않아요');
    expect(within(cc).getByRole('checkbox')).toBeDisabled();
    expect(forbiddenIn(edu.textContent ?? '')).toEqual([]);
  });
});

describe('P17 B-4 S12 교육 조건', () => {
  it(
    '조건 줄 칩, 동 펼침의 교육 열(기본 보임)·빠진 수·이 동 교육 시설',
    { timeout: 20000 },
    async () => {
      setAll(
        S2({
          preferences: {
            education: [
              { key: 'elementary', threshold: 300 },
              { key: 'academy', threshold: 100 },
            ],
          },
        }),
      );
      renderAt('/analyze/regions');
      const cond = await screen.findByTestId('s12-edu-conditions', {}, T);
      expect(
        within(cond)
          .getAllByTestId('s12-edu-chip')
          .map((c) => c.textContent),
      ).toEqual(['초품아 300m', '학원 100곳']);
      expect(cond).toHaveTextContent('걸어서 재는 거리가 아니에요');
      const table = await screen.findByTestId('regions-table', {}, T);
      const row = await waitFor(() => {
        const r = table.querySelector('tr[data-bjd="1168010600"]');
        expect(r).not.toBeNull();
        return r as HTMLElement;
      }, T);
      fireEvent.click(within(row).getByRole('button', { name: '대치동' }));
      const detail = (await screen.findAllByTestId('row-detail', {}, T))[0]!;
      expect(within(detail).getByTestId('dong-edu-excluded')).toHaveTextContent(
        /교육 조건으로 빠진 단지 \d+곳/,
      );
      expect(within(detail).getByTestId('dong-edu-summary')).toHaveTextContent(
        /초등학교 \d+곳 · 중학교 \d+곳/,
      );
      // 고른 항목(초품아·학원)의 열은 기본 보임
      const picker = within(detail).getByTestId('edu-column-picker');
      expect(within(picker).getByTestId('edu-col-elem')).toBeChecked();
      expect(within(picker).getByTestId('edu-col-academy')).toBeChecked();
      expect(within(picker).getByTestId('edu-col-library')).not.toBeChecked();
      const cells = within(detail).queryAllByTestId('edu-cell-elem');
      if (cells.length) expect(cells[0]!.textContent).toMatch(/\d+m/);
      expect(forbiddenIn(detail.textContent ?? '')).toEqual([]);
    },
  );

  it(
    '빈 상태: 교육 조건 때문에 모두 빠지면 항목별 수와 한 단계 넓히기 칩',
    { timeout: 20000 },
    async () => {
      setAll(
        // 20평대·초품아 200m·중학교 500m: 가격 조건 맞는 31곳이 모두 교육 조건으로 빠진다(2026-11-16 자료)
        S2({
          regions: { band: '20' },
          preferences: {
            education: [
              { key: 'elementary', threshold: 200 },
              { key: 'middle_walk', threshold: 500 },
            ],
          },
        }),
      );
      renderAt('/analyze/regions');
      const empty = await screen.findByTestId('s12-edu-empty', {}, T);
      expect(empty).toHaveTextContent(EDU_EMPTY_TEXT);
      expect(within(empty).getByTestId('edu-empty-by-key').textContent).toMatch(/초품아 \d+/);
      fireEvent.click(within(empty).getByTestId('edu-widen-elementary'));
      expect(st().preferences.education?.[0]).toEqual({ key: 'elementary', threshold: 300 });
      expect(screen.queryByTestId('s12-empty')).toBeNull();
    },
  );
});

describe('P17 B-5·B-6 S13·S14', () => {
  it("S13: '이 동' 교육 요약·만족 단지 수, 카드 교육 칸(출처·통학구역 참고), 통학구역 레이어 기본 꺼짐, 교육 빠진 단지는 초록 아님", async () => {
    setAll(
      S2({
        map: { bjd: '1168010600' },
        preferences: { education: [{ key: 'elementary', threshold: 200 }] },
      }),
    );
    renderAt('/analyze/map?bjd=1168010600');
    await waitFor(() => expect(useAppLayer.getState().points.length).toBeGreaterThan(0), T);
    await waitFor(() => expect(useAppLayer.getState().zoneLayer).not.toBeNull(), T);
    // 레이어 기본 꺼짐, 고른 단지가 없으면 그릴 도형 없음
    expect(useAppLayer.getState().zoneLayer!.on).toBe(false);
    expect(useAppLayer.getState().zones?.features.length ?? 0).toBe(0);
    // '이 동' 탭
    const { dongPanel, card, points } = useAppLayer.getState();
    const panel = render(<>{dongPanel}</>);
    // P18: 지도 화면도 같은 패널을 그릴 수 있어 이 렌더 안에서만 찾는다
    const ep = within(panel.container).getByTestId('dong-edu-panel');
    expect(ep).toHaveTextContent(/초등학교 \d+곳 · 중학교 \d+곳/);
    expect(ep).toHaveTextContent(/교육 조건\(초품아 200m\)/);
    // P18 B-1 숫자 이름 두 개
    expect(ep).toHaveTextContent(/교육 조건만 만족한 단지 \d+곳\(가격 무관\)/);
    expect(ep).toHaveTextContent(/가격·교육 조건을 모두 만족한 단지 (\d+곳|자금 계획 전)\(추정 중심 기준\)/);
    panel.unmount();
    // 초품아 200m을 넘는 단지는 '조건 맞음'이 아니다
    const byId = new Map(
      (
        JSON.parse(files['/data/gangnam/complex-education.json']!) as {
          complexes: {
            id: string;
            elem: { zone: { dist_m: number } | null; nearest: { dist_m: number } | null };
          }[];
        }
      ).complexes.map((c) => [c.id, c]),
    );
    for (const p of points.filter((x) => x.status === 'green')) {
      const e = byId.get(p.complexId)!;
      expect((e.elem.zone ?? e.elem.nearest)!.dist_m).toBeLessThanOrEqual(200);
    }
    // 카드 교육 칸
    const p = points.find((x) => x.bjd === '1168010600' && byId.get(x.complexId)?.elem.zone)!;
    const c = render(<>{card(p)}</>);
    const ec = c.getByTestId('card-edu');
    expect(c.getByTestId('card-edu-elem').textContent).toMatch(/\(통학구역\)/);
    expect(c.getByTestId('card-edu-elem').textContent).toMatch(/전국초중등학교위치표준데이터/);
    expect(c.getByTestId('card-edu-zone-note')).toHaveTextContent(
      '실제 배정은 교육지원청에 확인해야 해요',
    );
    expect(c.getByTestId('card-edu-academy').textContent).toMatch(/1km [\d,]+곳/);
    expect(ec).toHaveTextContent('걸어서 재는 거리가 아니에요');
    // 출처 기관명(고유명사 '한국교육시설안전원')은 src/config/wordingAllowlist.ts 예외로 빠진다(P18 B-3)
    expect(forbiddenIn(ec.textContent ?? '')).toEqual([]);
    c.unmount();
    // 레이어를 켜면 구역을 받아 그린다
    useAppLayer.getState().zoneLayer!.toggle();
    await waitFor(
      () => expect(useAppLayer.getState().zones?.features.length ?? 0).toBeGreaterThan(0),
      T,
    );
    expect(requested).toContain('/data/gangnam/school-zones.geojson');
    expect(requested.every((u) => u.startsWith('/data/'))).toBe(true);
  });

  it('S14: 카드에 교육 한 줄', async () => {
    const withZone = EDU.complexes.find((c) => c.id.startsWith('kapt:') && c.elem.zone)!;
    setAll(S2());
    useAnalysisStore.setState({
      favorites: [
        {
          key: `complex:${withZone.id}`,
          kind: 'complex',
          id: withZone.id,
          bjd_code: withZone.bjd_code,
          area_band: '30',
          memo: '',
          added_at: '2026-11-16T00:00:00Z',
          order: 0,
        },
      ],
    });
    renderAt('/analyze/favorites');
    const line = await screen.findByTestId('fav-edu', {}, T);
    expect(line.textContent).toMatch(/^초 .+ [\d,]+m\(통학구역\) · 중 [\d,]+m · 학원 1km [\d,]+곳/);
  });
});
