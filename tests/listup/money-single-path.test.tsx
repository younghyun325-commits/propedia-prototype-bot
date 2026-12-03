/**
 * A06-0 A-1 돈 구간 계산 한 곳(D301): `/profile`·`/list`·`review:listup`이 모두 lib/listupMoney `computeListupMoney` 하나만 부르고,
 * 프리셋 N1c~N4c에서 `/profile` 표시 값 = `/list` 계산 값(useListupMoney) = review:listup 값(scripts/listup/presets).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { useListupMoney } from '../../src/app/listup/useListup';
import { useAnalysisStore } from '../../src/store/analysis';
import { formatBudgetEdge } from '../../src/lib/listupMoney';
import { listupPresets } from '../../scripts/listup/presets';
import { installFetch } from '../helpers/smokeHarness';
import { seed } from '../app/listup/listHarness';
import { ROOT } from './helpers';

vi.setConfig({ testTimeout: 30_000 });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const PRESETS = ['N1c', 'N2c', 'N3c', 'N4c'];
const review = new Map(listupPresets(ROOT).map((p) => [p.id, p.profile.money]));

describe('A06-0 A-1 호출 지점', () => {
  it('돈 구간을 만드는 곳은 computeListupMoney 하나(화면 두 곳은 같은 훅, 검토 문서는 같은 함수)', () => {
    expect(read('src/lib/useListupMoney.ts')).toMatch(/computeListupMoney\(/);
    expect(read('src/app/intake/ProfilePage.tsx')).toMatch(/useListupMoneyCalc\(/);
    expect(read('src/app/listup/useListup.ts')).toMatch(/useListupMoneyCalc\(/);
    expect(read('scripts/listup/presets.ts')).toMatch(/computeListupMoney\(/);
    // deriveMaxPriceBand를 직접 부르는 화면·스크립트는 없다(엔진 함수 자체와 그 테스트만)
    const callers = ['src/app/intake/ProfilePage.tsx', 'src/app/listup/useListup.ts', 'scripts/listup/presets.ts', 'scripts/listup/review.ts'].filter(
      (p) => fs.existsSync(path.join(ROOT, p)) && /deriveMaxPriceBand\(/.test(read(p)),
    );
    expect(callers).toEqual([]);
    expect(read('src/lib/useListupMoney.ts')).toMatch(/useMortgageProducts\(\)/);
    expect(read('src/lib/useListupMoney.ts')).toMatch(/useCreditProducts\(\)/);
  });
});

describe('A06-0 A-1 프리셋 4개: /profile = /list = review:listup', () => {
  for (const id of PRESETS)
    it(id, async () => {
      const want = review.get(id)!;
      expect(want, id).toBeTruthy();
      // /list 계산 값(같은 훅)
      seed(id);
      installFetch();
      const fields = useAnalysisStore.getState().profile!.fields;
      const h = renderHook(() => useListupMoney(fields));
      await waitFor(() => expect(h.result.current).not.toBeUndefined(), { timeout: 15_000 });
      expect(h.result.current).toEqual(want);
      h.unmount();
      // /profile 표시 값
      const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/profile'] });
      render(<RouterProvider router={r} />);
      const v = await screen.findByTestId('profile-maxprice-value', undefined, { timeout: 15_000 });
      const text = want.lowMan === want.highMan ? `약 ${formatBudgetEdge(want.lowMan)}` : `약 ${formatBudgetEdge(want.lowMan)}~${formatBudgetEdge(want.highMan)}`;
      expect(v.textContent).toContain(text);
    });
});
