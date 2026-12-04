/**
 * DS12-C C1(D598) 개발 계획 패널 — 자료(plans.json)·순수 규칙(planView)·화면(PlanPanel)·세 입구(같은 openPlan).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RedevPlansFileSchema, type RedevPlan, type RedevPlansFile } from '../../src/data/redevPlans';
import { plansOf } from '../../scripts/redev/plans';
import { planView } from '../../src/app/v2/list/planView';
import PlanPanel from '../../src/app/v2/list/PlanPanel';
import PlanList from '../../src/app/v2/list/PlanList';
import RedevBox from '../../src/app/v2/list/RedevBox';
import { redevView } from '../../src/app/v2/list/redevView';
import { closePlan, planOpenId } from '../../src/app/v2/list/planOpen';
import { resetPlans } from '../../src/app/v2/list/planData';
import { resetFutureFiles } from '../../src/app/v2/list/futureSources';
import { plainPlan as P } from '../../src/copy/plainPlan';
import { BANNED_WORDS } from '../../src/copy/glossary';
import { checkPlain } from '../../src/copy/check';
import { isOfficialUrl } from '../../src/domain/officialUrl';
import type { ComplexFactsFile } from '../../src/engine/facts/types';
import type { RedevProject } from '../../src/data/redev';

const ROOT = path.resolve(__dirname, '../..');
const read = <T,>(p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;
const FILE = read<RedevPlansFile>('public/data/gangnam/redev/plans.json');
const FUTURE = read<{ projects: { id: string; numbers: Record<string, { value: number } | null> }[] }>('public/data/gangnam/future-projects.json');
const byName = (n: string) => FILE.plans.find((p) => p.name.startsWith(n))!;
/** 지시의 평가·예측 말 + 새 화면 금지어 */
const PLAN_BANNED = ['호재', '수혜', '기대', '완공 예정', '오를', ...BANNED_WORDS];

const fetchFake = (url: string) => {
  const f = url.includes('plans.json') ? 'public/data/gangnam/redev/plans.json' : url.includes('future-projects') ? 'public/data/gangnam/future-projects.json' : url.includes('massing/index') ? 'public/data/massing/index.json' : url.includes('projects.geojson') ? 'public/data/gangnam/redev/projects.geojson' : null;
  if (!f || !fs.existsSync(path.join(ROOT, f))) return Promise.resolve(new Response('', { status: 404 }));
  return Promise.resolve(new Response(fs.readFileSync(path.join(ROOT, f), 'utf8'), { status: 200 }));
};

beforeEach(() => {
  resetPlans();
  resetFutureFiles();
  closePlan();
  vi.stubGlobal('fetch', vi.fn((u: string) => fetchFake(String(u))));
});
afterEach(() => {
  vi.unstubAllGlobals();
  closePlan();
});

describe('C1 자료 plans.json', () => {
  it('형식이 맞고 정비사업 28곳 — 링크는 모두 https .go.kr', () => {
    RedevPlansFileSchema.parse(FILE);
    expect(FILE.plans).toHaveLength(28);
    for (const p of FILE.plans) {
      for (const s of p.sources) if (s.url) expect(isOfficialUrl(s.url), s.url).toBe(true);
      if (p.official_url) expect(isOfficialUrl(p.official_url)).toBe(true);
    }
  });
  it('지금까지에 자료 기준일 뒤 날짜(예정일)가 없다', () => {
    for (const p of FILE.plans) for (const h of p.history) expect(h.date <= FILE.as_of!, `${p.name} ${h.date}`).toBe(true);
    // 도곡개포한신 원자료 이주 시작 2026-07-01(기준일 6월 30일 뒤)은 빠진다
    expect(byName('도곡개포한신').history.some((h) => h.text === '이주 시작')).toBe(false);
  });
  it('은마 계획 숫자 = 미래 사업 고시 숫자(MCP get_complex 계획 숫자와 같은 자료)', () => {
    const e = byName('은마');
    const f = FUTURE.projects.find((x) => x.id === 'daechi-eunma')!;
    expect(e.numbers.floors?.value).toBe(f.numbers.max_floors!.value);
    expect(e.numbers.households?.value).toBe(f.numbers.households!.value);
    expect(e.numbers.far?.value).toBe(f.numbers.far_percent!.value);
    expect(e.numbers.bcr?.value).toBe(f.numbers.bcr_percent!.value);
    expect(e.numbers.households_now?.value).toBe(4424);
    expect(e.numbers.buildings).toBeNull();
  });
  it('원자료 건립세대수 0은 정해지지 않은 값(없음)', () => {
    const rows = [{ A: '9', C: '강남구', D: '가', I: '공동주택재건축', J: '추진위', K: '100', X: '0', N: '45000', U: '46300' }];
    const proj = { id: 'oa22856-9', name: '가', kind: '재건축', stage_known: true, stage_code: 'committee', stage_date: '2023-03-15', zone_id: null, point: null, official_url: null } as unknown as RedevProject;
    const out = plansOf({ rows, projects: [proj], future: [], asOf: '2026-06-30', dataset: { title: 't', page_url: 'https://data.seoul.go.kr/x' } });
    expect(out.plans[0]!.numbers.households).toBeNull();
    expect(out.plans[0]!.numbers.households_now?.value).toBe(100);
    // 46300 = 2026-10-04(기준일 뒤) → 빠짐
    expect(out.plans[0]!.history.map((h) => h.text)).toEqual(['추진위 승인']);
  });
});

