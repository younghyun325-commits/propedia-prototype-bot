/**
 * P18 화면 테스트(실제 public/data). S15 중개사무소(묶음·10곳 더 보기·담기·하단 바·빈 상태 2종·대표자 없음 링크),
 * S16 통화 준비(전세 모드, 사업 연결 단지), S17 통화 기록(호가 위치·다음 연락·300건 모달·전부 지우기),
 * 네트워크 허용 목록(같은 출처 /data/ 정적 파일만, 즐겨찾기·담은 목록·기록이 요청에 실리지 않음, tel:은 링크만).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetAllDataCaches } from '../src/data/resetData';
import { emptySections, pickSections, useAnalysisStore, type AnalysisSections } from '../src/store/analysis';
import type { Favorite } from '../src/store/favorites';
import { CALL_LOGS_MAX, DEFAULT_SPEAK, callPrepKey, type CallLog } from '../src/store/contacts';
import { S15_NO_BROKER, S15_NO_DATA, S15_PAGE_SIZE, S15_VERIFY_LABEL } from '../src/pages/analyze/S15BrokersPage';
import { S16_STORAGE_NOTE } from '../src/pages/analyze/S16CallPrepPage';
import { S17_CLEAR_TITLE, S17_FULL_TITLE, S17_STORAGE_NOTE } from '../src/pages/analyze/S17CallLogPage';
import { forbiddenIn } from '../src/lib/wording';

const DATA = path.resolve(__dirname, '../public/data');
const read = (...p: string[]) => fs.readFileSync(path.join(DATA, ...p), 'utf8');
const baseFiles: Record<string, string> = {
  '/data/rules.json': read('rules.json'),
  '/data/rates.json': read('rates.json'),
};
for (const k of ['mortgage', 'credit', 'deposit', 'savings']) baseFiles[`/data/products/${k}.json`] = read('products', `${k}.json`);
for (const k of ['rent-compare', 'complexes', 'index', 'estimates', 'gosi', 'trades', 'officetels', 'officetels-complexes', 'officetel-estimates', 'officetel-rent-compare', 'officetel-trades', 'rent-ranges', 'complex-pnu-overrides', 'complex-education', 'brokers', 'brokers-detail', 'bjd-adjacency'])
  baseFiles[`/data/gangnam/${k}.json`] = read('gangnam', `${k}.json`);
for (const k of ['layers/apartments.geojson', 'snapshot-summary.json']) baseFiles[`/data/map/${k}`] = read('map', ...k.split('/'));
let files = { ...baseFiles };

let requested: string[] = [];
beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  files = { ...baseFiles };
  useAnalysisStore.setState({ ...emptySections(), recent: [], updatedAt: null, favorites: [], contactPlan: [], callPrep: {}, callLogs: [] });
  requested = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const u = String(url);
      requested.push(`${u}${init?.body ? ` BODY:${String(init.body)}` : ''}`);
      const body = files[u];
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
const T = { timeout: 10000 };
const fav = (kind: Favorite['kind'], id: string, bjd: string, order: number, band?: string): Favorite => ({
  key: `${kind}:${id}`,
  kind,
  id,
  bjd_code: bjd,
  ...(band ? { area_band: band } : {}),
  added_at: '2026-11-16T00:00:00.000Z',
  order,
});
const EUNMA = fav('complex', 'kapt:A13583507', '1168010600', 0, '30');
const DOGOK = fav('complex', 'kapt:A13527203', '1168011800', 1, '30');
const IBC = fav('officetel', 'OF-1168010100-42737524', '1168010100', 2, 'O2');
const HANYANG7 = fav('complex', 'aptseq:11680-384', '1168011000', 0, '40+');
const setAll = (s: Partial<AnalysisSections>, extra: Record<string, unknown> = {}) =>
  useAnalysisStore.setState({ ...pickSections({ ...emptySections(), ...s }), ...extra });

/** 네트워크 허용 목록: 같은 출처 /data/ 정적 파일만, 본문 없음, 쿼리 없음 */
function expectOnlyStaticData() {
  expect(requested.length).toBeGreaterThan(0);
  for (const r of requested) expect(r).toMatch(/^\/data\/[\w./-]+\.(json|geojson)$/);
}

