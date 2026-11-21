/**
 * P41 A-3(D64) 사업 숫자 메모 칸 note: 스키마(쉬운 말 40자 이하, 선택), 은마 세대수 메모(값·쪽·검토 상태 그대로 — 검토 끝 · 영현 · 2026-11-21),
 * 결과에 반영(사업 카드 숫자 표 아래 작은 글씨 · 고시 피드 항목 number_notes). 은마는 도형이 없어 피드 항목으로만 보인다.
 * (지시서의 파일 이름은 .ts였지만 카드·피드를 그려 보려고 .tsx로 했다 — P35 규칙 .tsx = jsdom)
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { parse } from 'yaml';
import { FutureProjectSchema, NUMBER_NOTE_MAX, SourcedNumberSchema } from '../scripts/future/schema';
import { numberNotesByGosi } from '../scripts/future/build-core';
import { inboxFeedFile } from '../scripts/future/gosiFeed';
import { FutureProjectCard } from '../src/features/map/future/FutureCard';
import { numberNoteLine } from '../src/features/map/future/cardModel';
import { FeedTab } from '../src/features/map/panel/FeedTab';
import { DashProjectsTab } from '../src/features/map/panel/DashProjectsTab';
import { FIXTURE_FILE, projectOf, renderQ, setFuture } from './helpers/futureView';

const MAP_FEED = () => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'map', 'feed.json'), 'utf8'));

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const eunma = FutureProjectSchema.parse(parse(read('data-src/future/daechi-eunma.yaml')));
const NOTE = '건축위원회 심의에서 최종 결정';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P41 A-3 스키마', () => {
  it('note는 선택, 40자 이하, 빈 글은 안 됨', () => {
    const base = { value: 1, source: 's1', page: 1 };
    expect(SourcedNumberSchema.safeParse(base).success).toBe(true);
    expect(SourcedNumberSchema.safeParse({ ...base, note: '가'.repeat(NUMBER_NOTE_MAX) }).success).toBe(true);
    expect(SourcedNumberSchema.safeParse({ ...base, note: '가'.repeat(NUMBER_NOTE_MAX + 1) }).success).toBe(false);
    expect(SourcedNumberSchema.safeParse({ ...base, note: ' ' }).success).toBe(false);
    expect(NUMBER_NOTE_MAX).toBe(40);
  });
});

describe('P41 A-3 은마 세대수 메모', () => {
  it('세대수 5,893 · 10쪽 · s1에 메모, 다른 숫자는 메모 없음, 검토 끝 · 영현 · 2026-11-21 그대로', () => {
    expect(eunma.envelope.households).toEqual({ value: 5893, source: 's1', page: 10, note: NOTE });
    for (const k of ['max_floors', 'height_m', 'far_percent', 'bcr_percent', 'area_m2'] as const) expect(eunma.envelope[k]?.note).toBeUndefined();
    expect(eunma.review).toEqual({ status: '검토 끝', by: '영현', on: '2026-11-21' });
    // 주석으로 적던 메모는 지웠다(같은 말이 두 곳에 남지 않게)
    expect(read('data-src/future/daechi-eunma.yaml')).not.toMatch(/#.*스키마에 메모 칸이 없어/);
  });
  it('피드 메모: 은마 결정 고시(seoul-2025-655)에만, 결과 파일에도 같은 값', () => {
    const m = numberNotesByGosi([eunma]);
    expect([...m.keys()]).toEqual(['seoul-2025-655']);
    expect(m.get('seoul-2025-655')).toEqual([{ field: 'households', value: 5893, page: 10, note: NOTE }]);
    const built = JSON.parse(read('public/data/gangnam/gosi-feed-inbox.json')) as { items: { doc_id: string; number_notes?: unknown[] }[] };
    expect(built.items.find((x) => x.doc_id === 'DI-seoul-2025-655')?.number_notes).toEqual([{ field: 'households', value: 5893, page: 10, note: NOTE }]);
    expect(built.items.filter((x) => x.number_notes).map((x) => x.doc_id)).toEqual(['DI-seoul-2025-655']);
    // 메모가 없으면 칸을 두지 않는다(P36 모양 그대로)
    const inbox = [{ id: 'x', gosi_no: '가 제1호', title: '가', kind: '결정고시', issuer: '강남구', date: '2026-01-01', url: null, projects: [], added: { on: '2026-01-01' } }];
    expect('number_notes' in inboxFeedFile(inbox as never, []).file.items[0]!).toBe(false);
  });
  it('피드 한 줄 문구', () => {
    expect(numberNoteLine({ field: 'households', value: 5893, page: 10, note: NOTE })).toBe(`세대수 5,893세대 · ${NOTE}(10쪽)`);
  });
});

describe('P41 A-3 화면', () => {
  beforeEach(() => {
    const inbox = JSON.parse(read('public/data/gangnam/gosi-feed-inbox.json'));
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => ({ ok: true, status: 200, json: async () => (String(url).includes('gosi-feed-inbox') ? inbox : MAP_FEED()) })),
    );
  });
  it('사업 카드: 펼친 숫자 표에서 숫자 아래 작은 글씨로', () => {
    const file = FIXTURE_FILE();
    const A = projectOf(file, 'A');
    const withNote = { ...file, projects: file.projects.map((p) => (p.id === A.id ? { ...p, numbers: { ...p.numbers, households: { ...p.numbers.households!, note: NOTE } } } : p)) };
    setFuture(withNote);
    renderQ(<FutureProjectCard id={A.id} />);
    expect(screen.queryByTestId('future-number-note')).toBeNull();
    fireEvent.click(screen.getByTestId('future-acc-numbers-head'));
    const row = screen.getAllByTestId('future-number-row').find((r) => r.dataset.key === 'households')!;
    expect(row.querySelector('[data-testid="future-number-note"]')?.textContent).toBe(NOTE);
  });
  it('고시 피드: 은마 결정 고시 항목에 세대수 메모', async () => {
    setFuture(null, 'none');
    renderQ(<FeedTab />);
    await waitFor(() => expect(screen.getAllByTestId('feed-card').length).toBeGreaterThan(0), { timeout: 10_000 });
    const more = screen.queryByTestId('feed-list-more');
    if (more) act(() => fireEvent.click(more));
    const card = await waitFor(() => {
      const c = screen.getAllByTestId('feed-card').find((x) => x.dataset.doc === 'DI-seoul-2025-655');
      expect(c).toBeTruthy();
      return c!;
    });
    expect(card.querySelector('[data-testid="feed-number-note"]')?.textContent).toBe(`세대수 5,893세대 · ${NOTE}(10쪽)`);
  });
  it('대시보드 사업·고시 탭의 고시 줄에도 같은 메모', async () => {
    setFuture(null, 'none');
    renderQ(<DashProjectsTab />);
    fireEvent.click(screen.getByTestId('dash-projects-view-notices'));
    await waitFor(() => expect(screen.getAllByTestId('feed-card').length).toBeGreaterThan(0), { timeout: 10_000 });
    const more = screen.queryByTestId('feed-list-more');
    if (more) act(() => fireEvent.click(more));
    const card = await waitFor(() => {
      const c = screen.getAllByTestId('feed-card').find((x) => x.dataset.doc === 'DI-seoul-2025-655');
      expect(c).toBeTruthy();
      return c!;
    });
    expect(card.querySelector('[data-testid="feed-number-note"]')?.textContent).toBe(`세대수 5,893세대 · ${NOTE}(10쪽)`);
  });
});