describe('C1 순수 규칙 planView', () => {
  it('은마: 숫자 있음 · 9단계 중 4번째(건축 심의) · 지난 ● 3개', () => {
    const v = planView(byName('은마'));
    expect(v.noNumbers).toBe(false);
    expect(v.numbers.find((n) => n.key === 'floors')?.value).toBe('49층');
    expect(v.numbers.find((n) => n.key === 'buildings')?.value).toBe(P.change.unknown);
    expect(v.stepSentence).toBe('9단계 중 4번째예요. 앞으로 5단계가 남았어요.');
    expect(v.steps.filter((s) => s.state === 'passed')).toHaveLength(3);
    expect(v.steps.find((s) => s.state === 'now')?.plain).toBe('건축 심의');
  });
  it('숫자가 하나도 없는 사업 → "구체적인 계획 숫자는 아직 정해지지 않았어요"', () => {
    const p: RedevPlan = { ...byName('일원상록수') };
    expect(p.numbers.floors).toBeNull();
    expect(planView(p).noNumbers).toBe(true);
  });
});

const wrap = (el: React.ReactElement) => render(<div data-ui="v2" className="v2l">{el}</div>);

describe('C1 화면 PlanPanel', () => {
  it('은마: 머리 · 숫자 22px 칸 · ⓘ 출처 · 단계 · 지금까지 3개 + 더보기 · 근거 링크는 .go.kr만 · 금지어 없음', async () => {
    const focus = vi.fn();
    const { container } = wrap(<PlanPanel id={byName('은마').id} desktop onClose={() => undefined} onFocus={focus} />);
    await screen.findByTestId('v2pp-kind');
    expect(screen.getByTestId('v2pp-name').textContent).toContain('은마');
    expect(screen.getByTestId('v2pp-kind').textContent).toBe('재건축 · 건축 심의');
    expect(screen.getByTestId('v2pp-num-floors').getAttribute('data-big')).toBe('1');
    expect(screen.getByTestId('v2pp-num-far').getAttribute('data-big')).toBeNull();
    expect(screen.getByTestId('v2pp-num-households').textContent).toContain('(지금 4,424가구)');
    expect(screen.getByTestId('v2pp-num-buildings').textContent).toContain('확인 불가 ?');
    expect(screen.getAllByTestId('v2pp-hist-row')).toHaveLength(3);
    fireEvent.click(screen.getByTestId('v2pp-hist-more'));
    expect(screen.getAllByTestId('v2pp-hist-row').length).toBeGreaterThan(3);
    for (const a of container.querySelectorAll('a')) expect(isOfficialUrl(a.getAttribute('href')), a.getAttribute('href')!).toBe(true);
    const text = container.textContent ?? '';
    for (const w of PLAN_BANNED) expect(text, w).not.toContain(w);
    expect(checkPlain(container.firstElementChild!)).toEqual([]);
    await waitFor(() => expect(focus).toHaveBeenCalledWith(byName('은마').center));
    expect(screen.getByTestId('v2pp-future')).toBeTruthy();
  });
  it('숫자 없는 사업: 안내 한 줄', async () => {
    wrap(<PlanPanel id={byName('일원상록수').id} desktop onClose={() => undefined} onFocus={() => undefined} />);
    expect((await screen.findByTestId('v2pp-no-numbers')).textContent).toBe(P.change.none);
  });
  it('좁은 창 시트: 손잡이로 절반 ↔ 전체, ✕·Esc로 닫기', async () => {
    const close = vi.fn();
    wrap(<PlanPanel id={byName('은마').id} desktop={false} onClose={close} onFocus={() => undefined} />);
    await screen.findByTestId('v2pp-kind');
    const panel = screen.getByTestId('v2-plan-panel');
    expect(panel.className).toContain('v2pp--mob');
    expect(panel.getAttribute('data-full')).toBeNull();
    fireEvent.click(screen.getByTestId('v2pp-handle'));
    expect(panel.getAttribute('data-full')).toBe('1');
    fireEvent.click(screen.getByTestId('v2pp-handle'));
    expect(panel.getAttribute('data-full')).toBeNull();
    fireEvent.click(screen.getByTestId('v2pp-close'));
    expect(close).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(2);
  });
});

describe('C1 세 입구가 같은 패널(openPlan 하나)', () => {
  it('목록 개발 계획 보기: 사업 이름 → 그 사업 id', async () => {
    wrap(<PlanList onFocus={() => undefined} />);
    const btn = (await screen.findAllByTestId('v2l-plan-open'))[0]!;
    act(() => btn.click());
    expect(planOpenId()).toMatch(/^oa22856-/);
  });
  it('상세 개발 계획 줄: 사업 이름 → 같은 사업 id(은마)', () => {
    const facts = read<ComplexFactsFile>('public/data/gangnam/complex-facts/kapt-A13583507.json');
    wrap(<RedevBox view={redevView(facts)!} desktop />);
    act(() => screen.getByTestId('v2d-redev-open').click());
    expect(planOpenId()).toBe(byName('은마').id);
  });
  it('지도: 개발 계획 구역·점을 누르면 같은 openPlan(사업 id)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/app/v2/list/ListMap.tsx'), 'utf8');
    expect(src).toMatch(/openPlan\(pid\)/);
    // 지도 파일 점마다 사업 id가 있다(패널 자료와 같은 id)
    const geo = read<{ features: { properties: { id: string } }[] }>('public/data/gangnam/redev/projects.geojson');
    const ids = new Set(FILE.plans.map((p) => p.id));
    for (const f of geo.features) expect(ids.has(f.properties.id)).toBe(true);
  });
});
