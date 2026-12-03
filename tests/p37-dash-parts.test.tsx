/** P37 G 대시보드 부품: Accordion(기본 접힘·aria-expanded·Enter/Space로 열기)·StatTile(누름·tone), axe 위반 0, hex 직접 사용 없음 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import Accordion from '../src/components/dash/Accordion';
import StatTile from '../src/components/dash/StatTile';
import { DASH } from '../src/config/dash';

afterEach(cleanup);

describe('P37 G Accordion', () => {
  it('기본 접힘, 요약 줄은 접혀도 보임, 본문은 hidden', () => {
    render(<Accordion title="숫자" summary="숫자 4개" testId="acc">본문</Accordion>);
    const head = screen.getByTestId('acc-head');
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByTestId('acc-summary').textContent).toBe('숫자 4개');
    const body = document.getElementById(head.getAttribute('aria-controls')!)!;
    expect(body.hidden).toBe(true);
    expect(screen.queryByText('본문')).toBeNull();
  });
  it('Enter·Space로 열고 닫는다', async () => {
    const u = userEvent.setup();
    render(<Accordion title="단계" summary="지금: 착공" testId="acc">본문</Accordion>);
    const head = screen.getByTestId('acc-head');
    head.focus();
    await u.keyboard('{Enter}');
    expect(head.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('본문')).toBeTruthy();
    await u.keyboard(' ');
    expect(head.getAttribute('aria-expanded')).toBe('false');
  });
  it('defaultOpen이면 펼친 채로', () => {
    render(<Accordion title="미래 모습" defaultOpen testId="acc">본문</Accordion>);
    expect(screen.getByTestId('acc').dataset.open).toBe('1');
  });
});

describe('P37 G StatTile', () => {
  it('onClick이 있으면 버튼(키보드로 누름), 없으면 글자 칸', async () => {
    const u = userEvent.setup();
    const fn = vi.fn();
    render(
      <>
        <StatTile label="세대수" value="1,200세대" onClick={fn} testId="a" />
        <StatTile label="용적률" value="고시에 없음" tone="muted" testId="b" />
      </>,
    );
    expect(screen.getByTestId('a').tagName).toBe('BUTTON');
    screen.getByTestId('a').focus();
    await u.keyboard('{Enter}');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('b').tagName).toBe('DIV');
    expect(screen.getByTestId('b').dataset.tone).toBe('muted');
  });
});

describe('P37 G 접근성·색', () => {
  it('axe 위반 0(색 대비는 jsdom이라 끔)', async () => {
    const { container } = render(
      <main>
        <Accordion title="숫자" summary="숫자 4개" defaultOpen testId="acc">
          <StatTile label="세대수" value="1,200세대" onClick={() => {}} />
        </Accordion>
      </main>,
    );
    const res = await axe(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(res.violations.map((v) => v.id)).toEqual([]);
  });
  it('부품·모양 상수에 hex 색을 쓰지 않는다', () => {
    for (const f of ['src/components/dash/Accordion.tsx', 'src/components/dash/StatTile.tsx', 'src/config/dash.ts'])
      expect(fs.readFileSync(path.join(process.cwd(), ...f.split('/')), 'utf8'), f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(DASH.radius).toBeGreaterThan(0);
  });
});
