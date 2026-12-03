/**
 * P63-0 §3 관문이 풀린 시험 상태(실제 자료는 그대로): 모듈 상수·용어 목록을 시험용으로 바꿔 배지가 사라지는지.
 *  - H-52: 용어 항목 review가 'reviewed'면 쉬운 설명 창에 "쉬운 설명(검토 전)"이 없다.
 *  - H-60: LAND_PRICE_VERIFIED(SOURCE.json verified와 같아야 하는 상수, D215)가 true면 '공시지가 추이' 머리의 '확인 전'이 없다.
 *    이 배지는 자료 파일을 받기 전 접힌 머리에 보여야 해서 상수로 정한다 — 영현이 H-60을 확인하면 SOURCE.json과 상수 두 곳을 함께 바꾼다(BADGE_INVENTORY.md).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Term from '../src/components/Term';
import { loadTermDetails } from '../src/lib/termDetails';
import { LandPriceBadge } from '../src/components/landPrice/LandPriceSection';

vi.mock('../src/config/landPrice', async (orig) => ({ ...(await orig<typeof import('../src/config/landPrice')>()), LAND_PRICE_VERIFIED: true }));
vi.mock('../src/components/useGlossaryIndex', async (orig) => {
  const m = await orig<typeof import('../src/components/useGlossaryIndex')>();
  return {
    ...m,
    useGlossaryIndex: () => {
      const real = m.useGlossaryIndex();
      return real ? { ...real, glossaryIndexEntry: (id: string) => {
        const e = real.glossaryIndexEntry(id);
        return e ? { ...e, review: 'reviewed' as const } : e;
      } } : real;
    },
  };
});

beforeAll(async () => {
  await loadTermDetails();
});
afterEach(cleanup);

describe('P63-0 관문 확인 시험 상태(모듈 바꿈)', () => {
  it('H-52: 검토 끝 항목은 "(검토 전)" 표시 없음', async () => {
    render(
      <MemoryRouter>
        <Term id="ltv" />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'LTV 쉬운 설명' }));
    await screen.findByRole('dialog');
    expect(screen.queryByTestId('term-draft')).toBeNull();
  });
  it('H-60: 상수가 true면 공시지가 머리 배지 없음', () => {
    const { container } = render(<LandPriceBadge />);
    expect(container.querySelector('[data-testid="land-price-unverified"]')).toBeNull();
  });
});
