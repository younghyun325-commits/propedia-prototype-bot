/**
 * P38 E 대시보드 부품: 새 부품 4개(DashPanel·ListRow·SourceBadge·ActionCard) 렌더·키보드·aria-expanded·axe,
 * 부품 6개(+ P37 Accordion·StatTile) 모두 hex·px를 직접 쓰지 않음(모양 상수 config/dash.ts, 색은 토큰).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import DashPanel from '../src/components/dash/DashPanel';
import ListRow from '../src/components/dash/ListRow';
import SourceBadge from '../src/components/dash/SourceBadge';
import ActionCard from '../src/components/dash/ActionCard';
import Accordion from '../src/components/dash/Accordion';
import StatTile from '../src/components/dash/StatTile';
import { SOURCE_BADGE_LABEL } from '../src/lib/dashCopy';
import { DASH } from '../src/config/dash';

afterEach(cleanup);

/** axe 위반(색 대비는 jsdom이라, region은 부품 단독 렌더라 끔 — tests/a11y와 같은 이유) */
async function violations(): Promise<string[]> {
  const r = await axe(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  return r.violations.map((v) => v.id);
}

describe('P38 E DashPanel', () => {
  it('제목·본문, 접기는 Enter·Space(aria-expanded), 글자 예산 영역 이름', async () => {
    render(
      <DashPanel title="지도 자료" collapsible textBudget="settings-content" testId="p" action={<button type="button">동작</button>}>
        <p>본문</p>
      </DashPanel>,
    );
    const t = screen.getByTestId('p-toggle');
    expect(t.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('p').dataset.textBudget).toBe('settings-content');
    t.focus();
    await userEvent.keyboard('{Enter}');
    expect(t.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('본문')).toBeNull();
    await userEvent.keyboard(' ');
    expect(t.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('본문')).toBeTruthy();
    expect(await violations()).toEqual([]);
  });
  it('접기 없는 카드는 제목 h2', () => {
    render(<DashPanel title="조달 결과">x</DashPanel>);
    expect(screen.getByRole('heading', { name: '조달 결과' })).toBeTruthy();
  });
});

describe('P38 E ListRow', () => {
  it('이름(말줄임·title·data-role=name) · 오른쪽 숫자 · 화살표, 누르면 onSelect(키보드 포함)', async () => {
    const on = vi.fn();
    render(<ListRow title="압구정아파트지구 특별계획구역 6-1 재건축" meta="2/9단계" onSelect={on} expandable current testId="r" />);
    const b = screen.getByTestId('r');
    const name = b.querySelector('[data-role="name"]')!;
    expect(name.getAttribute('title')).toBe('압구정아파트지구 특별계획구역 6-1 재건축');
    expect(name.className).toMatch(/truncate/);
    expect(b.getAttribute('aria-current')).toBe('true');
    b.focus();
    await userEvent.keyboard('{Enter}');
    expect(on).toHaveBeenCalledTimes(1);
    expect(await violations()).toEqual([]);
  });
});

describe('P38 E SourceBadge', () => {
  it('출처 5종 + 잠금, 아이콘과 글자를 함께', () => {
    render(
      <>
        {(['user_edited', 'llm_inferred', 'answer_rule', 'derived', 'default'] as const).map((s) => (
          <SourceBadge key={s} source={s} testId={`b-${s}`} />
        ))}
        <SourceBadge source="user_edited" locked testId="b-locked" />
      </>,
    );
    expect(screen.getByTestId('b-llm_inferred').textContent).toBe('AI가 채움');
    expect(screen.getByTestId('b-answer_rule').textContent).toBe('답에서 정함');
    expect(screen.getByTestId('b-derived').textContent).toBe(SOURCE_BADGE_LABEL.derived);
    expect(screen.getByTestId('b-locked').textContent).toBe('내가 입력고정');
    expect(screen.getByTestId('b-locked').querySelectorAll('svg')).toHaveLength(2);
  });
});

describe('P38 E ActionCard', () => {
  it('제목·한 줄·버튼(P43에서 쓴다)', async () => {
    const on = vi.fn();
    render(<ActionCard title="중개사무소 보기" desc="관심 단지 근처 사무소예요" action={{ label: '보기', onClick: on }} testId="a" />);
    fireEvent.click(screen.getByTestId('a-action'));
    expect(on).toHaveBeenCalled();
    expect(screen.getByTestId('a').querySelector('[data-role="title"]')!.textContent).toBe('중개사무소 보기');
    expect(await violations()).toEqual([]);
  });
});

describe('P38 E P37 부품 유지', () => {
  it('Accordion 기본 접힘·요약 보임, StatTile 값·이름', () => {
    render(
      <>
        <Accordion title="왜 이 색이에요?" summary="가격이 기준 안" testId="acc">
          <p>세부</p>
        </Accordion>
        <StatTile value="2014" label="준공 연도" testId="st" />
      </>,
    );
    expect(screen.getByTestId('acc-head').getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByTestId('acc-summary').textContent).toBe('가격이 기준 안');
    expect(screen.getByTestId('st-value').textContent).toBe('2014');
  });
  it('부품 6개는 hex·px를 직접 쓰지 않는다(모양 상수 config/dash.ts)', () => {
    const dir = path.join(process.cwd(), 'src', 'components', 'dash');
    const files = ['DashPanel.tsx', 'StatTile.tsx', 'ListRow.tsx', 'Accordion.tsx', 'SourceBadge.tsx', 'ActionCard.tsx'];
    for (const f of files) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(src, f).not.toMatch(/\d+px/);
      expect(src, f).not.toMatch(/\[\d+px\]/);
    }
    expect(DASH.radius).toBe(12);
    expect(DASH.space).toEqual({ sm: 8, md: 12, lg: 16 });
  });
});
