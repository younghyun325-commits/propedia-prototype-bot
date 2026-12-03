/**
 * P29 C <Term> 쉬운 설명: 누르기·Enter·Space로 열림(마우스를 올리기만 해서는 안 열림), Esc·바깥 누르기로 닫히고 ? 버튼으로 포커스가 돌아옴,
 * 검토 전 표시, "쉬운 설명 항상 보기"(inline) 켜기/끄기, 같은 용어는 첫 등장만 설명, axe 위반 0.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import Term from '../src/components/Term';
import TermText from '../src/components/TermText';
import { loadTermDetails } from '../src/lib/termDetails';
import { TERM_DRAFT_NOTE } from '../src/lib/termCopy';
import { useUiPrefs } from '../src/store/uiPrefs';
import { GLOSSARY_INDEX } from '../src/config/glossaryTerms';

const wrap = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

beforeAll(async () => {
  await loadTermDetails();
});
afterEach(() => {
  cleanup();
  act(() => useUiPrefs.getState().setTermInline(false));
  localStorage.clear();
});

describe('P29 C <Term>', () => {
  it('자식이 없으면 사전 이름, ? 버튼 이름은 "LTV 쉬운 설명", 화면 글(textContent)에 ?가 더해지지 않는다', () => {
    const { container } = wrap(
      <p>
        <Term id="ltv" /> 한도
      </p>,
    );
    expect(container.textContent).toBe('LTV 한도');
    expect(screen.getByRole('button', { name: 'LTV 쉬운 설명' })).toBeTruthy();
    expect(container.querySelector('[data-term="ltv"]')).not.toBeNull();
  });

  it('마우스를 올리기만 해서는 열리지 않고, 누르면 열린다', async () => {
    wrap(<Term id="ltv">LTV</Term>);
    const btn = screen.getByRole('button', { name: 'LTV 쉬운 설명' });
    fireEvent.mouseEnter(btn);
    fireEvent.mouseOver(btn);
    fireEvent.pointerEnter(btn);
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(btn);
    const dlg = await screen.findByRole('dialog', { name: 'LTV' });
    expect(dlg.textContent).toContain('집값 중에서 은행이 빌려줄 수 있는 몫의 비율이에요.');
    expect(dlg.textContent).toContain('비율이 낮을수록 내 돈이 더 필요해요.');
    expect(dlg.querySelector('a')?.getAttribute('href')).toBe('/glossary#ltv');
    expect(btn.getAttribute('aria-expanded')).toBe('true');
  });

  it('Enter·Space로 열고 Esc로 닫으면 ? 버튼으로 포커스가 돌아온다', async () => {
    const user = userEvent.setup();
    wrap(<Term id="dsr" />);
    const btn = screen.getByRole('button', { name: 'DSR 쉬운 설명' });
    btn.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog', { name: 'DSR' })).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(btn);
    await user.keyboard(' ');
    expect(await screen.findByRole('dialog', { name: 'DSR' })).toBeTruthy();
  });

  it('바깥을 누르면 닫히고 포커스가 돌아온다', async () => {
    wrap(
      <div>
        <Term id="jeonse" />
        <p data-testid="outside">바깥</p>
      </div>,
    );
    const btn = screen.getByRole('button', { name: '전세 쉬운 설명' });
    await userEvent.click(btn);
    expect(await screen.findByRole('dialog')).toBeTruthy();
    fireEvent.mouseDown(screen.getByTestId('outside'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(btn);
  });

  it('검토 끝 항목은 "쉬운 설명(검토 전)"을 붙이지 않는다(P63-2d H-52 일괄 승인 — 검토 전이면 붙는 문구는 그대로)', async () => {
    expect(TERM_DRAFT_NOTE).toBe('쉬운 설명(검토 전)');
    expect(GLOSSARY_INDEX.find((e) => e.id === 'ltv')?.review).toBe('reviewed');
    wrap(<Term id="ltv" />);
    await userEvent.click(screen.getByRole('button', { name: 'LTV 쉬운 설명' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(screen.queryByTestId('term-draft')).toBeNull();
  });

  it('"쉬운 설명 항상 보기": 기본 끔, 켜면 inline 자리만 한 줄 설명을 용어 밑에', () => {
    expect(useUiPrefs.getState().termInline).toBe(false);
    const { container } = wrap(
      <div>
        <h2>
          <Term id="ltv" inline />
        </h2>
        <p>
          <Term id="dsr" />
        </p>
      </div>,
    );
    expect(container.querySelector('[data-term-inline]')).toBeNull();
    act(() => useUiPrefs.getState().setTermInline(true));
    expect(container.querySelector('[data-term-inline="ltv"]')?.textContent).toBe('집값 중에서 은행이 빌려줄 수 있는 몫의 비율이에요.');
    expect(container.querySelector('[data-term-inline="dsr"]')).toBeNull();
    act(() => useUiPrefs.getState().setTermInline(false));
    expect(container.querySelector('[data-term-inline]')).toBeNull();
  });

  it('같은 용어가 여러 번 나오면 문서 순서로 첫 등장만 설명을 단다(TermText)', () => {
    const { container } = wrap(
      <div>
        <p>
          <TermText text="전세가율과 전세 보증금" />
        </p>
        <p>
          <TermText text="전세를 놓으면 보증금을 받아요" />
        </p>
      </div>,
    );
    const terms = [...container.querySelectorAll('[data-term]')].map((e) => e.getAttribute('data-term'));
    expect(terms).toEqual(['jeonse-ratio', 'jeonse', 'deposit']);
    expect(container.textContent).toBe('전세가율과 전세 보증금전세를 놓으면 보증금을 받아요');
  });

  it('첫 등장이 사라지면 다음 것이 설명을 이어받는다', () => {
    function Two({ show }: { show: boolean }) {
      return (
        <div>
          {show && (
            <p>
              <Term id="ltv" />
            </p>
          )}
          <p data-testid="second">
            <Term id="ltv" />
          </p>
        </div>
      );
    }
    const { rerender } = wrap(<Two show />);
    expect(screen.getByTestId('second').querySelector('[data-term]')).toBeNull();
    rerender(
      <MemoryRouter>
        <Two show={false} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('second').querySelector('[data-term="ltv"]')).not.toBeNull();
  });

  it('axe 위반 0(닫힘·열림)', async () => {
    const { container } = wrap(
      <main>
        <h1>
          <Term id="ltv" inline />
        </h1>
        <p>
          <TermText text="DSR과 스트레스 DSR" />
        </p>
      </main>,
    );
    expect((await axe(container)).violations).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'LTV 쉬운 설명' }));
    await screen.findByRole('dialog');
    expect((await axe(document.body)).violations).toEqual([]);
  });
});
