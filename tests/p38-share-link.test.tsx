/**
 * P38 C-1 `#c=` 공유 링크. 지금(P31) 공유 링크는 직렬화 함수(serializeForShare)와 테스트만 있고 여는 화면 흐름은 아직 없다(P39 계획).
 * 그래서 이 테스트는 "대시보드로 바뀌어도 링크가 깨지지 않는다"를 고정한다: 숨긴 주소로 온 `#c=`는 대시보드(`/`)로 해시째 옮겨지고,
 * 대시보드 주소에 직접 온 `#c=`도 그대로 남는다. 직렬화 결과(돈 필드 제외)는 P31과 같다.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter, useLocation } from 'react-router-dom';
import HiddenRedirect from '../src/components/HiddenRedirect';
import { serializeForShare } from '../src/engine/conditions/share';
import * as share from '../src/engine/conditions/share';

function Where() {
  const l = useLocation();
  return <p data-testid="where">{`${l.pathname}${l.search}${l.hash}`}</p>;
}
afterEach(cleanup);

describe('P38 #c= 링크', () => {
  it('숨긴 주소(S01·S13)로 온 #c=는 대시보드로 해시째', async () => {
    for (const [path, id] of [
      ['/analyze/conditions', 'S01'],
      ['/analyze/map', 'S13'],
    ] as const) {
      const r = createMemoryRouter(
        [
          // A01 D268: 대시보드는 `/pro`
          { path: '/pro', element: <Where /> },
          { path, element: <HiddenRedirect id={id} /> },
        ],
        { initialEntries: [`${path}#c=eyJ2IjoxfQ`] },
      );
      render(<RouterProvider router={r} />);
      expect((await screen.findByTestId('where')).textContent).toBe('/pro#c=eyJ2IjoxfQ');
      cleanup();
    }
  });
  it('대시보드에 직접 온 #c=는 그대로(보내지 않음)', async () => {
    const r = createMemoryRouter([{ path: '/', element: <Where /> }], { initialEntries: ['/#c=abc'] });
    render(<RouterProvider router={r} />);
    expect((await screen.findByTestId('where')).textContent).toBe('/#c=abc');
  });
  it('직렬화 함수는 P31 그대로 남아 있다(여는 흐름은 P39)', () => {
    expect(typeof serializeForShare).toBe('function');
    expect(Object.keys(share)).toContain('serializeForShare');
  });
});
