/** A05-1 단지 카드: 가격 세 종류·주의 줄 네 가지·모르는 값·공시가격 있음/준비 중·조건별 문장·직선거리 표기·번호·점수 없음·고시 칩(사실 파일 지연) */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ComplexCard from '../../../src/app/listup/ComplexCard';
import { resetFactsCache } from '../../../src/app/listup/useComplexFacts';
import { LIST_COPY as C } from '../../../src/app/listup/listCopy';
import { forbiddenIn } from '../../../src/lib/wording';
import type { CondResult, ListupConditionDef, ListupCondId, ListupItem } from '../../../src/engine/listup/types';
import { CONDITIONS, REGULATIONS, money, row } from '../../listup/helpers';
import { regulationById } from '../../../src/data/regulations';

const defs = new Map<ListupCondId, ListupConditionDef>(CONDITIONS.conditions.map((c) => [c.id, c]));
const cond = (id: ListupCondId, state: CondResult['state'], x: Partial<CondResult> = {}): CondResult => ({ id, state, fact_ids: [], threshold: defs.get(id)?.threshold ?? null, ...x });
const base = (x: Partial<ListupItem> = {}): ListupItem => ({
  cx_id: 'kapt:A1',
  url_id: 'kapt-A1',
  name: '테스트단지',
  bjd: '1168010600',
  dong_name: '대치동',
  type: 'apt',
  fitAreas: ['30'],
  priceBasis: { kind: 'estimate', area: '30', p50: 150_000, low80: 140_000, high80: 160_000, asOf: '2026-10', grade: 'A' },
  conds: [
    cond('price_margin', 'met', { value: 160_000, area: '30' }),
    cond('station_near', 'met', { value: 320 }),
    cond('large_complex', 'unmet', { value: 742 }),
    cond('school_near', 'unknown', { value: null }),
    cond('fee_level', 'no_threshold'),
  ],
  metCount: 2,
  unmetCount: 1,
  unknownCount: 1,
  mustUnknown: [],
  priceGroup: 'known_fit',
  ...x,
});
const master = row('kapt:A1', { households: 742, approved_year: 2005, summary: { pubprice_year: 2026, pubprice_median_main: 1_234_000_000 } });

const FACTS = {
  cx_id: 'kapt:A1',
  url_id: 'kapt-A1',
  built_at: '2026-12-01',
  data_as_of: {},
  facts: [
    { id: 'gosi.coverage', value: 'in', unit: 'in/out', source: 's', as_of: '2026-11-15', status: 'ok' },
    { id: 'gosi.daechi-eunma.stage', value: '3/9단계 정비구역 지정·정비계획 결정', unit: '단계', source: 's', as_of: '2026-10-06', status: 'ok' },
    { id: 'trade.30.recent.1', value: { contract_date: '2026-10-31', area_m2: 84, floor: 14, price_man: 150_000 }, unit: '만원', source: 's', as_of: '2026-11', status: 'ok' },
  ],
};
const PROJECTS = { projects: [{ id: 'daechi-eunma', name: '은마아파트 재건축', sources: [{ title: '고시', url: 'https://example.go.kr/a.pdf', date: '2025-01-01' }] }] };

