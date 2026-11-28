/**
 * P63-2 결정 A(D256): 면책 문구는 영현이 승인한 초안(docs/review/PUBLIC_TEXT_P63.md 3절) 문장 그대로.
 */
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Disclaimer from '../src/components/Disclaimer';
import PurposeCards from '../src/components/conditions/PurposeCards';
import {
  DISCLAIMER_DATES,
  DISCLAIMER_ESTIMATES,
  DISCLAIMER_MORE_LINES,
  DISCLAIMER_STORAGE,
  DISCLAIMER_TAX,
} from '../src/lib/disclaimerCopy';
import { FOLLOW_UP_COPY, PURPOSE_VIEW_COPY } from '../src/lib/purposeViewCopy';

const doc = readFileSync('docs/review/PUBLIC_TEXT_P63.md', 'utf8');
const draft = doc
  .split('\n')
  .filter((l) => l.startsWith('> '))
  .map((l) => l.slice(2))
  .join(' ');

describe('P63-2 면책 문구', () => {
  it('승인 기록이 3절에 있다', () => {
    expect(doc).toContain('영현 승인: 2026-11-29');
    expect(doc).toContain('승인 방법: 대화 지시(docs/plan/briefs/P63-2.md). 초안 문장 그대로 승인.');
  });

  it('넣은 문장은 모두 초안에 글자 그대로 있다', () => {
    for (const s of [DISCLAIMER_TAX, DISCLAIMER_DATES, DISCLAIMER_ESTIMATES, DISCLAIMER_STORAGE]) {
      expect(draft).toContain(s);
    }
  });

  it('세무 문장이 목적별 규칙 끝 줄의 옛 문장을 대신한다(하나만)', () => {
    expect(PURPOSE_VIEW_COPY.footer.startsWith(DISCLAIMER_TAX)).toBe(true);
    expect(PURPOSE_VIEW_COPY.footer).not.toContain('세금·대출은 개인 상황에 따라');
  });

  it('"더 알려 주기" 안내는 이 기기에만 문장으로 시작한다', () => {
    expect(FOLLOW_UP_COPY.note.startsWith(DISCLAIMER_STORAGE)).toBe(true);
    expect(FOLLOW_UP_COPY.note).not.toContain('답은 이 기기에만 저장돼요');
  });

  it('면책 줄 "더 알아보기"에 기준일·어림값 문장', () => {
    render(
      <MemoryRouter>
        <Disclaimer />
      </MemoryRouter>,
    );
    const more = screen.getByTestId('disclaimer-more');
    for (const s of DISCLAIMER_MORE_LINES) expect(more.textContent).toContain(s);
  });

  it('목적 카드 아래에 이 기기에만 문장', () => {
    render(<PurposeCards value={null} onChange={() => {}} />);
    expect(screen.getByTestId('purpose-cards-storage').textContent).toBe(DISCLAIMER_STORAGE);
  });
});
