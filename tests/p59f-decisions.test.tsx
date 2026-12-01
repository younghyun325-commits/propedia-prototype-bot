/**
 * P59F 결정 정리(D221~D224) + D205 이름 규칙.
 *  - D221 목적이 정하는 것은 활용 방식의 기본값뿐: 그렇게 정해진 값이면 조건 패널 활용 방식 줄 아래 "목적에 맞춰 '○○'로 골랐어요 · 바꾸기",
 *    사람이 고르면 그 줄이 없다(판정 불변은 p53-fit-unchanged가 목적 4종 × 시나리오 4로 본다).
 *  - D222 지도에 없는 사업의 조감도 기록은 MEDIA_TODO.md에 "조감도 기록 있음 · 지도 표시 대기"로 따로.
 *  - D223 금지어 예외는 사유·승인자·승인일이 있어야 쓴다(없으면 그 문장이 검사에 걸림).
 *  (D224 배경 타일 실패 안내는 tests/p59f-basemap.test.ts)
 *  - D205 화면을 그리는 테스트는 .tsx(옛 .ts 9개를 옮김).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConditionOverlays from '../src/components/conditions/ConditionOverlays';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { openConditionPanel, resetConditionUi } from '../src/lib/conditionUiStore';
import { setPurposeWithPreselect } from '../src/lib/purposeStore';
import { ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { isPurposePreselected, purposePreselectMessage, purposePreselectedLine } from '../src/lib/purposeCopy';
import { WORDING_EXCEPTIONS, exceptionTexts, forbiddenIn, wordingExceptionOk } from '../src/lib/wording';
import { gapsMarkdown } from '../scripts/media/gaps';

const ROOT = path.resolve(__dirname, '..');

describe('D221 목적이 고른 활용 방식 표시', () => {
  beforeEach(() => {
    localStorage.clear();
    resetConditionUi();
    useAnalysisStore.getState().reset();
    useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, pathTouchedByUser: false });
  });
  afterEach(() => {
    act(() => resetConditionUi());
    cleanup();
  });

  it('목적이 정한 값이면 한 줄 + [바꾸기], 사람이 고르면 줄이 없다', async () => {
    act(() => {
      setPurposeWithPreselect('remote_investor');
    });
    expect(isPurposePreselected(ensureProfile().fields['listing.use'])).toBe(true);
    render(
      <MemoryRouter>
        <ConditionOverlays />
      </MemoryRouter>,
    );
    act(() => openConditionPanel(null, 'use'));
    const line = await screen.findByTestId('panel-purpose-preselected', {}, { timeout: 10_000 });
    const value = screen.getByTestId('condition-row-listing.use').querySelector('[data-testid="condition-row-value"]')!.textContent!;
    expect(line.textContent).toContain(purposePreselectedLine(value));
    expect(screen.getByTestId('panel-purpose-preselected-change').textContent).toBe('바꾸기');
    act(() => {
      setCondition('listing.use', 'live', 'user', 'panel');
    });
    expect(isPurposePreselected(ensureProfile().fields['listing.use'])).toBe(false);
    // A07-0 A-3: 부하가 있으면 store 변경 뒤 화면 반영이 한 작업 늦다(store 값은 위에서 이미 확인) — 화면은 반영될 때까지 기다려 본다
    await waitFor(() => expect(screen.queryByTestId('panel-purpose-preselected')).toBeNull());
  });

  it('알아보는 규칙: 출처 답에서 정함 + 근거가 목적 문장일 때만', () => {
    expect(isPurposePreselected({ source: 'derived', basis: purposePreselectMessage('first_home') })).toBe(true);
    expect(isPurposePreselected({ source: 'user', basis: purposePreselectMessage('first_home') })).toBe(false);
    expect(isPurposePreselected({ source: 'derived', basis: '다른 규칙' })).toBe(false);
    expect(isPurposePreselected(null)).toBe(false);
  });
});

describe('D222 조감도 기록 있음 · 지도 표시 대기', () => {
  it('지도에 없는 사업(조감도 기록 있음)은 따로 묶음, 지도에 있는 사업은 넣지 않는다', () => {
    const md = gapsMarkdown(
      [
        { id: 'a', name: '가 사업', stage: '정비구역 지정', renderings: 1, onMap: false },
        { id: 'b', name: '나 사업', stage: '정비구역 지정', renderings: 2, onMap: true },
        { id: 'c', name: '다 사업', stage: '정비구역 지정', renderings: 0, onMap: false },
      ],
      [],
    );
    const sec = md.split('## 조감도 기록 있음 · 지도 표시 대기 1곳')[1]!.split('## ')[0]!;
    expect(sec).toContain('| a | 가 사업 |');
    expect(sec).not.toContain('| b |');
    expect(sec).not.toContain('| c |');
  });
  it('저장소 목록: 도곡개포한신은 P61-2에서 구역이 그려져 그 묶음에서 빠졌다(0곳)', () => {
    const md = fs.readFileSync(path.join(ROOT, 'docs', 'review', 'MEDIA_TODO.md'), 'utf8');
    expect(md).toContain('## 조감도 기록 있음 · 지도 표시 대기 0곳');
    const sec = md.split('## 조감도 기록 있음 · 지도 표시 대기')[1]!.split('\n## ')[0]!;
    expect(sec).not.toContain('dogok-gaepo-hanshin');
  });
});

describe('D223 금지어 영구 예외', () => {
  it('예외마다 사유·승인자·승인일이 있다', () => {
    expect(WORDING_EXCEPTIONS.length).toBe(1);
    for (const e of WORDING_EXCEPTIONS) expect(wordingExceptionOk(e)).toBe(true);
    expect(WORDING_EXCEPTIONS[0]).toMatchObject({ text: '금리가 오를 수 있다고', approved_by: '영현', approved_on: '2026-11-27' });
  });
  it('사유가 없으면 예외로 쓰지 않아 그 문장이 금지어 검사에 걸린다', () => {
    const noReason = [{ text: '금리가 오를 수 있다고', reason: '', approved_by: '영현', approved_on: '2026-11-27' }];
    expect(exceptionTexts(noReason)).toEqual([]);
    expect(wordingExceptionOk({ text: 'x', reason: 'y', approved_by: '', approved_on: '2026-11-27' })).toBe(false);
    expect(wordingExceptionOk({ text: 'x', reason: 'y', approved_by: '영현', approved_on: '11-27' })).toBe(false);
    // 지금 목록에서는 그 문장이 통과
    expect(forbiddenIn('금리가 오를 수 있다고 보고 금리를 더 높게 잡아요')).toEqual([]);
  });
});

describe('D205 화면을 그리는 테스트는 .tsx', () => {
  it('tests/*.ts 중 jsdom + testing-library로 그리는 파일이 없다', () => {
    const bad = fs
      .readdirSync(path.join(ROOT, 'tests'))
      .filter((f) => f.endsWith('.test.ts'))
      .filter((f) => {
        const t = fs.readFileSync(path.join(ROOT, 'tests', f), 'utf8');
        return t.includes('@vitest-environment jsdom') && t.includes('@testing-library/react');
      });
    expect(bad).toEqual([]);
  });
});
