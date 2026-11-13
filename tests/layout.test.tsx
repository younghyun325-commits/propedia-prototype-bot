import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { routes } from '../src/router';
import { SCREENS } from '../src/screens';
import { resetRulesCache } from '../src/data/loadRules';
import { DISCLAIMER_TEXT } from '../src/components/Disclaimer';

const rulesJson = fs.readFileSync(path.resolve(__dirname, '../public/data/rules.json'), 'utf8');

function renderAt(url: string) {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  resetRulesCache();
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(rulesJson, { status: 200, headers: { 'Content-Type': 'application/json' } }),
    ),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('레이아웃 스모크', () => {
  it.each(SCREENS.map((s) => [s.id, s.path, s.title] as const))(
    '%s %s 가 제목을 렌더한다',
    async (_id, p, title) => {
      renderAt(p);
      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      expect(screen.getByText('이 화면은 P4에서 만듭니다')).toBeInTheDocument();
      expect(screen.getByText(DISCLAIMER_TEXT)).toBeInTheDocument();
    },
  );

  it('S04의 다음은 S09로 간다', async () => {
    const router = renderAt('/analyze/funding/no-loan');
    const next = await screen.findByTestId('next-link');
    await userEvent.click(next);
    expect(router.state.location.pathname).toBe('/analyze/funding/result');
    expect(
      await screen.findByRole('heading', { level: 1, name: '최종 조달 가능 금액' }),
    ).toBeInTheDocument();
  });

  it('/는 /analyze/conditions로 보낸다', async () => {
    const router = renderAt('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: '어떤 매물을 찾고 계세요?' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/analyze/conditions');
  });

  it('없는 경로는 한국어 404', async () => {
    renderAt('/nope');
    expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeInTheDocument();
  });

  it('/dev/rules가 룰 표를 그리고 확인 전 배지를 단다', async () => {
    renderAt('/dev/rules');
    expect(await screen.findByText('규제지역 무주택·처분조건부 LTV')).toBeInTheDocument();
    expect(screen.getAllByText('확인 전').length).toBeGreaterThan(0);
    expect(screen.getAllByText('값 없음').length).toBeGreaterThan(0);
    expect(screen.getByText('15억 이하 6억 · 25억 이하 4억 · 25억 초과 2억')).toBeInTheDocument();
  });

  it('규칙 파일을 못 불러오면 한국어 안내를 띄운다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('x', { status: 500 })),
    );
    renderAt('/analyze/conditions');
    expect(await screen.findByRole('alert')).toHaveTextContent('불러오지 못했어요');
  });

  it('UI에 추천·유망 문구가 없다', async () => {
    for (const s of SCREENS) {
      renderAt(s.path);
      await screen.findByRole('heading', { level: 1, name: s.title });
      expect(document.body.textContent).not.toMatch(/추천|유망|사세요/);
      cleanup();
    }
  });
});
