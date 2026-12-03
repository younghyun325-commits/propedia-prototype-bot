/** A12b 서버 자료 리포트: 허용 칸만 통과, 미결제 차단, 남의 요청 404, 진행 중·완료·환불 표시, 금지어, 인쇄 마크업. 가짜 Supabase 클라이언트(네트워크 없음). */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { installFetch } from '../helpers/serveData';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { __setSupabaseForTest } from '../../src/lib/supabase/client';
import { preloadAllScreens } from '../../src/lazyScreens';
import { pickPublicResult, PUBLIC_RESULT_FIELDS, reportViewable, toReportModel, verifiedFrom } from '../../src/features/report/serverModel';
import { forbiddenIn } from '../../src/lib/wording';

afterEach(() => {
  cleanup();
  __setSupabaseForTest(undefined);
});

const RID = 'a0000000-0000-4000-8000-000000000001';
const verified = (over: Record<string, unknown> = {}) => ({
  level: 'L2',
  consistency: 'consistent',
  freshness: 'fresh',
  price_position: 'in_range',
  next_actions: ['visit_memo'],
  refund: false,
  counts: { attempted: 3, answered: 2, yes: 2, no: 0 },
  median_asking: 2_050_000_000,
  latest_answer_at: '2026-12-02T14:05:00+09:00',
  ...over,
});