describe('P18 D S15 중개사무소 찾기', () => {
  it('즐겨찾기 3곳(은마·도곡렉슬·오피스텔): 단지별 묶음, 10곳 더 보기, 담기 → 하단 바, tel: 링크, 네트워크는 정적 파일만', async () => {
    setAll({}, { favorites: [EUNMA, DOGOK, IBC] });
    renderAt('/analyze/agents');
    const groups = await screen.findAllByTestId('broker-group', {}, T);
    expect(groups.map((g) => g.getAttribute('data-key'))).toEqual([EUNMA.key, DOGOK.key, IBC.key]);
    expect(within(groups[0]!).getByTestId('group-name')).toHaveTextContent('은마');
    expect(within(groups[0]!).getByTestId('group-counts')).toHaveTextContent(/단지 안 \d+ · 같은 동 \d+/);
    // 출처·기준일·안내
    expect(screen.getByTestId('s15-source')).toHaveTextContent(/서울시 부동산 중개업소 정보.*기준일 \d{4}-\d{2}-\d{2}/);
    expect(screen.getByText('등록 정보 기준이며 실제 영업 여부는 통화로 확인해 주세요')).toBeInTheDocument();
    // 대치동 사무소는 10곳보다 많다 → 처음 10곳 + 더 보기
    const rows = within(groups[0]!).getAllByTestId('broker-row');
    expect(rows).toHaveLength(S15_PAGE_SIZE);
    fireEvent.click(within(groups[0]!).getByTestId('more'));
    expect(within(groups[0]!).getAllByTestId('broker-row').length).toBeGreaterThan(S15_PAGE_SIZE);
    // 정렬 이름이 화면에 있다
    expect(screen.getByTestId('s15-sort')).toHaveDisplayValue('단지 안 먼저, 그다음 이름순');
    // 전화는 tel: 링크
    const tel = within(groups[0]!).getAllByTestId('broker-tel')[0]!;
    expect(tel.getAttribute('href')).toMatch(/^tel:\d+$/);
    // 담기 전: 다음 비활성
    expect(screen.getByTestId('s15-next')).toBeDisabled();
    expect(screen.getByTestId('s15-count')).toHaveTextContent('연락할 곳 0곳');
    fireEvent.click(within(rows[0]!).getByTestId('broker-add'));
    fireEvent.click(within(within(groups[1]!).getAllByTestId('broker-row')[0]!).getByTestId('broker-add'));
    expect(screen.getByTestId('s15-count')).toHaveTextContent('연락할 곳 2곳');
    expect(screen.getByTestId('s15-next')).toHaveAttribute('href', '/pro/analyze/call-prep');
    expect(screen.getByTestId('s15-next')).toHaveTextContent('다음 · 통화 준비');
    expect(useAnalysisStore.getState().contactPlan.map((c) => c.complexKey)).toEqual([EUNMA.key, DOGOK.key]);
    // 점수·순위·판단 문구 없음(사무소 이름은 고유명사라 빼고 검사)
    const names = screen.getAllByTestId('broker-name').map((n) => n.textContent ?? '');
    let text = document.body.textContent ?? '';
    for (const n of names) text = text.replaceAll(n, '');
    expect(forbiddenIn(text)).toEqual([]);
    // 사무소 목록에는 점수·평점·순위 표시가 없다(화면 설명의 "순위나 점수는 매기지 않아요"는 빼고 목록만)
    let listText = screen.getByTestId('s15-groups').textContent ?? '';
    for (const n of names) listText = listText.replaceAll(n, '');
    expect(listText).not.toMatch(/평점|순위|점수|추천/);
    // 네트워크: /data/ 정적 파일만(즐겨찾기·담은 목록 없음)
    expectOnlyStaticData();
    expect(requested.join(' ')).not.toMatch(/A13583507|OF-1168010100|contact/);
  }, 30000);

  it('대표자가 자료에 없으면 줄 끝 "등록 정보 확인"(서울부동산정보광장, 새 탭, 검색어 없음)', async () => {
    // P21: 공개 파일은 H-03 확인 전이라 대표자 필드가 없는 판([주소, 상태]). 대표자 필드는 있지만 값이 비어 있는 판을 만들어 본다.
    const det = JSON.parse(baseFiles['/data/gangnam/brokers-detail.json']!) as { fields: string[]; details: Record<string, unknown[]> };
    const off = det.fields[0] === 'rep_name' ? 1 : 0;
    files['/data/gangnam/brokers-detail.json'] = JSON.stringify({
      ...det,
      fields: ['rep_name', 'address', 'status'],
      details: Object.fromEntries(Object.entries(det.details).map(([k, d]) => [k, [null, d[off], d[off + 1]]])),
    });
    setAll({}, { favorites: [DOGOK] });
    renderAt('/analyze/agents');
    const g = await screen.findByTestId('broker-group', {}, T);
    const link = within(g).getAllByTestId('broker-verify')[0]!;
    expect(link).toHaveTextContent(S15_VERIFY_LABEL);
    expect(link.getAttribute('href')).toBe('https://land.seoul.go.kr/land/broker/brokerInfo.do');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(within(g).queryAllByTestId('broker-rep')).toHaveLength(0);
  }, 20000);

  it('빈 상태 1: 자료 없음 → "중개사무소 자료 준비 중"과 조회 링크', async () => {
    const f = JSON.parse(baseFiles['/data/gangnam/brokers.json']!);
    files['/data/gangnam/brokers.json'] = JSON.stringify({ ...f, status: 'unavailable', reason: '키 없음', source: null, source_as_of: null, terms: null, brokers: [] });
    setAll({}, { favorites: [EUNMA] });
    renderAt('/analyze/agents');
    const e = await screen.findByTestId('s15-no-data', {}, T);
    expect(e).toHaveTextContent(S15_NO_DATA);
    expect(within(e).getByRole('link')).toHaveAttribute('href', 'https://land.seoul.go.kr/land/broker/brokerInfo.do');
  }, 20000);

  it('빈 상태 2: 같은 동에 사무소 없음 → 안내와 "인접 동 포함" 켜기', async () => {
    const f = JSON.parse(baseFiles['/data/gangnam/brokers.json']!);
    // 은마(대치동) 사무소를 모두 뺀다 → 같은 동 0곳, 인접 동을 켜면 생긴다
    files['/data/gangnam/brokers.json'] = JSON.stringify({ ...f, brokers: f.brokers.filter((b: { bjd_code: string }) => b.bjd_code !== '1168010600') });
    setAll({}, { favorites: [EUNMA] });
    renderAt('/analyze/agents');
    const e = await screen.findByTestId('no-broker', {}, T);
    expect(e).toHaveTextContent(S15_NO_BROKER);
    fireEvent.click(within(e).getByTestId('include-adjacent-btn'));
    const g = screen.getByTestId('broker-group');
    expect(within(g).getAllByTestId('broker-row').length).toBeGreaterThan(0);
    expect(within(g).getByTestId('group-counts')).toHaveTextContent(/인접 동 \d+/);
  }, 20000);
});

