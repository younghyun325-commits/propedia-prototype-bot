/**
 * A09a-2 `/check/new` 5단계: 빈 상태 2가지 · 단계 이동·뒤로 · 평형 선택(checkCart) · 후보 0곳 단지 진행 막힘 · 잠긴 질문·스위치 · 스위치 켬 → 미리보기 문장 ·
 * 확인 안 된 값 안내 · 대본 전문과 확인 번호 8자리 · 5단계 보내기 비활성·초안 띠 · 개발 모드에서만 보낼 값 접힘 · a11y · 금지어·대표자명 0.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { openList, seed } from '../listup/listHarness';
import { useAnalysisStore } from '../../../src/store/analysis';
import { CHECK_COPY as C } from '../../../src/app/check/checkCopy';
import { CHECK_TEXTS } from '../../../src/engine/check/questions';
import { forbiddenIn } from '../../../src/lib/wording';

vi.setConfig({ testTimeout: 40_000 });
afterEach(() => cleanup());
const AT = '2026-12-01T00:00:00.000Z';
const EUNMA = { cx_id: 'kapt:A13583507', url_id: 'kapt-A13583507', name: '은마', areas: ['30'], added_at: AT };
const JAGOK = { cx_id: 'kapt:A10027985', url_id: 'kapt-A10027985', name: '강남자곡힐스테이트', areas: ['30'], added_at: AT };

function cart(items: (typeof EUNMA)[]) {
  useAnalysisStore.setState({ checkCart: items, checkDraft: null });
}
const ready = () => screen.findByTestId('check-ready', {}, { timeout: 25_000 });
async function next() {
  fireEvent.click(screen.getByTestId('check-next'));
  await ready();
}

describe('A09a-2 빈 상태', () => {
  it('담긴 단지가 없으면 "먼저 담아 주세요" + 리스트로', async () => {
    seed('N2c');
    cart([]);
    openList('/check/new?step=1');
    const box = await screen.findByTestId('check-empty-cart');
    expect(box.textContent).toContain(C.emptyCartTitle);
    expect(box.querySelector('a')!.getAttribute('href')).toBe('/list');
  });
  it('확인된 조건이 없으면 "조건을 먼저 확인해 주세요" + 조건 확인하기', async () => {
    seed(null);
    cart([EUNMA]);
    openList('/check/new?step=1');
    const box = await screen.findByTestId('check-empty-profile');
    expect(box.querySelector('a')!.getAttribute('href')).toBe('/profile');
  });
});

describe('A09a-2 단계 1~5', () => {
  it('단계 이동·뒤로 · aria-current="step" · 평형 선택은 checkCart', async () => {
    seed('N2c');
    cart([EUNMA, JAGOK]);
    const { r, here } = openList('/check/new?step=1');
    await ready();
    expect(screen.getByTestId('check-steps').querySelector('[aria-current="step"]')!.textContent).toContain(C.steps[0]);
    expect(screen.getAllByTestId('check-cx')).toHaveLength(2);
    expect(screen.getAllByTestId('check-broker-summary')[0]!.textContent).toMatch(/이번에는 [1-4]곳/);
    const sel = screen.getAllByTestId('check-area')[0] as HTMLSelectElement;
    const other = [...sel.options].map((o) => o.value).find((v) => v && v !== '30');
    if (other) {
      fireEvent.change(sel, { target: { value: other } });
      expect(useAnalysisStore.getState().checkCart[0]!.areas).toEqual([other]);
    }
    await next();
    expect(here()).toBe('/check/new?step=2');
    await next();
    await next();
    await next();
    expect(here()).toBe('/check/new?step=5');
    await act(async () => {
      await r.navigate(-1);
    });
    expect(here()).toBe('/check/new?step=4');
    expect(useAnalysisStore.getState().checkDraft!.reached).toBe(5);
  });
  it('후보 0곳 단지(자료에 없는 단지)는 다음으로 못 감 → 빼면 진행 · 빼면 checkCart에서도 빠짐', async () => {
    seed('N2c');
    cart([EUNMA, { ...JAGOK, cx_id: 'kapt:NOPE', url_id: 'kapt-NOPE', name: '없는 단지' }]);
    openList('/check/new?step=1');
    await ready();
    expect(screen.getByTestId('check-broker-none').textContent).toBe(C.brokerNone);
    const btn = screen.getByTestId('check-next') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.getAttribute('aria-describedby')).toBe('check-blocked-why');
    fireEvent.click(screen.getAllByTestId('check-remove')[1]!);
    expect(useAnalysisStore.getState().checkCart.map((x) => x.cx_id)).toEqual([EUNMA.cx_id]);
    await waitFor(() => expect((screen.getByTestId('check-next') as HTMLButtonElement).disabled).toBe(false));
  });
  it('2단계: 매물 유무 잠김, 끄면 임시 저장', async () => {
    seed('N2c');
    cart([EUNMA]);
    openList('/check/new?step=2');
    await ready();
    const rows = screen.getAllByTestId('check-question');
    expect(rows[0]!.getAttribute('data-q')).toBe('listing_exists');
    const box0 = rows[0]!.querySelector('input')!;
    expect(box0.disabled).toBe(true);
    expect(box0.checked).toBe(true);
    const floor = rows.find((x) => x.getAttribute('data-q') === 'floor')!.querySelector('input')!;
    fireEvent.click(floor);
    expect(useAnalysisStore.getState().checkDraft!.off).toEqual(['floor']);
  });
  it('2단계: 입주가 6개월 안이면 세입자·입주일이 자동으로 앞에(안내 문구)', async () => {
    seed('N2c', (p) => ({ ...p, fields: { ...p.fields, move_in_by: { value: '2027-02', source: 'user', confirmed: true, at: AT } } }));
    cart([EUNMA]);
    openList('/check/new?step=2');
    await ready();
    const ids = screen.getAllByTestId('check-question').map((x) => x.getAttribute('data-q'));
    expect(ids.slice(0, 3)).toEqual(['listing_exists', 'tenant', 'move_in_ready']);
    expect(screen.getAllByTestId('check-question-auto')[0]!.textContent).toBe(C.autoAdded);
  });
  it('3단계: 잠긴 4개 회색·말하지 않음, 켜면 미리보기 문장, 확인 안 된 값 안내', async () => {
    seed('N2c', (p) => {
      const f = { ...p.fields };
      if (f.homes) f.homes = { ...f.homes, confirmed: false };
      return { ...p, fields: f };
    });
    cart([EUNMA]);
    openList('/check/new?step=3');
    await ready();
    const row = (id: string) => screen.getAllByTestId('check-toggle').find((x) => x.getAttribute('data-t') === id)!;
    for (const id of ['income', 'assets', 'loan_product', 'deposit']) {
      expect(row(id).querySelector('input')!.disabled).toBe(true);
      expect(row(id).textContent).toContain(C.lockedNote);
    }
    fireEvent.click(row('budget').querySelector('input')!);
    expect(row('budget').textContent).toMatch(/대본에 들어가는 말: 예산은 \d+억대예요/);
    expect(row('homes').textContent).toContain(C.unconfirmedNote);
  });
  it('4단계: 사무소 목록(대표자명 없음)·대본 전문·버전·확인 번호 8자리', async () => {
    seed('N2c');
    cart([EUNMA]);
    openList('/check/new?step=4');
    await ready();
    expect(screen.getAllByTestId('check-broker').length).toBeGreaterThan(0);
    const script = screen.getByTestId('check-script');
    expect(script.querySelector('p')!.textContent).toBe(CHECK_TEXTS.script.opening.human);
    await waitFor(() => expect(screen.getByTestId('check-script-meta').textContent).toMatch(/대본 확인 번호 [0-9a-f]{8}$/));
    expect(screen.getByTestId('check-script-meta').textContent).toContain(CHECK_TEXTS.script.version);
    expect(document.body.textContent).not.toMatch(/대표자/);
  });
  it('5단계: 초안 띠 · 보내기 비활성(이유 연결) · 결제 준비 중 · 개발 모드에서만 보낼 값 접힘', async () => {
    seed('N2c');
    cart([EUNMA]);
    openList('/check/new?step=5');
    await ready();
    expect(screen.getByTestId('check-draft-band').textContent).toBe(C.draftBand);
    const send = screen.getByTestId('check-send') as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    expect(send.getAttribute('aria-describedby')).toBe('check-send-why');
    expect(screen.getByTestId('check-send-why').textContent).toBe(C.sendDisabled);
    expect(screen.getByTestId('check-pay').textContent).toBe(C.payPreparing);
    expect(screen.queryAllByTestId('check-consent').map((x) => x.getAttribute('data-c'))).toEqual(['server_store', 'call_proxy', 'contact_share']);
    // 테스트는 개발 모드(import.meta.env.DEV) — 접힘이 있다. 운영 빌드는 check:dist가 'check-dev-payload'를 막는다
    const fold = await screen.findByTestId('check-dev-payload');
    const json = JSON.parse(fold.querySelector('pre')!.textContent!) as Record<string, unknown>;
    expect(json.contact).toBeNull();
    expect(Object.keys(json)).toContain('script_hash');
  });
});

describe('A09a-2 접근성·금지어', () => {
  for (const step of [1, 2, 3, 4, 5])
    it(`${step}단계 a11y 위반 0 · 금지어 0`, async () => {
      seed('N2c');
      cart([EUNMA, JAGOK]);
      const { container } = openList(`/check/new?step=${step}`) as unknown as { container: HTMLElement };
      await ready();
      const res = await axe(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
      expect(res.violations.map((v) => v.id)).toEqual([]);
      expect(forbiddenIn(document.body.textContent ?? '')).toEqual([]);
      void container;
    });
});