type Tables = { check_requests: Record<string, unknown>[]; check_items: Record<string, unknown>[] };
function fakeClient(t: Tables) {
  const reads: string[] = [];
  const q = (table: keyof Tables) => {
    const filters: [string, unknown][] = [];
    const rows = () => t[table].filter((r) => filters.every(([k, v]) => r[k] === v));
    const b = {
      select: (cols: string) => {
        reads.push(`${table}:${cols}`);
        return b;
      },
      eq: (k: string, v: unknown) => {
        filters.push([k, v]);
        return b;
      },
      maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
      then: (res: (x: { data: unknown; error: null }) => unknown) => Promise.resolve({ data: rows(), error: null }).then(res),
    };
    return b;
  };
  return {
    reads,
    client: {
      auth: {
        getSession: async () => ({ data: { session: { access_token: 't', user: { id: 'u1' } } } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      },
      from: q,
    },
  };
}

async function open(t: Tables, id = RID) {
  const f = fakeClient(t);
  __setSupabaseForTest(f.client as never);
  await preloadAllScreens();
  // DS8(D511): 옛 리포트(/me/requests/:id/report — MeReportPage)를 지워 새 리포트(/report/:id — ReportV2, 같은 serverModel)를 본다
  render(<RouterProvider router={createMemoryRouter(buildRoutes(false), { initialEntries: [`/report/${id}`] })} />);
  return f;
}

describe('serverModel 허용 칸', () => {
  it('허용 목록 칸만 통과 — 전화번호·운영자·통화 기록·호가 원문 칸은 버림', () => {
    const out = pickPublicResult({ ...verified(), phone: '010-0000-0001', operator_id: 'op1', call_logs: [{}], asking_min: 1, notes: ['x'], broker_name: '사무소' });
    expect(Object.keys(out).sort()).toEqual([...PUBLIC_RESULT_FIELDS].filter((k) => k !== 'refunded').sort());
    expect(JSON.stringify(out)).not.toMatch(/010-0000|op1|사무소/);
  });
  it('toReportModel: 사무소·통화 기록 비움, skipped 뺌, 상태 셋', () => {
    const m = toReportModel(
      { id: RID, status: 'done', created_at: '2026-12-01T10:00:00Z' },
      [
        { id: 'i1', complex_id: 'kapt:A1', area_band: '30', status: 'done', level: 'L2', result: { ...verified(), phone: '010-1' } },
        { id: 'i2', complex_id: 'kapt:A2', area_band: '20', status: 'calling', level: null, result: null },
        { id: 'i3', complex_id: 'kapt:A3', area_band: '30', status: 'unreachable', level: 'L0', result: verified({ level: 'L0', refund: true, refunded: true }) },
        { id: 'i4', complex_id: 'kapt:A4', area_band: '30', status: 'skipped', level: null, result: null },
      ],
      (cx) => `이름 ${cx}`,
    );
    expect(m.items.map((i) => i.state)).toEqual(['done', 'checking', 'refunded']);
    for (const it of m.items) {
      expect(it.calls).toEqual([]);
      expect(it.brokers).toEqual({});
    }
    expect(JSON.stringify(m)).not.toContain('010-1');
  });
  it('모양이 틀린 결과는 verified null(확인 중)', () => {
    expect(verifiedFrom({ level: 'L9', counts: {} })).toBeNull();
    expect(verifiedFrom('x')).toBeNull();
  });
  it('결제 뒤 상태만 볼 수 있음', () => {
    expect(reportViewable('submitted')).toBe(false);
    expect(reportViewable('cancelled')).toBe(false);
    for (const s of ['paid', 'in_progress', 'done', 'refunded']) expect(reportViewable(s)).toBe(true);
  });
  it('화면 코드에 통화 기록·전화번호 칸을 읽는 곳이 없다', () => {
    for (const f of ['src/features/report/serverModel.ts', 'src/app/v2/req/ReportV2.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
      expect(src).not.toMatch(/from\('call_logs'\)|from\('brokers'\)|from\('orders'\)|operator_id/);
    }
  });
});

describe('/report/:id 화면(새 리포트)', () => {
  beforeAll(() => installFetch());
  it('미결제면 결제 전 안내만 — 항목 자료는 읽지 않음', async () => {
    const f = await open({ check_requests: [{ id: RID, status: 'submitted', created_at: '2026-12-01T10:00:00Z' }], check_items: [{ id: 'i1', request_id: RID, complex_id: 'kapt:A1', area_band: '30', status: 'done', level: 'L2', result: verified() }] });
    await waitFor(() => expect(screen.getByTestId('v2rep-page').getAttribute('data-state')).toBe('not_paid'));
    expect(f.reads.some((r) => r.startsWith('check_items'))).toBe(false);
  });
  it('남의 요청(RLS로 0행)이면 볼 수 없는 요청', async () => {
    await open({ check_requests: [], check_items: [] });
    await waitFor(() => expect(screen.getByTestId('v2rep-page').getAttribute('data-state')).toBe('missing'));
  });
  it('진행 중·완료·환불 항목 표시 + 금지어·점수 말 없음', async () => {
    await open({
      check_requests: [{ id: RID, status: 'in_progress', created_at: '2026-12-01T10:00:00Z' }],
      check_items: [
        { id: 'i1', request_id: RID, complex_id: 'kapt:A1', area_band: '30', status: 'done', level: 'L2', result: verified() },
        { id: 'i2', request_id: RID, complex_id: 'kapt:A2', area_band: '20', status: 'calling', level: null, result: null },
        { id: 'i3', request_id: RID, complex_id: 'kapt:A3', area_band: '30', status: 'unreachable', level: 'L0', result: verified({ level: 'L0', refund: true, refunded: true }) },
      ],
    });
    await waitFor(() => expect(screen.getAllByTestId('v2rep-item')).toHaveLength(3), { timeout: 15_000 });
    expect(screen.getByTestId('v2rep-checking')).toBeTruthy();
    expect(screen.getByTestId('v2rep-refunded')).toBeTruthy();
    const text = screen.getByTestId('v2rep-page').textContent ?? '';
    expect(forbiddenIn(text)).toEqual([]);
    expect(text).not.toMatch(/점수|순위|추천/);
  }, 30_000);
  it('로그인 안 했으면 로그인 안내', async () => {
    __setSupabaseForTest({
      auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
    } as never);
    await preloadAllScreens();
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false), { initialEntries: [`/report/${RID}`] })} />);
    await waitFor(() => expect(screen.getByTestId('v2rep-page').getAttribute('data-state')).toBe('signed_out'));
  });
});