beforeEach(() => {
  resetFactsCache();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('complex-facts/kapt-A1.json')) return new Response(JSON.stringify(FACTS), { status: 200 });
      if (url.includes('future-projects.json')) return new Response(JSON.stringify(PROJECTS), { status: 200 });
      return new Response('nf', { status: 404 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(item: ListupItem, opts: { row?: typeof master | undefined; use?: string | null; m?: ReturnType<typeof money> | null } = {}) {
  render(
    <MemoryRouter>
      <ComplexCard
        item={item}
        row={'row' in opts ? opts.row : master}
        defs={defs}
        money={opts.m === undefined ? money(170_000, 190_000) : opts.m}
        use={opts.use ?? null}
        condAsOf={{ station_near: '2026-11-11' }}
        landPermit={regulationById(REGULATIONS, 'land-permit-seoul-apt')}
        onCheck={() => {}}
      />
    </MemoryRouter>,
  );
  return screen.getByTestId('complex-card');
}

describe('A05-1 ComplexCard', () => {
  it('제목 h3·유형 배지·기본 줄·맞는 평형대', () => {
    const c = show(base());
    expect(within(c).getByRole('heading', { level: 3 }).textContent).toBe('테스트단지');
    expect(within(c).getByTestId('card-type').textContent).toBe('아파트');
    expect(within(c).getByTestId('card-basics').textContent).toBe('대치동 · 742세대 · 2005년 준공');
    expect(within(c).getByTestId('card-areas').textContent).toContain('30평대');
  });
  it('가격 세 종류: 추정(80% 범위, /pro와 같은 범위 표기) · 실거래 중앙값 · 확인 불가', () => {
    let c = show(base());
    expect(within(c).getByTestId('card-price').textContent).toContain('시세 추정(30평대) 약 15억 (80% 범위 14억~16억 원)');
    expect(c.querySelector('[data-testid="est-range"]')!.getAttribute('data-lo')).toBe(String(140_000 * 10_000));
    cleanup();
    c = show(base({ priceBasis: { kind: 'trades', area: '30', median: 95_000, count: 4, from: '2024-12-01', to: '2026-12-01' } }));
    expect(within(c).getByTestId('card-price').textContent).toContain('최근 실거래 중앙값(30평대, 4건, 2024-12~2026-12) 약 9.5억');
    cleanup();
    c = show(base({ priceBasis: { kind: 'unknown', area: '30', reason: 'no_estimate_no_trades' } }));
    expect(within(c).getByTestId('card-price').textContent).toContain("가격 확인 불가 ? · 시세 추정·실거래 부족");
  });
  it('예산 여유 문장 + 돈 구간이 확인 전 규칙이라 "확인 전" 배지', () => {
    const c = show(base());
    const m = within(c).getByTestId('card-margin');
    expect(m.textContent).toContain('예산 구간 아래쪽(약 17억)보다 약 1억 낮아요');
    expect(m.textContent).not.toMatch(/상한까지/);
    expect(within(m).getByTestId('card-rule-badge').getAttribute('data-rule-mark')).toBe('unverified');
  });
  it('A06-0 A-2 예산 여유: 아래쪽을 넘으면 위쪽까지 들어오는지 함께', () => {
    let c = show(base(), { m: money(150_000, 190_000) });
    expect(within(c).getByTestId('card-margin').textContent).toContain('예산 구간 아래쪽보다 약 1억 높아요. 구간 위쪽(약 19억)까지는 들어와요');
    cleanup();
    c = show(base(), { m: money(140_000, 155_000) });
    expect(within(c).getByTestId('card-margin').textContent).toContain('예산 구간 아래쪽보다 약 2억 높고, 구간 위쪽(약 15.5억)도 넘어요');
  });
  it('주의 줄 네 가지', () => {
    const c = show(base({ priceNote: 'known_areas_over_budget', unknownAreas: ['40p'], priceGroup: 'unknown_only', ruleStatus: 'verified', type: 'apt', gradeCap: 'B' }), { use: 'live' });
    const kinds = within(c).getAllByRole('listitem').filter((x) => x.hasAttribute('data-caution')).map((x) => x.getAttribute('data-caution'));
    expect(kinds).toEqual(['over_budget', 'grade_cap', 'land_permit_live']);
    expect(within(c).getByTestId('card-cautions').textContent).toContain('아는 평형은 예산을 넘어요. 40평대 이상은 가격 자료가 없어요.');
    expect(c.querySelector('[data-caution="land_permit_live"] [data-rule-mark]')!.getAttribute('data-rule-mark')).toBe('verified');
    cleanup();
    const c2 = show(base({ priceNote: 'range_overlap' }));
    expect(within(c2).getByTestId('card-cautions').textContent).toBe(C.rangeOverlap);
  });
  it('모르는 값은 "확인 불가 ?"(0·빈칸·"-" 아님), 공시가격 없으면 "준비 중"', () => {
    const c = show(base(), { row: row('kapt:A1') });
    expect(within(c).getByTestId('card-basics').textContent).toBe('대치동 · 세대수 확인 불가 ? · 준공 확인 불가 ?');
    expect(within(c).getByTestId('card-pubprice').textContent).toBe(C.pubPriceNone);
  });
  it('공시가격: 대표 평형 중앙값 + 기준연도 · 국토교통부(호 단위 값 아님)', () => {
    const c = show(base());
    expect(within(c).getByTestId('card-pubprice').textContent).toBe('공시가격(2026) 약 12.3억 · 국토교통부');
  });
  it('조건 요약은 기호와 글자 함께, 펼치면 조건별 문장(직선거리)·판정 안 함은 아래', () => {
    const c = show(base());
    expect(within(c).getByTestId('card-cond-summary').textContent).toContain('맞음 2 · 안 맞음 1 · 모름 1');
    fireEvent.click(within(c).getByTestId('card-conds-toggle'));
    expect(within(c).getByTestId('card-cond-station_near').textContent).toContain('역 가까움 — 직선거리 320m (기준 500m 이내)');
    expect(within(c).getByTestId('card-cond-large_complex').textContent).toContain('대단지 — 742세대 (기준 1,000세대 이상)');
    expect(within(c).getByTestId('card-cond-school_near').textContent).toContain('배정 초등학교 가까움 — 확인 불가 ?');
    expect(within(c).getByTestId('card-cond-station_near').textContent).toContain('기준 2026-11-11');
    expect(within(c).getByTestId('card-cond-fee_level').textContent).toBe('판정 안 함: 관리비 부담 적음(기준 미정)');
    const states = [...c.querySelectorAll('[data-testid="card-conds-list"] [data-state]')].map((x) => x.textContent);
    expect(states).toEqual(['✓맞음', '✓맞음', '✗안 맞음', '?확인 불가']);
  });
  it('걷는 말·번호·점수·금지어 없음', () => {
    const c = show(base());
    fireEvent.click(within(c).getByTestId('card-conds-toggle'));
    const t = c.textContent ?? '';
    expect(t).not.toMatch(/도보|걸어서|분 거리|점수|순위|1위/);
    expect(forbiddenIn(t)).toEqual([]);
    expect(t).not.toMatch(/NaN|undefined/);
  });
  it('화면에 들어오면 사실 파일 → 고시 칩(사업 이름·단계·원문 새 창)·최근 실거래, 설명 자리는 빈 채로', async () => {
    const c = show(base());
    await waitFor(() => expect(within(c).getByTestId('card-gosi-chip').textContent).toContain('은마아파트 재건축 · 3/9단계'));
    const a = within(c).getByTestId('card-gosi-chip').querySelector('a')!;
    expect([a.getAttribute('target'), a.getAttribute('rel')]).toEqual(['_blank', 'noopener noreferrer']);
    fireEvent.click(within(c).getByTestId('card-trades-toggle'));
    expect(within(c).getByTestId('card-trades').textContent).toBe('2026-10 · 14층 · 15억 원');
    expect(within(c).getByTestId('card-explain').textContent).toBe('');
    expect(within(c).getByTestId('card-detail').getAttribute('href')).toBe('/complex/kapt-A1');
  });
});
