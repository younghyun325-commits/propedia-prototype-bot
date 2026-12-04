/**
 * DS10 S12(D542, PARITY D13) 상세 가격의 대출 칸 — 지도 "대출 더해 보기"를 켠 사람만, 목록과 같은 기기 안 돈 구간(ListupMoney)으로.
 * 보충 3 #4: 개인 돈 값(예산·대출 더한 값·모자라는 금액)은 기기 안에서만 — 주소·콘솔·서버 기록·/api 요청 본문·MCP 응답에 없다. 저장소 v19 그대로.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ListDetail from '../../src/app/v2/list/ListDetail';
import { resolveDetail } from '../../src/app/v2/list/detailModel';
import { FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { FitMoneyContext } from '../../src/app/v2/list/fitMapModel';
import { AFFORD_LOAN_COPY, affordLoanOf } from '../../src/app/v2/list/affordView';
import { ANALYSIS_STORE_VERSION } from '../../src/store/analysis';
import type { IntakeFields } from '../../src/domain/intakeStored';
import type { ListupMoney } from '../../src/engine/listup/types';

const ROOT = path.resolve(__dirname, '../..');
const noop = () => {};
const fields: IntakeFields = {
  use: { value: 'live', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
  cash_band: { value: 'c10', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
} as IntakeFields;
const money = (lowMan: number, loan = true): ListupMoney => ({ lowMan, highMan: lowMan + 20000, ownMoneyMan: 100000, loan, unverified: true });
// fx-1 = 최근 실거래 17억 2,000만 원, 가진 돈 c10(아래쪽 10억)
const show = (m: ListupMoney | null) =>
  render(
    <MemoryRouter>
      <FitMoneyContext.Provider value={m}>
        <div data-ui="v2">
          <ListDetail target={resolveDetail('fx-1', FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!} fields={fields} today={FIXTURE_TODAY} desktop checked={false} cartFull={false} onCart={noop} faved={false} onFav={noop} onClose={noop} />
        </div>
      </FitMoneyContext.Provider>
    </MemoryRouter>,
  );

describe('대출 칸 규칙(순수)', () => {
  it('대출을 넣고 스위치를 켰을 때만, 아래쪽 끝과 같은 거래 가격을 견줌', () => {
    expect(affordLoanOf(172000, money(150000))).toEqual({ kind: 'short', shortMan: 22000 });
    expect(affordLoanOf(172000, money(180000))).toEqual({ kind: 'ok' });
    expect(affordLoanOf(172000, money(150000, false))).toBeNull();
    expect(affordLoanOf(null, money(150000))).toBeNull();
    expect(affordLoanOf(172000, null)).toBeNull();
  });
});

describe('상세 대출 칸', () => {
  let calls: string[] = [];
  const rec = (...a: unknown[]) => calls.push(a.map((x) => (typeof x === 'string' ? x : (JSON.stringify(x) ?? String(x)))).join(' '));
  beforeEach(() => {
    calls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((...a: Parameters<typeof fetch>) => {
      rec(String(a[0]), a[1]?.body ?? '');
      return Promise.reject(new Error('offline'));
    });
    for (const k of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, k).mockImplementation(rec);
    vi.spyOn(window.history, 'pushState').mockImplementation((...a) => rec(String(a[2] ?? '')));
    vi.spyOn(window.history, 'replaceState').mockImplementation((...a) => rec(String(a[2] ?? '')));
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });
  it('켜면 "대출을 더해도 약 n 모자라요" / "대출을 더하면 살 수 있는 가격대예요", 끄면(loan false) 줄 없음', () => {
    show(money(150000));
    expect(screen.getByTestId('v2d-afford-loan-line').textContent).toBe(AFFORD_LOAN_COPY.short(22000));
    expect(screen.getByTestId('v2d-afford-loan-line').textContent).toContain('2억 2천');
    cleanup();
    show(money(180000));
    expect(screen.getByTestId('v2d-afford-loan-line').textContent).toBe(AFFORD_LOAN_COPY.ok);
    cleanup();
    show(money(150000, false));
    expect(screen.queryByTestId('v2d-afford-loan-line')).toBeNull();
    cleanup();
    show(null);
    expect(screen.queryByTestId('v2d-afford-loan-line')).toBeNull();
  });
  it('그려도 fetch 주소·본문, console, 주소 바꾸기에 돈 값이 없음 · 주소에도 없음', () => {
    show(money(150000));
    const out = calls.join('\n');
    for (const s of ['2억 2천', '22000', '15억', '150000', '17억', '172000', 'c10', 'cash', '대출을 더해도']) expect(out.includes(s), s).toBe(false);
    expect(window.location.href).not.toMatch(/억|c10|cash|loan/);
  });
  it('저장소 버전 그대로(v19) · MCP·서버 코드는 이 계산을 쓰지 않고 묶음에도 문구가 없음', () => {
    expect(ANALYSIS_STORE_VERSION).toBe(19);
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    for (const dir of ['src/mcp', 'src/server', 'api']) {
      for (const f of walk(path.join(ROOT, dir)).filter((x) => /\.(ts|tsx|js)$/.test(x))) {
        const src = fs.readFileSync(f, 'utf8');
        // 엔진 판정 설명(fit.ts trace의 "빨강 사유(대출을 더해도 …)")은 다른 글 — 이 칸 문구(약 n 모자라요·어림한 한도)만 본다
        expect(src.includes('affordView') || src.includes('FitMoneyContext') || src.includes('대출을 더해도 약') || src.includes(AFFORD_LOAN_COPY.basis), f).toBe(false);
      }
    }
  });
});
