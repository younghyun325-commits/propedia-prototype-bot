/**
 * P54 4-1 카드 구조: 자리("좋은 점·아쉬운 점" 바로 위)·섹션 올리기 대상, 처음 3개 펼침 + "기타 규칙 n개", 항목(번호·분류 배지·이름·쉬운 설명·내 조건에서는·확인 전·근거 보기/근거 준비 중),
 * 요약 상자(왼쪽 막대·확인 전 배지), 맨 아래 한 줄 늘, "알아 둘 규칙" 섹션·묶음 없음, 글자 예산(inspector-complex 200자 — 접힌 기본 상태).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { setCondition } from '../src/lib/conditionProfileStore';
import { PURPOSE_VIEW_COPY as C } from '../src/lib/purposeViewCopy';
import { PROS_CONS_COPY } from '../src/lib/prosConsCopy';
import { OPEN_RULES } from '../src/domain/purposeView';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import { failing, installFetch } from './helpers/smokeHarness';
import { openPurpose, renderCard, ruleIds, rulesReady } from './helpers/p54Card';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useMapStore.setState({ selected: null, future: { status: 'none', file: null } });
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose: 'remote_investor', pathTouchedByUser: false });
  setCondition('funding.totalAssetsMan', 120000, 'user');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P54 "나에게 중요한 것" 구조', () => {
  it('자리: 좋은 점·아쉬운 점 바로 위, 기본 접힘, 섹션 올리기 대상', () => {
    renderCard();
    const secs = [...screen.getByTestId('dash-card-sections').querySelectorAll(':scope > section')].map((s) => s.getAttribute('data-testid'));
    expect(secs.indexOf('dash-sec-purpose')).toBe(secs.indexOf('dash-sec-proscons') - 1);
    expect(screen.getByTestId('dash-sec-purpose')).toHaveAttribute('data-open', '0');
    expect(screen.getByTestId('dash-sec-purpose-head')).toHaveAttribute('data-promote-head');
    expect(screen.getByTestId('dash-sec-purpose-head').textContent).toContain(C.title);
  });
  it('처음 3개만 펼치고 나머지는 "기타 규칙 n개"(펼치면 같은 모양, 번호 이어짐)', async () => {
    renderCard();
    openPurpose();
    await rulesReady();
    const list = screen.getByTestId('purpose-rules');
    const total = Number(list.getAttribute('data-count'));
    expect(total).toBeGreaterThan(OPEN_RULES);
    expect(within(list).getAllByTestId('purpose-rule')).toHaveLength(OPEN_RULES);
    const t = screen.getByTestId('purpose-others-toggle');
    expect(t.textContent).toBe(C.others(total - OPEN_RULES));
    expect(t).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(t);
    expect(t).toHaveAttribute('aria-expanded', 'true');
    const more = within(screen.getByTestId('purpose-others-list')).getAllByTestId('purpose-rule');
    expect(more).toHaveLength(total - OPEN_RULES);
    expect(more[0]!.textContent!.startsWith(String(OPEN_RULES + 1))).toBe(true);
  });
  it('항목: 번호·분류 배지·이름·쉬운 설명·내 조건에서는·근거 보기(새 탭) — P63-2d 일괄 승인으로 확인 전 배지 없음', async () => {
    renderCard();
    openPurpose();
    await rulesReady();
    const first = screen.getAllByTestId('purpose-rule')[0]!;
    expect(first.getAttribute('data-id')).toBe('reg_land_permit');
    expect(within(first).getByTestId('purpose-rule-category').textContent).toBe('규제');
    expect(first.textContent).toContain('토지거래허가구역');
    expect(within(first).getByTestId('purpose-rule-plain').textContent).toBe('이 구역에서 아파트를 사려면 먼저 구청의 허가를 받아야 해요.');
    expect(within(first).getByTestId('purpose-rule-mycase').textContent).toContain(C.myCaseLead);
    expect(within(first).queryByTestId('purpose-rule-unverified')).toBeNull();
    const a = within(first).getByTestId('purpose-rule-source');
    expect(a.textContent).toBe(C.openSource);
    expect(a).toHaveAttribute('target', '_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
    // DS12-C C0-2(D597) 토지거래허가 첫 근거 = 지정 공고(강남구 게시 1075072, 사이트 상세·MCP와 같은 링크)
    expect(new URL(a.getAttribute('href')!).hostname).toBe('www.gangnam.go.kr');
    // 옛 "알아 둘 규칙" 사실 줄(토지거래허가 문장)이 그 항목 안에
    expect(within(first).getByTestId('purpose-rule-fact').textContent).toContain('직접 살 집으로 산다면, 사기 전에 구청 허가를 받아야 해요');
    // 규제 화면 단추는 출처 링크와 이름이 다르다
    expect(within(first).getByTestId('proscons-open').textContent).toBe(C.openRegulation);
  });
  it('출처가 없는 규칙(가격·평형대)은 "근거 준비 중"', async () => {
    useAnalysisStore.setState({ purpose: 'first_home' });
    renderCard();
    openPurpose();
    await rulesReady();
    const price = screen.getAllByTestId('purpose-rule').find((e) => e.getAttribute('data-id') === 'price')!;
    expect(within(price).getByTestId('purpose-rule-nosource').textContent).toBe(C.noSource);
    expect(within(price).queryByTestId('purpose-rule-mycase')).toBeNull();
    expect(within(price).getByTestId('purpose-rule-category').textContent).toBe('조건');
  });
  it('요약 상자: 왼쪽 4px 막대(판정 색)·문장·확인 전 배지(빨강·가격 때문 → 1번)', async () => {
    useAnalysisStore.setState({ purpose: 'first_home' });
    renderCard();
    openPurpose();
    await rulesReady();
    const s = screen.getByTestId('purpose-summary');
    expect(s.getAttribute('data-template')).toBe('1');
    expect(s.textContent).toContain('가격 조건이 맞지 않아요.');
    expect(s.style.borderLeftWidth).toBe('4px');
    expect(s.style.borderLeftColor).not.toBe('');
    expect(within(s).getByTestId('purpose-summary-unverified').textContent).toBe('확인 전');
  });
  it('맨 아래 한 줄은 늘(목적·자료와 상관없이)', async () => {
    failing.set('/data/persona-rules.json', '404');
    renderCard();
    openPurpose();
    expect(screen.getByTestId('purpose-footer').textContent).toBe(C.footer);
  });
  it('"알아 둘 규칙" 섹션·묶음은 없다(좋은 점·아쉬운 점 펼쳐도)', async () => {
    renderCard();
    fireEvent.click(screen.getByTestId('dash-sec-proscons-head'));
    await screen.findByTestId('proscons-body');
    expect(screen.queryByTestId('proscons-rules-list')).toBeNull();
    expect(screen.getByTestId('dash-sec-proscons-summary').textContent).not.toContain(PROS_CONS_COPY.headParts.rules);
    expect(document.body.textContent).not.toContain('알아 둘 규칙');
  });
  it('글자 예산: 접힌 기본 상태 inspector-complex 200자 안', async () => {
    renderCard();
    await waitFor(() => expect(ruleIds()).toEqual([]));
    const m = measureTextBudget(document).find((x) => x.area === 'inspector-complex')!;
    expect(netChars(m)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['inspector-complex']!);
  });
});
