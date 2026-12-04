/**
 * DS7 새 확인 요청·결제·내 결과·요청 상세·보고서 화면: 스위치 켜짐(새 셸), 요청 0곳, 메모 연락처 막기, 동의 전 보내기 막힘,
 * 결제 콜백 쿼리 지움·금액 주소 없음·실패 이유 쉬운 말, 상태 배지, 볼 수 없는 요청, 옛 상세 넘기기.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { CheckNewV2View } from '../../src/app/v2/req/CheckNewV2';
import { PayV2View } from '../../src/app/v2/req/PayV2';
import PayV2 from '../../src/app/v2/req/PayV2';
import { MeV2View } from '../../src/app/v2/req/MeV2';
import { Hidden, RequestV2View } from '../../src/app/v2/req/RequestV2';
import { ReportV2View } from '../../src/app/v2/req/ReportV2';
import { ME_FIXTURE, REPORT_FIXTURE, REQ_FIXTURE, REQ_ITEMS } from '../../src/app/v2/req/reqFixture';
import { plainCheck as P } from '../../src/copy/plainCheck';
import { UI_V2_FLAGS } from '../../src/config/uiV2Flags';
import { buildRoutes } from '../../src/router';
import { setUiForce } from '../../src/ui/uiV2';
import { preloadV2Pages } from '../../src/app/v2/V2Pages';

const v2 = (node: React.ReactNode, path = '/') => render(<MemoryRouter initialEntries={[path]}><div data-ui="v2">{node}</div></MemoryRouter>);

afterEach(() => {
  cleanup();
  setUiForce('v1');
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('DS7-1 요청 만들기', () => {
  it('담은 곳 0곳: 안내 + 지도에서 고르기', () => {
    v2(<CheckNewV2View {...REQ_FIXTURE} cx={[]} />);
    expect(screen.getByTestId('v2r-empty').textContent).toContain(P.req.empty);
    expect(screen.getByTestId('v2r-to-map').getAttribute('href')).toBe('/list');
  });
  it('1단계: 단지 줄 · 맞는 조건 · 빼기 · 되돌리기 알림, 물어볼 사무소가 없으면 다음 막힘', () => {
    const onRemove = vi.fn();
    const { rerender } = v2(<CheckNewV2View {...REQ_FIXTURE} onRemove={onRemove} />);
    expect(screen.getAllByTestId('v2r-row')).toHaveLength(3);
    expect(screen.getAllByTestId('v2r-row')[0]!.textContent).toContain('맞는 조건 3/4');
    fireEvent.click(screen.getAllByTestId('v2r-remove')[0]!);
    expect(onRemove).toHaveBeenCalledWith('fx:1');
    expect((screen.getByTestId('v2r-next') as HTMLButtonElement).disabled).toBe(false);
    rerender(
      <MemoryRouter>
        <div data-ui="v2">
          <CheckNewV2View {...REQ_FIXTURE} cx={[{ ...REQ_FIXTURE.cx[0]!, brokers: 0 }]} removed="가상 둘째 단지" />
        </div>
      </MemoryRouter>,
    );
    expect((screen.getByTestId('v2r-next') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('v2r-blocked').textContent).toBe(P.req.noBrokerWhy);
    expect(screen.getByTestId('v2r-undo-toast').textContent).toContain(P.req.undo);
  });
  it('2단계: 질문 칩(살 집 있는지는 늘 켜짐) · 단지 카드 펼침 · 메모에 연락처 모양이면 막고 안내', () => {
    const onMemo = vi.fn(() => true);
    const onQuestion = vi.fn();
    v2(<CheckNewV2View {...REQ_FIXTURE} step={2} onMemo={onMemo} onQuestion={onQuestion} />);
    const chips = screen.getByTestId('v2r-questions').querySelectorAll('button');
    expect((chips[0] as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(chips[2]!);
    expect(onQuestion).toHaveBeenCalledWith('floor', true);
    fireEvent.click(screen.getAllByTestId('v2r-cx-toggle')[0]!);
    const memo = screen.getByTestId('v2r-memo');
    fireEvent.change(memo, { target: { value: '010-1234-5678로 연락' } });
    expect(screen.getByTestId('v2r-memo-contact').textContent).toBe(P.req.memoContact);
    expect(onMemo).not.toHaveBeenCalled();
    fireEvent.change(memo, { target: { value: '남향인지요' } });
    expect(onMemo).toHaveBeenCalledWith('fx:1', '남향인지요');
    expect(screen.queryByTestId('v2r-memo-contact')).toBeNull();
  });
  it('3단계: 필수 동의 전에는 결제하고 요청하기 막힘, 서버 꺼짐이면 이유 한 줄, 금액은 결제 화면에서', () => {
    const { rerender } = v2(<CheckNewV2View {...REQ_FIXTURE} step={3} />);
    expect((screen.getByTestId('v2r-send') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('v2r-send-why').textContent).toBe(P.req.needAgree);
    expect(screen.getByTestId('v2r-price').textContent).toBe(P.req.price);
    expect(screen.getByTestId('v2r-send').textContent).toBe(P.req.payBtn);
    rerender(
      <MemoryRouter>
        <div data-ui="v2">
          <CheckNewV2View {...REQ_FIXTURE} step={3} checked={{ server_store: true, call_proxy: true }} />
        </div>
      </MemoryRouter>,
    );
    expect((screen.getByTestId('v2r-send') as HTMLButtonElement).disabled).toBe(false);
    rerender(
      <MemoryRouter>
        <div data-ui="v2">
          <CheckNewV2View {...REQ_FIXTURE} step={3} serverOn={false} checked={{ server_store: true, call_proxy: true }} />
        </div>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('v2r-send-why').textContent).toBe(P.req.serverOff);
  });
});

describe('DS7-2 결제', () => {
  it('늘 테스트 결제 배지, 금액은 받은 값만', () => {
    v2(<PayV2View state="ready" amount={4900} count={null} reason={null} requestId="r1" toss={false} onPay={() => {}} onRetry={() => {}} />);
    expect(screen.getByTestId('v2p-test-badge').textContent).toBe(P.pay.badge);
    expect(screen.getByTestId('v2p-amount').textContent).toContain('4,900원');
    for (const a of document.querySelectorAll('a')) expect(a.getAttribute('href') ?? '').not.toMatch(/4900|amount/);
  });
  it('진행 중 · 끝 · 실패 화면', () => {
    const { rerender } = v2(<PayV2View state="busy" amount={4900} count={null} reason={null} requestId="r1" toss={false} onPay={() => {}} onRetry={() => {}} />);
    expect(screen.getByTestId('v2p-busy')).toBeTruthy();
    rerender(<MemoryRouter><div data-ui="v2"><PayV2View state="done" amount={null} count={null} reason={null} requestId="r1" toss={false} onPay={() => {}} onRetry={() => {}} /></div></MemoryRouter>);
    expect(screen.getByTestId('v2p-to-request').getAttribute('href')).toBe('/me/requests/r1');
    rerender(<MemoryRouter><div data-ui="v2"><PayV2View state="fail" amount={null} count={null} reason="결제를 그만두었어요" requestId="r1" toss={false} onPay={() => {}} onRetry={() => {}} /></div></MemoryRouter>);
    expect(screen.getByTestId('v2p-reason').textContent).toBe('결제를 그만두었어요');
    expect(screen.getByTestId('v2p-retry')).toBeTruthy();
    expect(screen.getByTestId('v2p-to-cart').getAttribute('href')).toBe('/list');
  });
  it('성공 콜백 쿼리(paymentKey·orderId·amount)는 처음 그린 뒤 주소에서 지움', async () => {
    const q = `?paymentKey=tgen_abc&orderId=pb_${'a'.repeat(32)}&amount=4900`;
    window.history.replaceState(null, '', `/pay/success${q}`);
    v2(<PayV2 />, `/pay/success${q}`);
    await waitFor(() => expect(window.location.search).toBe(''));
    expect(window.location.pathname).toBe('/pay/success');
  });
  it('실패 콜백: 코드 → 쉬운 말, 쿼리 지움', async () => {
    const q = '?code=PAY_PROCESS_CANCELED&message=%EC%B7%A8%EC%86%8C';
    window.history.replaceState(null, '', `/pay/fail${q}`);
    v2(<PayV2 />, `/pay/fail${q}`);
    expect(screen.getByTestId('v2p-reason').textContent).toBe(P.pay.reason.PAY_PROCESS_CANCELED);
    await waitFor(() => expect(window.location.search).toBe(''));
  });
});

describe('DS7-3 내 결과 · 요청 상세 · 보고서', () => {
  it('내 결과: 빈 상태 + 지도 보러 가기 / 요청 카드(단지 수 · 쉬운 상태 · 상세 주소)', () => {
    const { rerender } = v2(<MeV2View session="signed_in" via="kakao" rows={[]} tester operator={false} onLogout={() => {}} />);
    expect(screen.getByTestId('v2m-empty').textContent).toContain(P.me.empty);
    rerender(<MemoryRouter><div data-ui="v2"><MeV2View session="signed_in" via="kakao" rows={ME_FIXTURE} tester operator={false} onLogout={() => {}} /></div></MemoryRouter>);
    const cards = screen.getAllByTestId('v2m-request');
    expect(cards.map((c) => c.getAttribute('href'))).toEqual(['/me/requests/rv-req-1', '/me/requests/rv-req-2']);
    expect(cards[0]!.textContent).toContain('접수했어요');
    expect(cards[1]!.textContent).toContain('결과가 나왔어요');
    expect(cards[1]!.textContent).toContain('단지 3곳');
    expect(screen.getByTestId('v2m-account').textContent).toContain('카카오로 로그인');
  });
  it('요청 상세: 접수면 결제하기 → /pay/:id, 결과가 있으면 결과 보기 → /report/:id, 환불 이유 한 줄', () => {
    const { rerender } = v2(<RequestV2View id="r1" status="submitted" created_at="2026-12-02T05:00:00.000Z" asked={['listing_exists']} items={REQ_ITEMS('submitted')} />);
    expect(screen.getByTestId('v2q-pay-link').getAttribute('href')).toBe('/pay/r1');
    expect(screen.queryByTestId('v2q-report-link')).toBeNull();
    expect(screen.getByTestId('v2q-steps').querySelector('[aria-current="step"]')!.textContent).toContain('접수');
    rerender(<MemoryRouter><div data-ui="v2"><RequestV2View id="r1" status="done" created_at="2026-12-02T05:00:00.000Z" asked={[]} items={REQ_ITEMS('done')} /></div></MemoryRouter>);
    expect(screen.getByTestId('v2q-report-link').getAttribute('href')).toBe('/report/r1');
    expect(screen.getAllByTestId('v2q-item')[1]!.textContent).toContain(P.detail.refundWhy);
  });
  it('볼 수 없는 요청(남의 요청·없는 요청 같은 글)', () => {
    v2(<Hidden state="missing" text={P.detail.hidden} />);
    expect(screen.getByTestId('v2q-line').textContent).toBe('볼 수 없는 확인 요청이에요');
  });
  // DS10 S11(D540) 줄마다 짧은 이름 + 기호, 한 줄 설명은 그 줄을 누르면(접힌 details 안), 아래 안내는 접힌 한 줄
  it('보고서: 항목별 줄(짧은 이름 + 기호, 설명은 접힘) · 환불 · 참고용 · 대표자명·전화 없음', () => {
    v2(<ReportV2View request={REPORT_FIXTURE} />);
    const items = screen.getAllByTestId('v2rep-item');
    expect(items).toHaveLength(3);
    expect(items[0]!.querySelectorAll('.v2rep-row')).toHaveLength(5);
    expect(items[0]!.querySelectorAll('.v2rep-row details:not([open])')).toHaveLength(5);
    expect(items[0]!.querySelector('.v2rep-row summary')!.textContent).toContain(P.report.rowShort.listing);
    expect(items[0]!.textContent).toContain('2곳이 있다고 했어요');
    expect(screen.getByTestId('v2rep-foot-more').querySelector('summary')!.textContent).toBe(P.footNote);
    expect(items[2]!.textContent).toContain(P.report.refunded);
    expect(screen.getByTestId('v2rep-foot').textContent).toContain(P.report.reference);
    expect(document.body.textContent).not.toMatch(/010-|대표/);
  });
});

describe('DS7 스위치 · 라우팅', () => {
  it('다섯 주소 켜짐', () => {
    for (const k of ['/check/new', '/me', '/me/requests/', '/report/', '/pay/'] as const) expect(UI_V2_FLAGS[k]).toBe(true);
  });
  it('/me → 새 셸(full) · 아래 탭 내 정보, /check/new → 흐름 셸', async () => {
    await preloadV2Pages();
    setUiForce(null);
    vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/me'] });
    render(<RouterProvider router={r} />);
    expect((await screen.findByTestId('v2-shell')).getAttribute('data-chrome')).toBe('full');
    expect(await screen.findByTestId('v2m-page')).toBeTruthy();
    cleanup();
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/check/new'] })} />);
    expect((await screen.findByTestId('v2-shell')).getAttribute('data-chrome')).toBe('flow');
  });
  it('/complex/:id → /list?c=&d=1(replace), 개발 ?ui=v1이면 옛 상세', async () => {
    await preloadV2Pages();
    setUiForce(null);
    vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/complex/kapt-A13583507'] });
    render(<RouterProvider router={r} />);
    await waitFor(() => expect(r.state.location.pathname).toBe('/list'));
    expect(r.state.location.search).toBe('?c=kapt-A13583507&d=1');
    expect(r.state.historyAction).toBe('REPLACE');
  });
});
