/**
 * A07-1 B-5 단지 상세: 주소 처리(형식 오류·별칭 이동·없음·retired·정상), ?area·?section, 확인 조건 0개일 때 섹션 대체,
 * 리스트에 있음/가격 없음/빠짐 세 가지 요약 줄, 섹션 바로가기. 실제 public/data(리스트 테스트와 같은 도우미).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { openList, seed } from '../listup/listHarness';
import { aliasesLoader } from '../../../src/app/complex/useComplexDetail';
import { masterLoader } from '../../../src/app/listup/loadListupData';
import { COMPLEX_COPY as C } from '../../../src/app/complex/complexCopy';
import { SAMPLE } from './samples';

vi.setConfig({ testTimeout: 30_000 });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const page = () => screen.findByTestId('complex-page', {}, { timeout: 20_000 });

describe('A07-1 /complex 주소 처리', () => {
  it('① 형식 오류 · ③ 없음 → 찾을 수 없어요 + 리스트로', async () => {
    seed('N2c');
    openList('/complex/..%2F..%2Fetc');
    expect((await screen.findByTestId('complex-not-found', {}, { timeout: 20_000 })).textContent).toContain(C.notFoundTitle);
    cleanup();
    openList('/complex/kapt-ZZZZZZ');
    await screen.findByTestId('complex-not-found', {}, { timeout: 20_000 });
    expect(screen.getByTestId('complex-to-list').getAttribute('href')).toBe('/list');
  });
  it('② 옛 id → 새 주소로 바꿔 이동(replace, 쿼리 유지) · ④ retired → 기본 정보 + 안내, 아래 섹션 없음', async () => {
    seed('N2c');
    aliasesLoader.reset();
    masterLoader.reset();
    const { r } = openList('/complex/kapt-OLD1?area=30', () => {
      const real = globalThis.fetch;
      vi.stubGlobal('fetch', async (u: RequestInfo | URL, init?: RequestInit) => {
        const url = String(u);
        if (url.endsWith('complex-id-aliases.json')) return new Response(JSON.stringify({ version: 1, note: '', aliases: { 'kapt:OLD1': 'kapt:A13583507' } }), { status: 200 });
        if (url.endsWith('complex-master.json')) {
          const res = await real(u, init);
          const m = (await res.json()) as { complexes: { cx_id: string; retired?: true }[] };
          for (const x of m.complexes) if (x.cx_id === 'kapt:A10027985') x.retired = true;
          return new Response(JSON.stringify(m), { status: 200 });
        }
        return real(u, init);
      });
    });
    await page();
    expect(r.state.location.pathname).toBe('/complex/kapt-A13583507');
    expect(r.state.location.search).toBe('?area=30');
    expect(r.state.historyAction).toBe('REPLACE');
    await r.navigate('/complex/kapt-A10027985');
    expect((await screen.findByTestId('complex-retired')).textContent).toBe(C.retired);
    expect(screen.queryByTestId('complex-sec-price')).toBeNull();
    aliasesLoader.reset();
    masterLoader.reset();
  });
  it('⑤ 정상: 제목·머리(세대수·준공 후 n년)·document.title', async () => {
    seed('N2c');
    openList(`/complex/${SAMPLE.eunma}`);
    await page();
    expect(screen.getByTestId('complex-name').textContent).toBe('은마');
    expect(screen.getByTestId('complex-households').textContent).toBe('4,424세대');
    expect(screen.getByTestId('complex-approved').textContent).toMatch(/^1979년 준공 · 준공 후 \d+년$/);
    // 제목은 효과(effect)에서 바뀐다 — 부하가 있으면 한 작업 뒤(A07-0 A-3과 같은 이유)
    await waitFor(() => expect(document.title).toBe('은마 · Propedia'));
  });
});

describe('A07-1 요약 줄 세 가지', () => {
  it('리스트에 있음(N2c 강남자곡힐스테이트) · 가격 자료 없음(골든카운티) · 빠짐(은마)', async () => {
    seed('N2c');
    const { r } = openList(`/complex/${SAMPLE.jagok}`);
    await page();
    await waitFor(() => expect(screen.getByTestId('complex-judge').getAttribute('data-judge')).toBe('item'));
    expect(screen.getByTestId('complex-judge').textContent).toMatch(/^내 조건으로 맞는 단지예요 · 맞음 \d+ · 안 맞음 \d+ · 모름 \d+$/);
    await r.navigate(`/complex/${SAMPLE.unknown}`);
    await waitFor(() => expect(screen.getByTestId('complex-judge').textContent).toBe(C.inUnknown));
    await r.navigate(`/complex/${SAMPLE.eunma}`);
    await waitFor(() => expect(screen.getByTestId('complex-judge').getAttribute('data-judge')).toBe('excluded'));
    expect(screen.getByTestId('complex-judge').textContent).toMatch(/^내 조건에서는 빠진 단지예요 · 이유 \d+개 보기$/);
    // 빠진 단지는 이유 줄(리스트와 같은 문장) — 완화 문장 없음
    const ex = screen.getByTestId('conds-excluded');
    expect(ex.textContent).not.toMatch(/바꾸면|들어올 수/);
    expect(within(ex).getAllByText(/✗/).length).toBeGreaterThan(0);
  });
  it('확인된 조건이 0개면 조건 섹션·살 수 있나 대신 안내, 정보 섹션(가격)은 그대로', async () => {
    seed(null);
    openList(`/complex/${SAMPLE.eunma}`);
    await page();
    expect(screen.getByTestId('complex-no-conds').textContent).toContain(C.noConds);
    expect(screen.queryByTestId('complex-sec-conds')).toBeNull();
    expect(screen.queryByTestId('complex-sec-afford')).toBeNull();
    expect(screen.getByTestId('complex-sec-price')).toBeTruthy();
  });
});

describe('A07-1 보기 설정 쿼리·바로가기', () => {
  it('?area=84(㎡) → 30평대, 칩을 누르면 ?area= 바꿈(replace), 바로가기 칩 → ?section=', async () => {
    seed('N2c');
    const { r } = openList(`/complex/${SAMPLE.eunma}?area=84`);
    await page();
    await waitFor(() => expect(screen.getAllByTestId('price-area-chip').length).toBeGreaterThan(1));
    const pressed = () => screen.getAllByTestId('price-area-chip').find((b) => b.getAttribute('aria-pressed') === 'true')?.textContent;
    expect(pressed()).toBe('30평대');
    fireEvent.click(screen.getAllByTestId('price-area-chip').find((b) => b.textContent === '20평대')!);
    await waitFor(() => expect(r.state.location.search).toBe('?area=20'));
    expect(r.state.historyAction).toBe('REPLACE');
    fireEvent.click(screen.getByTestId('complex-nav-price'));
    await waitFor(() => expect(r.state.location.search).toContain('section=price'));
    // 개인 값은 주소에 없음
    expect(r.state.location.search).not.toMatch(/cash|income|money|budget/);
  });
});