describe('P18 E S16 통화 준비', () => {
  it('전세 놓기 + 사업 연결 단지: 스위치 기본값, 조건별 질문, 대본에 꺼진 항목 없음, 직접 추가', async () => {
    const brokers = JSON.parse(baseFiles['/data/gangnam/brokers.json']!).brokers as { id: string; bjd_code: string; name: string }[];
    const b = brokers.find((x) => x.bjd_code === '1168011000')!;
    setAll(
      {
        listing: { assetTypes: ['apartment'], use: 'jeonse' },
        funding: { cashMan: 100000, disposableAssetsMan: 0, loanChoice: 'none' },
        loanCommon: { annualIncomeMan: 9800 },
        opportunity: { jeonseDepositMan: 50000 },
      },
      { favorites: [HANYANG7], contactPlan: [{ complexKey: HANYANG7.key, brokerId: b.id, addedAt: 'x' }] },
    );
    renderAt('/analyze/call-prep');
    fireEvent.click(await screen.findByTestId('s16-tab', {}, T));
    const cond = await screen.findByTestId('s16-conditions', {}, T);
    expect(within(cond).getByTestId('s16-storage-note')).toHaveTextContent(S16_STORAGE_NOTE);
    for (const k of ['complex', 'use', 'budget']) expect(within(cond).getByTestId(`speak-${k}`)).toBeChecked();
    for (const k of ['income', 'assets', 'loanProducts', 'deposit']) expect(within(cond).getByTestId(`speak-${k}`)).not.toBeChecked();
    // 처음 열면 기본값으로 저장(S16 완료 조건)
    await waitFor(() => expect(useAnalysisStore.getState().callPrep[callPrepKey(b.id, HANYANG7.key)]).toBeTruthy(), T);
    const qs = await screen.findByTestId('s16-questions');
    const ids = within(qs).getAllByTestId('question').map((q) => q.getAttribute('data-id'));
    expect(ids).toEqual(expect.arrayContaining(['tenant', 'rent_demand', 'project']));
    const script = () => screen.getByTestId('script-lines').textContent ?? '';
    expect(script()).toMatch(/전세를 놓을 계획/);
    expect(script()).toMatch(/억 원 안팎|천만 원 안팎/);
    expect(script()).not.toMatch(/연소득|보유 자산|보증금은/);
    expect(script()).not.toMatch(/%/);
    // 대본의 질문 순서 = 목록 순서
    const qTexts = within(qs).getAllByTestId('question').map((q) => q.textContent!.replace(/↑↓지우기$/, ''));
    const lines = within(screen.getByTestId('script-lines')).getAllByRole('listitem').filter((l) => l.getAttribute('data-part') === 'questions').slice(1);
    expect(lines.map((l) => l.textContent)).toEqual(qTexts.map((t) => (t.endsWith('?') ? t : `${t}?`)));
    // 직접 추가
    fireEvent.change(within(qs).getByTestId('q-new'), { target: { value: '주차는 몇 대인가요' } });
    fireEvent.click(within(qs).getByTestId('q-add'));
    expect(script()).toMatch(/주차는 몇 대인가요\?/);
    // 소득 켜면 들어간다
    fireEvent.click(within(cond).getByTestId('speak-income'));
    expect(script()).toMatch(/연소득은 1억 원 안팎/);
    // 참고 정보는 대본에 없다
    expect(screen.getByTestId('s16-reference')).toHaveTextContent(/계획·사업 고시/);
    expect(screen.getByTestId('s16-next')).toHaveAttribute('href', '/pro/analyze/call-log');
    expectOnlyStaticData();
  }, 30000);
});

