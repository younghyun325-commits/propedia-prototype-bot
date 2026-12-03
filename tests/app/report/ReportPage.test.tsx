/**
 * A12a L 리포트 화면: 픽스처 6종 · 수준 배지 글자 · 불일치·오래됨 띠 · 응답 문장 · 막대 = S17 pricePosition 결과 · 응답 0곳 문구 · 운영 빌드에서 픽스처 경로는 "결과 없음" ·
 * 금지어('보장'·'확실'·'틀림없'·추천·순위)·대표자명·전화번호·NaN·undefined 0 · a11y.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ReportPage from '../../../src/app/report/ReportPage';
import ReportView from '../../../src/app/report/ReportView';
import { REPORT_COPY as C } from '../../../src/app/report/reportCopy';
import { REPORT_FIXTURE_NAMES, REPORT_FIXTURES } from '../../../src/dev/reportFixtures';
import { pricePosition } from '../../../src/lib/callLog';
import { priceBandOf, verifyItem } from '../../../src/engine/verification/level';
import { forbiddenIn } from '../../../src/lib/wording';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});
const show = (name: (typeof REPORT_FIXTURE_NAMES)[number]) => render(<ReportView request={REPORT_FIXTURES[name]} />);
const levels = () => screen.getAllByTestId('report-level').map((e) => e.getAttribute('data-level'));
const EXTRA_BANNED = ['보장', '확실', '틀림없', '추천', '순위'];

describe('A12a 리포트 픽스처 6종', () => {
  it.each(REPORT_FIXTURE_NAMES)('%s: 그려지고 금지어·대표자명·전화번호·NaN·undefined 0', (name) => {
    const { container } = show(name);
    const t = container.textContent ?? '';
    expect(screen.getAllByTestId('report-item').length).toBe(REPORT_FIXTURES[name].items.length);
    for (const w of EXTRA_BANNED) expect(t).not.toContain(w);
    expect(forbiddenIn(t)).toEqual([]);
    expect(t).not.toMatch(/대표자|NaN|undefined|null/);
    expect(t).not.toMatch(/\d{2,4}-\d{3,4}-\d{4}/);
    expect(container.querySelectorAll('a[href^="tel:"]').length).toBe(0);
    expect(screen.getByTestId('report-footer').textContent).toBe(C.footer);
  });

  it('수준 배지 = 엔진 결과, 글자로 구분(색만 아님)', () => {
    const expected = { L1: ['L1'], L2: ['L2'], L3: ['L3'], mixed: ['L1'], below15: ['L2'], none: ['L0', 'L0'] } as const;
    for (const n of REPORT_FIXTURE_NAMES) {
      show(n);
      expect(levels()).toEqual(expected[n]);
      for (const b of screen.getAllByTestId('report-level')) expect(b.textContent).toMatch(/L[0-3] · .+/);
      cleanup();
    }
    show('L3');
    expect(screen.getByTestId('report-level').textContent).toContain(C.levelText.L3);
  });

  it('불일치 띠(mixed) · 오래됨 띠(72시간 뒤에 보면)', () => {
    show('mixed');
    expect(screen.getByTestId('report-band-mismatch').textContent).toContain(C.mixed);
    expect(screen.queryByTestId('report-band-stale')).toBeNull();
    cleanup();
    render(<ReportView request={{ ...REPORT_FIXTURES.L1, now: '2026-12-06T18:00:00+09:00' }} />);
    expect(screen.getByTestId('report-band-stale').textContent).toContain(C.stale);
  });

  it('응답 문장: "○○이 12월 2일 10시에 \'있다\'고 답했어요 · 호가 15.5억~16억 · 중층 · 2027년 3월부터 입주"', () => {
    show('L1');
    const rows = screen.getAllByTestId('report-response').map((e) => e.textContent);
    expect(rows[0]).toBe("[가상] 가나부동산이 12월 2일 10시에 '있다'고 답했어요 · 호가 15.5억~16억 · 중층 · 2027년 3월부터 입주");
    expect(rows[1]).toBe('[가상] 다라공인중개사사무소는 12월 2일 11시에 전화를 받지 않았어요');
    expect(rows).toHaveLength(4);
  });

  it('막대: S17 pricePosition과 같은 결과 · 글자 대체', () => {
    for (const n of ['L1', 'L2', 'L3', 'mixed', 'below15'] as const) {
      show(n);
      const it0 = REPORT_FIXTURES[n].items[0]!;
      const r = verifyItem({ results: it0.calls, estimate: it0.estimate, now: new Date(REPORT_FIXTURES[n].now) });
      const band = priceBandOf(it0.estimate)!;
      const pos = pricePosition(r.median_asking! / 10_000, band.low / 10_000, band.high / 10_000);
      expect(screen.getByTestId('report-bar').getAttribute('data-kind')).toBe(pos.kind);
      expect(screen.getByTestId('report-bar-text').textContent).toBe(pos.text);
      expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/^추정 범위 15\.2억~17\.1억, 호가 /);
      cleanup();
    }
    show('below15');
    expect(screen.getByTestId('report-below').textContent).toBe(C.belowNote);
    expect(screen.getByTestId('report-bar').getAttribute('data-kind')).toBe('below');
  });

  it('모두 없음 → "현재 확인된 매물 없음" + 2주 뒤 다시 확인, 응답 0곳 → 환원 문구', () => {
    show('none');
    const [a, b] = screen.getAllByTestId('report-item');
    expect(a!.querySelector('[data-testid="report-none-now"]')!.textContent).toBe(C.noneNow('12월 2일 11시'));
    expect(a!.querySelector('[data-action="recheck_2w"]')).toBeTruthy();
    expect(b!.querySelector('[data-testid="report-refund"]')!.textContent).toBe(C.refund);
    expect(b!.querySelector('[data-testid="report-level"]')!.textContent).toContain(C.levelZeroAnswers);
  });

  it('다음 행동 버튼은 아직 비활성 + 준비 중, 공유 버튼 없음', () => {
    show('L3');
    for (const btn of screen.getByTestId('report-next').querySelectorAll('button')) expect((btn as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText(/공유/)).toBeNull();
  });

  it('a11y 위반 0', async () => {
    for (const n of ['L2', 'none'] as const) {
      const { container } = show(n);
      const r = await axe(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
      expect(r.violations).toEqual([]);
      cleanup();
    }
  });
});

describe('A12a /report/:id 주소', () => {
  const at = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/report/:id" element={<ReportPage />} />
        </Routes>
      </MemoryRouter>,
    );
  it('개발 빌드: /report/dev-L2는 픽스처를 그림, 모르는 이름은 결과 없음', async () => {
    at('/report/dev-L2');
    expect((await screen.findByTestId('report-level', {}, { timeout: 10_000 })).getAttribute('data-level')).toBe('L2');
    cleanup();
    at('/report/dev-nope');
    expect((await screen.findByTestId('page-line', {}, { timeout: 10_000 })).textContent).toBe(C.notFound);
  });
  it('운영 빌드(DEV false): 픽스처 경로도 "아직 확인 결과가 없어요"', () => {
    vi.stubEnv('DEV', false);
    at('/report/dev-L2');
    expect(screen.getByTestId('page-line').textContent).toBe(C.notFound);
    expect(screen.queryByTestId('report-item')).toBeNull();
  });
});
