/**
 * P19 F 자료 출처 화면(/sources): 렌더, data-src 출처 문서와 public/data 머리(sources)에 나오는 데이터셋 식별자가 모두 화면에 있는지
 * (출처 목록에 있는데 화면에 없으면 실패), 카드 기준일이 자료 파일 값과 같은지, 링크에 검색어가 없는지, 첫 화면 묶음이 아닌지(지연 로드).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes, SOURCES_PATH } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { DATA_SOURCE_CARDS, KOGL_TYPE1, SOURCES_DISCLAIMER, TERMS_PENDING } from '../src/config/dataSources';
import { forbiddenIn } from '../src/lib/wording';
import { applyPresetState, presetById } from '../src/dev/presets';

const ROOT = path.resolve(__dirname, '..');

beforeEach(() => installFetch());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderAt = (at: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [at] });
  render(<RouterProvider router={router} />);
  return router;
};

/** data-src 문서(최상위 .md·.yaml)와 public/data 결과물 머리에 나오는 데이터셋 식별자 */
function sourceIds(): Map<string, string[]> {
  const ids = new Map<string, string[]>();
  const add = (id: string, where: string) => ids.set(id, [...(ids.get(id) ?? []), where]);
  const scan = (t: string, where: string) => {
    for (const m of t.matchAll(/data\.go\.kr\/data\/(\d+)/g)) add(m[1]!, where);
    for (const m of t.matchAll(/\b(OA-\d{5})\b/g)) add(m[1]!, where);
    for (const m of t.matchAll(/\b(\d{3}Y\d{3})\b/g)) add(m[1]!, where);
    for (const m of t.matchAll(/\((15\d{6})[,)]/g)) add(m[1]!, where);
  };
  const ds = path.join(ROOT, 'data-src');
  for (const f of fs.readdirSync(ds)) {
    const p = path.join(ds, f);
    if (fs.statSync(p).isFile() && /\.(md|yaml)$/.test(f)) scan(fs.readFileSync(p, 'utf8'), `data-src/${f}`);
  }
  const dataDir = path.join(ROOT, 'public', 'data');
  const files = [
    ...fs.readdirSync(path.join(dataDir, 'gangnam')).filter((f) => f.endsWith('.json')).map((f) => path.join('gangnam', f)),
    'rates.json',
    'indices.json',
  ];
  for (const f of files) {
    const j = JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8')) as Record<string, unknown>;
    scan(JSON.stringify([j.sources ?? null, j.source ?? null, j.coord ?? null, j.series && !Array.isArray(j.series) ? j.series : null]), `public/data/${f}`);
  }
  return ids;
}

const get = (o: unknown, dotted: string): unknown =>
  dotted.split('.').reduce<unknown>((x, k) => (x && typeof x === 'object' ? (x as Record<string, unknown>)[k] : undefined), o);

describe('P19 F 자료 출처 화면', () => {
  it('렌더: 제목·참고용 한 줄·카드', async () => {
    renderAt(SOURCES_PATH);
    expect(await screen.findByText(SOURCES_DISCLAIMER)).toBeInTheDocument();
    expect(screen.getAllByTestId('source-card')).toHaveLength(DATA_SOURCE_CARDS.length);
  });

  it('출처 목록(data-src·결과물 머리)에 있는 식별자가 모두 화면에 있다', async () => {
    renderAt(SOURCES_PATH);
    await screen.findByText(SOURCES_DISCLAIMER);
    const text = document.body.textContent ?? '';
    const ids = sourceIds();
    expect(ids.size).toBeGreaterThan(15);
    const missing = [...ids.entries()].filter(([id]) => !text.includes(id)).map(([id, w]) => `${id} (${[...new Set(w)].join(', ')})`);
    expect(missing, `화면에 없는 출처: ${missing.join(' / ')}`).toEqual([]);
  });

  it('반드시 들어갈 것: 실거래·ECOS·OA-23037·OA-23036·상가정보·브이월드·학구도·고시 원출처, 서울 밖 2순위 학원, 좌표 변환·10.7m', async () => {
    renderAt(SOURCES_PATH);
    await screen.findByText(SOURCES_DISCLAIMER);
    const t = document.body.textContent ?? '';
    for (const s of ['국토교통부 실거래가', '한국은행', 'OA-23037', 'OA-23036', '상가(상권)정보', '브이월드', '통학구역', '강남구청', '서울도시공간포털'])
      expect(t).toContain(s);
    expect(t).toMatch(/서울 밖.*상가\(상권\)정보 학원 점을 더함/);
    expect(t).toMatch(/UTM-K\(EPSG:5179\).*WGS84.*중앙값 10\.7m/);
    expect(t).toContain(TERMS_PENDING);
    expect(t).toContain('공공누리 1유형: 출처 표시 + 이용 가능');
    expect(forbiddenIn(t)).toEqual([]);
  });

  it('공공누리 1유형 자료는 "출처 표시 + 이용 가능" 문구, 이용 조건이 빈 카드 없음', () => {
    for (const c of DATA_SOURCE_CARDS) expect(c.terms.trim().length).toBeGreaterThan(0);
    const kogl1 = DATA_SOURCE_CARDS.filter((c) => /공공누리 1유형/.test(c.terms) && !/원본 지도 기록/.test(c.terms));
    for (const c of kogl1) expect(c.terms).toBe(KOGL_TYPE1);
  });

  it('카드 기준일이 자료 파일 값과 같다(자료를 갱신하면 dataSources.ts도 고쳐야 함)', () => {
    for (const c of DATA_SOURCE_CARDS) {
      if (!c.asOfCheck) continue;
      const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', ...c.asOfCheck.file.split('/')), 'utf8')) as unknown;
      const v = String(get(j, c.asOfCheck.field));
      expect(c.asOf, `${c.id}: ${c.asOfCheck.file} ${c.asOfCheck.field} = ${v}`).toContain(v);
    }
  });

  it('원 사이트 링크: 검색어 없음·새 탭·referrer 없음', async () => {
    renderAt(SOURCES_PATH);
    await screen.findByText(SOURCES_DISCLAIMER);
    for (const a of screen.getAllByTestId('source-link')) {
      expect(a.getAttribute('href')).not.toMatch(/[?#]/);
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toMatch(/noreferrer/);
    }
  });

  it('사이드바 하단과 푸터(고지)에서 /sources로 간다', async () => {
    applyPresetState(presetById('baseline').build());
    renderAt('/analyze/funding/result');
    await waitFor(() => expect(screen.getByTestId('sidebar-sources-link')).toBeInTheDocument(), { timeout: 15000 });
    expect(screen.getByTestId('sidebar-sources-link').getAttribute('href')).toBe('/sources');
    await waitFor(() => expect(screen.getAllByTestId('footer-sources-link').length).toBeGreaterThan(0), { timeout: 15000 });
  });

  it('첫 화면 묶음에 넣지 않는다(router가 lazy로 부름)', () => {
    const router = fs.readFileSync(path.join(ROOT, 'src', 'router.tsx'), 'utf8');
    expect(router).not.toMatch(/import .*SourcesPage/);
    const lazy = fs.readFileSync(path.join(ROOT, 'src', 'lazyScreens.tsx'), 'utf8');
    expect(lazy).toMatch(/import\('\.\/pages\/SourcesPage'\)/);
  });
});