describe('P18 F S17 통화 기록', () => {
  const brokerOf = () =>
    (JSON.parse(baseFiles['/data/gangnam/brokers.json']!).brokers as { id: string; bjd_code: string }[]).find((x) => x.bjd_code === '1168010600')!;
  it('입력 → 단지별 목록·호가 위치·다음 연락, 전부 지우기(즐겨찾기 남음)', async () => {
    const b = brokerOf();
    setAll({}, {
      favorites: [EUNMA],
      contactPlan: [{ complexKey: EUNMA.key, brokerId: b.id, addedAt: 'x' }],
      callPrep: { [callPrepKey(b.id, EUNMA.key)]: { speakToggles: DEFAULT_SPEAK, moveInWhen: '', budgetText: '', questions: [{ id: 'listing', text: 'q', checked: true, custom: false }, { id: 'maintenance', text: 'q', checked: true, custom: false }], updatedAt: '2026-11-16T00:00:00Z' } },
    });
    renderAt('/analyze/call-log');
    const form = await screen.findByTestId('s17-form', {}, T);
    expect(screen.getByTestId('s17-storage-note')).toHaveTextContent(S17_STORAGE_NOTE);
    fireEvent.click(within(form).getByTestId('log-listing-yes'));
    fireEvent.change(within(form).getByTestId('log-asking'), { target: { value: '9999999' } });
    fireEvent.change(within(form).getByTestId('log-next'), { target: { value: '2099-01-02' } });
    fireEvent.click(within(form).getByTestId('log-save'));
    await waitFor(() => expect(useAnalysisStore.getState().callLogs).toHaveLength(1));
    const item = screen.getByTestId('log-item');
    expect(within(item).getByTestId('log-position')).toHaveTextContent(/추정 범위\(.+\)보다 [\d.]+% 위/);
    expect(within(item).getByTestId('log-unasked')).toHaveTextContent('아직 못 물어봄: 관리비');
    expect(screen.getByTestId('upcoming')).toHaveTextContent('2099-01-02');
    // 전부 지우기 → 확인 모달
    fireEvent.click(screen.getByTestId('clear-all'));
    expect(screen.getByRole('dialog')).toHaveTextContent(S17_CLEAR_TITLE);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '전부 지우기' }));
    const s = useAnalysisStore.getState();
    expect(s.callLogs).toEqual([]);
    expect(s.contactPlan).toEqual([]);
    expect(s.callPrep).toEqual({});
    expect(s.favorites).toHaveLength(1);
    expectOnlyStaticData();
  }, 30000);

  it('300건이면 이 앱 확인 모달(브라우저 confirm 아님) 후 오래된 것부터 지운다', async () => {
    const b = brokerOf();
    const confirmSpy = vi.fn();
    vi.stubGlobal('confirm', confirmSpy);
    const old: CallLog[] = Array.from({ length: CALL_LOGS_MAX }, (_, i) => ({
      id: `o${i}`, brokerId: b.id, complexKey: EUNMA.key, callDate: '2026-01-01', listing: null, askingMan: null, unitDong: '', unitFloor: '', unitFacing: '', areaM2: null, moveIn: '', maintenanceMan: null, tenant: null, tenantDepositMan: null, tenantRentMan: null, tenantEnd: '', lien: null, memo: '', nextContactDate: null, createdAt: `2026-01-01T00:00:00.${String(i).padStart(3, '0')}Z`,
    }));
    setAll({}, { favorites: [EUNMA], contactPlan: [{ complexKey: EUNMA.key, brokerId: b.id, addedAt: 'x' }], callLogs: old });
    renderAt('/analyze/call-log');
    const form = await screen.findByTestId('s17-form', {}, T);
    fireEvent.click(within(form).getByTestId('log-save'));
    const dlg = await screen.findByRole('dialog');
    expect(dlg).toHaveTextContent(S17_FULL_TITLE);
    expect(confirmSpy).not.toHaveBeenCalled();
    fireEvent.click(within(dlg).getByRole('button', { name: '오래된 것 지우고 저장' }));
    const logs = useAnalysisStore.getState().callLogs;
    expect(logs).toHaveLength(CALL_LOGS_MAX);
    expect(logs.some((l) => l.id === 'o0')).toBe(false);
  }, 30000);
});
