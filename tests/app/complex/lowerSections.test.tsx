/**
 * A07-2 H 상세 아래쪽 섹션: 교육(직선거리)·통근 세 상태·단지 정보(세대당 주차 조건)·관리비 네 상태·고시 세 상태·중개사무소(최대 10곳·대표자명 없음·정렬 문장)·
 * 지도(늦게 불러오기 — 섹션 밖이면 지도 묶음 안 받음, 범례 글자)·고정 띠(담기·빼기·평형·5곳·리스트와 같은 상태)·a11y·금지 글자(표본 4곳 × 프리셋 4개).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { openList, ready, seed } from '../listup/listHarness';
import { CommuteLine, EducationSection, FeeBlock, GosiSection, InfoSection } from '../../../src/app/complex/sections/InfoSections';
import { COMPLEX_COPY as C } from '../../../src/app/complex/complexCopy';
import { LIST_COPY } from '../../../src/app/listup/listCopy';
import { useAnalysisStore } from '../../../src/store/analysis';
import { forbiddenIn } from '../../../src/lib/wording';
import { loadListupData } from '../../../scripts/listup/loadData';
import type { Fact } from '../../../src/engine/facts/types';
import type { HubFile } from '../../../src/engine/facts/commute';
import { EXCLUDED_RULES } from '../../a11y.test';
import { SAMPLE, SAMPLE_IDS } from './samples';

vi.setConfig({ testTimeout: 60_000 });
afterEach(() => cleanup());
const ROOT = path.resolve(__dirname, '..', '..', '..');
const data = loadListupData(ROOT);
const rowOf = (u: string) => data.master.complexes.find((r) => r.url_id === u)!;
const facts = (u: string) => (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts', `${u}.json`), 'utf8')) as { facts: Fact[] }).facts;
const f = (id: string, value: Fact['value'], extra: Partial<Fact> = {}): Fact => ({ id, value, unit: '', source: 's', as_of: '2026-11', status: 'ok', ...extra });
const wrap = (el: React.ReactNode) => render(<MemoryRouter>{el}</MemoryRouter>);

describe('A07-2 교육·통근·단지 정보·관리비·고시', () => {
  it('교육: 배정 초등학교·중학교·도서관은 "직선거리" 문구, 학원 수', () => {
    wrap(<EducationSection facts={facts(SAMPLE.eunma)} />);
    expect(screen.getByTestId('edu-school').textContent).toBe('배정 초등학교 서울대곡초등학교 · 직선거리 317m');
    expect(screen.getByTestId('edu-library').textContent).toContain('직선거리 235m');
    expect(screen.getByTestId('edu-academy').textContent).toBe('1km 안 학원 1,195곳');
  });
  it('통근 세 상태: 목적지 없음 · 자료 준비 중 · 결과 있음(픽스처)', () => {
    const hub = { id: 'gangnam_station', name: '강남역' };
    const file = (status: HubFile['status']): HubFile => ({ hub_id: hub.id, hub_name: hub.name, status, computed_on: '2026-12-01', source: 'ODsay', basis: '평일 오전 8시', minutes: { 'kapt:A1': 24 }, transfers: { 'kapt:A1': 1 } }) as unknown as HubFile;
    wrap(<CommuteLine cxId="kapt:A1" hub={null} hubFile={null} />);
    expect(screen.getByTestId('commute-line').getAttribute('data-state')).toBe('no_hub');
    cleanup();
    wrap(<CommuteLine cxId="kapt:A1" hub={hub} hubFile={file('empty')} />);
    expect(screen.getByTestId('commute-line').textContent).toBe(C.commutePreparing('강남역'));
    cleanup();
    wrap(<CommuteLine cxId="kapt:A1" hub={hub} hubFile={file('ok')} />);
    expect(screen.getByTestId('commute-line').textContent).toBe('강남역 · 대중교통 추정 약 24분 · 환승 1회 (ODsay · 계산일 2026-12-01)');
  });
  it('단지 정보: 세대당 주차는 주차·세대수 둘 다 있을 때만', () => {
    const eunma = rowOf(SAMPLE.eunma);
    wrap(<InfoSection row={eunma} facts={facts(SAMPLE.eunma)} bands={['20', '30']} today={data.master.built_at} />);
    expect(screen.getByTestId('info-parking').textContent).toBe('주차3,021대 · 세대당 0.68대');
    expect(screen.getByTestId('info-approved').textContent).toMatch(/^준공1979년 08월 · 준공 후 \d+년$/);
    cleanup();
    wrap(<InfoSection row={{ ...eunma, households: null }} facts={[]} bands={[]} today={data.master.built_at} />);
    expect(screen.getByTestId('info-parking').textContent).toBe('주차3,021대');
  });
  it('관리비: 자료 없음(지금) → 준비 중 · ok · partial · stale', () => {
    wrap(<FeeBlock facts={facts(SAMPLE.eunma)} />);
    expect(screen.getByTestId('fee-preparing').textContent).toBe(C.feePreparing);
    cleanup();
    const base = [f('fee.as_of', '2026-10'), f('fee.per_household', 251000), f('fee.ltrf.rate', 12.5)];
    for (const status of ['ok', 'partial', 'stale'] as const) {
      wrap(<FeeBlock facts={[...base, f('fee.per_m2', 2950, { status })]} />);
      const v = screen.getByTestId('fee-values');
      expect(v.textContent).toContain('㎡당 월 2,950원');
      expect(v.textContent).toContain('세대당 월 251,000원');
      expect(v.textContent?.includes(C.feePartial)).toBe(status === 'partial');
      expect(v.textContent?.includes(C.feeStale)).toBe(status === 'stale');
      cleanup();
    }
  });
  it('고시 세 상태: 모으지 않은 동 · 연결 없음 · 사업 단계(세로 목록, 원문 새 창)', async () => {
    wrap(<GosiSection facts={[f('gosi.coverage', 'out')]} />);
    expect(screen.getByTestId('gosi-state').textContent).toBe(C.gosiOut);
    cleanup();
    wrap(<GosiSection facts={[f('gosi.coverage', 'in')]} />);
    expect(screen.getByTestId('gosi-state').textContent).toBe(C.gosiNone);
    cleanup();
    seed('N2c');
    openList(`/complex/${SAMPLE.eunma}`);
    const tl = await screen.findByTestId('gosi-timeline', {}, { timeout: 20_000 });
    expect(tl.querySelector('[aria-current="step"]')?.textContent).toContain('정비구역 지정·정비계획 결정');
    const a = screen.queryByTestId('gosi-original');
    if (a) expect(a.getAttribute('rel')).toContain('noopener');
  });
});

describe('A07-2 중개사무소·지도·고정 띠', () => {
  it('중개사무소: 최대 10곳·가까운 순 문장·대표자명 없음·전화는 tel 링크', async () => {
    seed('N2c');
    openList(`/complex/${SAMPLE.eunma}`);
    const list = await screen.findByTestId('brokers-list', {}, { timeout: 20_000 });
    const rows = within(list).getAllByTestId('broker-row');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(10);
    expect(screen.getByTestId('brokers-sort').textContent).toBe(C.brokersSort);
    expect(screen.getByTestId('complex-sec-brokers').textContent).not.toMatch(/대표|rep_name/);
    const dists = rows.map((r) => Number(/직선거리 ([\d,]+)m/.exec(r.textContent ?? '')?.[1]?.replace(/,/g, '') ?? 'NaN')).filter(Number.isFinite);
    expect(dists).toEqual([...dists].sort((a, b) => a - b));
    for (const t of within(list).queryAllByTestId('broker-tel')) expect(t.getAttribute('href')).toMatch(/^tel:/);
  });
  it('지도: 처음에는 자리 표시만(MapLibre 묶음을 받지 않음) · 범례는 글자', async () => {
    seed('N2c');
    openList(`/complex/${SAMPLE.eunma}`);
    await screen.findByTestId('location-placeholder', {}, { timeout: 20_000 });
    expect(screen.queryByTestId('mini-map')).toBeNull();
    expect(screen.getByTestId('location-show').textContent).toBe(C.mapShow);
    expect(screen.getByTestId('mini-map-legend').textContent).toBe('이 단지맞음여유 없음모름빠짐');
    // 상세 코드가 MapLibre를 정적으로 가져오지 않는다(지도는 MiniMap 지연 묶음에서만)
    for (const file of ['ComplexPage.tsx', 'sections/LocationSection.tsx', 'complexView.ts']) {
      expect(fs.readFileSync(path.join(ROOT, 'src', 'app', 'complex', file), 'utf8')).not.toMatch(/from 'maplibre-gl'|react-map-gl/);
    }
  });
  it('고정 띠: 담기 ↔ 담김, 평형 = 고른 평형대, 리스트와 같은 상태, 5곳 상한 안내', async () => {
    seed('N2c');
    const { r } = openList(`/complex/${SAMPLE.jagok}?area=30`);
    const btn = await screen.findByTestId('complex-cart-toggle', {}, { timeout: 20_000 });
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByTestId('complex-cart-toggle').getAttribute('aria-pressed')).toBe('true'));
    expect(screen.getByTestId('complex-cart-toggle').textContent).toBe(C.barAdded);
    expect(useAnalysisStore.getState().checkCart).toMatchObject([{ cx_id: 'kapt:A10027985', areas: ['30'] }]);
    expect(screen.getByTestId('complex-cart-request').textContent).toBe('확인 요청하기 1/5');
    await r.navigate('/list?more1=20');
    await ready();
    const card = await waitFor(() => {
      const c = screen.getAllByTestId('complex-card').find((x) => x.getAttribute('data-cx') === 'kapt:A10027985');
      if (!c) throw new Error('카드 없음');
      return c;
    });
    expect(within(card).getByTestId('card-check').getAttribute('aria-pressed')).toBe('true');
    // 빼기
    await r.navigate(`/complex/${SAMPLE.jagok}`);
    fireEvent.click(await screen.findByTestId('complex-cart-toggle'));
    await waitFor(() => expect(useAnalysisStore.getState().checkCart).toHaveLength(0));
    // 5곳 상한
    useAnalysisStore.setState({ checkCart: [1, 2, 3, 4, 5].map((i) => ({ cx_id: `kapt:X${i}`, url_id: `kapt-X${i}`, name: `x${i}`, areas: [], added_at: '2026-12-01T00:00:00.000Z' })) });
    fireEvent.click(await screen.findByTestId('complex-cart-toggle'));
    expect((await screen.findByTestId('complex-cart-toast')).textContent).toBe(LIST_COPY.cartFull);
  });
  it('retired·찾을 수 없음 화면에는 띠가 없다', async () => {
    seed('N2c');
    openList('/complex/kapt-ZZZZ');
    await screen.findByTestId('complex-not-found', {}, { timeout: 20_000 });
    expect(screen.queryByTestId('complex-cart-bar')).toBeNull();
  });
});

describe('A07-2 표본 4곳 × 프리셋 4개: 금지 글자·a11y', () => {
  for (const preset of ['N1c', 'N2c', 'N3c', 'N4c'])
    it(preset, async () => {
      for (const id of SAMPLE_IDS) {
        seed(preset);
        openList(`/complex/${id}`);
        const page = await screen.findByTestId('complex-page', {}, { timeout: 20_000 });
        await waitFor(() => expect(screen.getByTestId('complex-sec-brokers')).toBeTruthy(), { timeout: 20_000 });
        await waitFor(() => expect(page.querySelector('[data-testid="complex-sec-rules"] [data-testid="rules-list"]')).toBeTruthy());
        const text = page.textContent ?? '';
        const bad = /NaN|undefined|\[object|Infinity|도보|걸어서|년 차|대표 /.exec(text);
        expect(bad ? text.slice(Math.max(0, bad.index - 40), bad.index + 30) : null, `${preset} ${id}`).toBeNull();
        // 고유명사(사무소·학교·단지 이름 — data-role="name")는 금지어 검사에서 뺀다(P18 wordingAllowlist와 같은 이유)
        const clone = page.cloneNode(true) as HTMLElement;
        clone.querySelectorAll('[data-role="name"]').forEach((n) => n.remove());
        expect(forbiddenIn(clone.textContent ?? ''), `${preset} ${id}`).toEqual([]);
        if (id === SAMPLE.eunma || id === SAMPLE.officetel) {
          const res = await axe(page, { rules: Object.fromEntries(Object.keys(EXCLUDED_RULES).map((k) => [k, { enabled: false }])) });
          expect(res.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 100)}`), `${preset} ${id}`).toEqual([]);
        }
        cleanup();
      }
    });
});
