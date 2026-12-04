/**
 * DS10 S8(D536) 미래 모습: 이름 바꿈("계획대로 지어지면" → "미래 모습") · 조감도·배치도는 공식 기관 주소만(정비사업 ↔ 미래 사업은 정보몽땅 cafeId) ·
 * 없으면 "조감도 자료를 모으고 있어요" · 상세에서 지도 미래 모습 열기 · 지도 [지금 | 미래 모습] · 미래 묶음은 누를 때 받음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { cafeIdOf, futureSourcesFor, notSeen, resetFutureFiles, type FutureFiles } from '../../src/app/v2/list/futureSources';
import { futureFeatures } from '../../src/app/v2/list/futureView';
import { parseMapPrefs } from '../../src/app/v2/list/listV2Model';
import { resetMapPrefsCache } from '../../src/app/v2/list/mapPrefs';
import RedevBox from '../../src/app/v2/list/RedevBox';
import FitLegend from '../../src/app/v2/list/FitLegend';
import { redevView } from '../../src/app/v2/list/redevView';
import { FUTURE_VIEW_LABEL } from '../../src/features/map/future/ids';
import { PLAN_OUTLOOK_COPY as PLAN_COPY } from '../../src/lib/prosConsCopy';
import { plainZoning as Z } from '../../src/copy/plainZoning';
import { plainList as L } from '../../src/copy/plainList';

const ROOT = process.cwd();
const pub = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', p.replace(/^\//, '')), 'utf8'));
const files: FutureFiles = { projects: pub('/data/gangnam/future-projects.json').projects, massing: pub('/data/massing/index.json').projects };
const EUNMA_URL = 'https://cleanup.seoul.go.kr/cafe/mastr-cleanup-bsnsSumry/execute.do?cafeId=680100002017E89&stepSeCode=101&div=sceImage';

afterEach(() => {
  vi.unstubAllGlobals();
  resetFutureFiles();
  resetMapPrefsCache();
  localStorage.clear();
});

describe('DS10 S8 이름', () => {
  it('"계획대로 지어지면" → "미래 모습"(옛 지도 단추·계획 단추·새 지도 전환)', () => {
    expect(FUTURE_VIEW_LABEL.plan).toBe('미래 모습');
    expect(PLAN_COPY.view3d).toContain('미래 모습');
    expect(PLAN_COPY.viewPlan).toContain('미래 모습');
    expect(L.map3d.futureViews.future).toBe('미래 모습');
    expect(JSON.stringify([L, Z, PLAN_COPY])).not.toContain('계획대로 지어지면');
  });
});

describe('DS10 S8 조감도·배치도 찾기', () => {
  it('cafeId(바로·cntntsUrl 안쪽)', () => {
    expect(cafeIdOf(EUNMA_URL)).toBe('680100002017E89');
    expect(cafeIdOf('https://cleanup.seoul.go.kr/cafe/mainIndx.do?cntntsUrl=' + encodeURIComponent(EUNMA_URL))).toBe('680100002017E89');
    expect(cafeIdOf(null)).toBeNull();
  });
  it('은마: cafeId로 미래 사업을 찾아 조감도·배치도(공식)·미래 모습', () => {
    const s = futureSourcesFor({ name: '은마아파트', url: EUNMA_URL }, files);
    expect(s.futureId).toBe('daechi-eunma');
    expect(s.rendering).toMatch(/^https:\/\/cleanup\.seoul\.go\.kr\//);
    expect(s.layout).toMatch(/\.go\.kr\//);
  });
  it('자료 없는 사업은 모두 null · 공식이 아닌 주소는 버림', () => {
    expect(futureSourcesFor({ name: '개포현대2차', url: null }, files)).toEqual({ rendering: null, layout: null, futureId: null });
    const fake: FutureFiles = { projects: [{ id: 'x', name: '가짜 재건축', renderings: [{ url: 'https://blog.naver.com/a' }], zone: [[]] }], massing: [{ project: 'x', sources: [{ title: '가짜 배치도', url: 'https://cafe.daum.net/b' }] }] };
    expect(futureSourcesFor({ name: '가짜', url: null }, fake)).toEqual({ rendering: null, layout: null, futureId: 'x' });
  });
});

describe('DS10 S8 지도 미래 도형', () => {
  it('모형이 있는 사업은 모형, 없으면 덩어리 · 권리 보류·그리지 않는 사업 뺌 · 높이 칸 하나(h·b)', () => {
    const f = (props: Record<string, unknown>) => ({ type: 'Feature' as const, geometry: null, properties: props });
    const out = futureFeatures(
      [f({ project_id: 'a', height_m: 100 }), f({ project_id: 'b', height_m: 50 }), f({ project_id: 'c', height_m: 60, rights_hold: true }), f({ project_id: 'z', height_m: 70 })],
      [{ project: 'b', features: [f({ height: 183, base_height: 10 })] }],
      new Set(['a', 'b', 'c']),
    );
    expect(out.map((x) => [x.properties.project_id, x.properties.h, x.properties.b])).toEqual([
      ['b', 183, 10],
      ['a', 100, 0],
    ]);
  });
  it('미래 묶음은 누를 때만 받음(ListMap에 futureView 정적 import 없음)', () => {
    const map = fs.readFileSync(path.join(ROOT, 'src/app/v2/list/ListMap.tsx'), 'utf8');
    expect(map).toContain("import('./futureView')");
    expect(map).not.toMatch(/from '\.\/futureView'/);
  });
  it('저장값 future 기본 끔', () => {
    expect(parseMapPrefs(null).future).toBe(false);
    expect(parseMapPrefs('{"future":true}').future).toBe(true);
  });
});

describe('DS10 S8 화면', () => {
  const stubFiles = (f: FutureFiles) =>
    vi.stubGlobal('fetch', (u: string) => Promise.resolve({ ok: true, json: () => Promise.resolve(u.includes('massing') ? { projects: f.massing } : { projects: f.projects }) }));
  const factsOf = (name: string, url: string | null) =>
    ({ facts: [{ id: 'redev.self', value: { name, kind: '재건축', stage: '건축 심의', stage_code: 'design_review', date: '2025-02-26', bar: 4, url }, status: 'ok', as_of: '2026-06-30' }, { id: 'redev.near', value: [], status: 'ok' }] }) as never;
  const hrefsInGroups = (c: HTMLElement) =>
    [...c.querySelectorAll('.v2d-redev__acts, [data-testid="v2d-redev-near"] > li')].map((g) => [...g.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
  it('은마: 원문 주소 = 조감도 주소라 원문 ↗ 하나만(보충 2, D538) + 배치도 + 미래 모습 보기(누르면 지도 저장값 future 켬)', async () => {
    stubFiles(files);
    const { container } = render(<RedevBox view={redevView(factsOf('은마아파트', EUNMA_URL))!} desktop />);
    await waitFor(() => expect(screen.getByTestId('v2d-redev-layout')).toBeTruthy());
    expect(screen.getByTestId('v2d-redev-official').getAttribute('href')).toBe(EUNMA_URL);
    expect(screen.queryByTestId('v2d-redev-rendering')).toBeNull();
    expect(screen.getByTestId('v2d-redev-layout').textContent).toContain(Z.redev.layout);
    for (const h of hrefsInGroups(container)) expect(new Set(h).size).toBe(h.length);
    expect(screen.queryByTestId('v2d-redev-gathering')).toBeNull();
    fireEvent.click(screen.getByTestId('v2d-redev-future'));
    expect(JSON.parse(localStorage.getItem('propedia-v2-map-prefs')!).future).toBe(true);
  });
  it('원문 주소가 다르면 원문 ↗·조감도 ↗ 둘 다 · 같은 주소는 한 상자 줄 안에서 한 번만(notSeen)', async () => {
    stubFiles(files);
    const other = 'https://cleanup.seoul.go.kr/cafe/mastr-cleanup-bsnsSumry/execute.do?cafeId=680100002017E89&stepSeCode=101';
    const { container } = render(<RedevBox view={redevView(factsOf('은마아파트', other))!} desktop />);
    await waitFor(() => expect(screen.getByTestId('v2d-redev-rendering')).toBeTruthy());
    expect(screen.getByTestId('v2d-redev-official').getAttribute('href')).toBe(other);
    expect(screen.getByTestId('v2d-redev-rendering').getAttribute('href')).toBe(EUNMA_URL);
    for (const h of hrefsInGroups(container)) expect(new Set(h).size).toBe(h.length);
    expect(notSeen('a', ['a'])).toBeNull();
    expect(notSeen('b', ['a', null])).toBe('b');
    expect(notSeen(null, [])).toBeNull();
  });
  it('자료 없는 사업: "조감도 자료를 모으고 있어요" 한 줄, 미래 모습 단추 없음', async () => {
    stubFiles(files);
    render(<RedevBox view={redevView(factsOf('개포현대2차', null))!} desktop />);
    await waitFor(() => expect(screen.getByTestId('v2d-redev-gathering').textContent).toBe(Z.redev.gathering));
    expect(screen.queryByTestId('v2d-redev-future')).toBeNull();
  });
  it('지도 [지금 | 미래 모습] 전환', () => {
    const onFuture = vi.fn();
    render(<FitLegend far={{ farRed: false, farGray: false }} blueOn={false} future={{ on: false, onFuture }} />);
    expect(screen.getByTestId('v2l-futureview-now').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('v2l-futureview-future'));
    expect(onFuture).toHaveBeenCalledWith(true);
  });
});
