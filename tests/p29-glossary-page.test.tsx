/**
 * P29 D 용어 사전 화면(/glossary): "이 화면에서 하는 일" 한 줄, 분류 탭 5개(nowrap·←/→), 가나다순 표시, 검색(이름·다른 이름·한 줄 설명),
 * 주소 #id로 그 항목의 분류를 열고 이동, 사이드바 링크, axe 위반 0.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { legacyRoutes as routes } from '../src/router';
import { GLOSSARY_CATEGORY_LABEL } from '../src/config/glossary';
import { GLOSSARY_INDEX } from '../src/config/glossaryTerms';
import { GLOSSARY_WHAT } from '../src/lib/termCopy';

afterEach(cleanup);

const open = (path: string) => render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
const ids = () => screen.getAllByTestId('glossary-entry').map((e) => e.getAttribute('data-entry-id'));

describe('P29 D /glossary', () => {
  it('맨 위 한 줄·분류 탭 5개(한 줄)·가나다순', async () => {
    open('/glossary');
    expect((await screen.findByTestId('glossary-what')).textContent).toBe(GLOSSARY_WHAT);
    const tabs = within(screen.getByTestId('glossary-tablist')).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(Object.values(GLOSSARY_CATEGORY_LABEL));
    for (const t of tabs) expect(t.className).toMatch(/whitespace-nowrap/);
    expect(screen.getByTestId('glossary-sort').textContent).toContain('가나다순');
    const money = GLOSSARY_INDEX.filter((e) => e.category === 'money').map((e) => e.term).sort(new Intl.Collator('ko').compare);
    expect(screen.getAllByTestId('glossary-entry').map((e) => e.querySelector('h2')?.textContent)).toEqual(money);
  });

  it('←/→로 탭을 옮긴다', async () => {
    open('/glossary');
    const list = await screen.findByTestId('glossary-tablist');
    const first = within(list).getAllByRole('tab')[0]!;
    first.focus();
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(within(list).getByRole('tab', { selected: true }).textContent).toBe(GLOSSARY_CATEGORY_LABEL.home);
    expect(ids()).toContain('jeonse');
  });

  it('검색은 이름·다른 이름·한 줄 설명에서 찾는다', async () => {
    open('/glossary');
    const box = await screen.findByTestId('glossary-search');
    fireEvent.change(box, { target: { value: '토허제' } });
    expect(ids()).toEqual(['land-permit-zone']);
    fireEvent.change(box, { target: { value: 'LTV' } });
    expect(ids()).toContain('ltv');
    fireEvent.change(box, { target: { value: '19자리' } });
    expect(ids()).toEqual(['pnu']);
  });

  it('주소 #id로 그 분류를 열고 항목이 있다(검토 상태·출처 링크 포함)', async () => {
    open('/glossary#district-unit-plan');
    const item = (await screen.findAllByTestId('glossary-entry')).find((e) => e.getAttribute('data-entry-id') === 'district-unit-plan')!;
    expect(within(screen.getByTestId('glossary-tablist')).getByRole('tab', { selected: true }).textContent).toBe(GLOSSARY_CATEGORY_LABEL.planning);
    expect(item.textContent).toContain('동네를 계획적으로 가꾸려고');
    // P63-2d H-52 영현 일괄 승인 → 검토 끝
    expect(within(item).getByTestId('glossary-review').textContent).toBe('검토 끝');
    expect(within(item).getByText('국가법령정보센터 원문').getAttribute('href')).toMatch(/^https:\/\/www\.law\.go\.kr\//);
  });

  it('사이드바에 용어 사전 링크', async () => {
    open('/analyze/conditions');
    expect((await screen.findByTestId('sidebar-glossary-link')).getAttribute('href')).toBe('/glossary');
  });

  it('axe 위반 0', async () => {
    const { container } = open('/glossary');
    await screen.findByTestId('glossary-what');
    expect((await axe(container)).violations).toEqual([]);
  });
});
