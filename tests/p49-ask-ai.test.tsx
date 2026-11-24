/**
 * P49 D-1 [내 AI에게 물어보기] 복사 글(D139): 단지 id·이름·동 · 내 조건 요약(돈 없음) · get_complex 요청 문장 · 돈과 무관한 사실 줄 3~5개 · 조건 링크(돈 칸 없음),
 * 600자 이내, **돈 값 없음**(예산·소득·대출 숫자 패턴), 복사 알림. 사이트는 판단하지 않는다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashAppCard } from '../src/pages/analyze/S13MapPage';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { setCondition } from '../src/lib/conditionProfileStore';
import { ASK_AI_COPY } from '../src/lib/prosConsCopy';
import { ASK_AI_MAX, askAiText } from '../src/domain/askAi';
import { installFetch } from './helpers/smokeHarness';
import type { FitItem, FitResult } from '../src/engine/fit';
import type { AppPoint } from '../src/features/map/state/appLayer';

const point: AppPoint = { complexId: 'kapt:A13583507', assetType: 'apartment', name: '은마', bjd: '1168010600', lon: 127.0635, lat: 37.4995, coord: 'origin', originId: null, status: 'red', pnu: null };
const it_ = (key: FitItem['key'], verdict: FitItem['verdict'], fact: string, extra: Partial<FitItem> = {}): FitItem => ({ key, verdict, severity: 'none', fact, ...extra });
const LOAN = { cashMan: 120000, loanMan: 40000, limitMan: 160000, method: 'ltv_only', rules: [] } as unknown as NonNullable<FitResult['loan']>;
const fit: FitResult = {
  status: 'blue',
  band: '30',
  items: [
    it_('price', 'pass', 'x', { viaLoan: true }),
    it_('band', 'pass', ''),
    it_('pref.station_near', 'pass', '역 가까움(꼭): 역까지 직선 362m(대치역) — 기준 500m 안(걸어서 재는 거리가 아니에요)', { level: 'must', source: '출처: 역 자료 · 기준일 2026-11-11' }),
  ],
  priceBasis: 'maxPrice',
  priceLimitMan: 120000,
  perBand: [],
  loan: LOAN,
};
/** 돈 값 패턴: 억·만 원 금액, 내 돈·대출 추정·보유 자산·소득 숫자 */
const MONEY_RE = /\d[\d,]*\s*억|\d[\d,]*\s*만(?!\s*m)|내 돈|대출 추정|보유 자산|연소득|소득 \d/;

let copied = '';
beforeEach(() => {
  localStorage.clear();
  installFetch();
  copied = '';
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: (t: string) => ((copied = t), Promise.resolve()) } });
  useMapStore.setState({ selected: null, future: { status: 'none', file: null } });
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  setCondition('funding.totalAssetsMan', 120000, 'user');
  setCondition('pref.station_near', { selected: true, level: 'must' }, 'user');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P49 내 AI에게 물어보기', () => {
  it('누르면 클립보드에 복사 + 알림 "복사했어요. AI 대화창에 붙여 넣으세요."', async () => {
    render(
      <MemoryRouter>
        <DashAppCard p={point} row={undefined} gosi={null} mode="live" band="30" edu={undefined} eduFile={null} fit={fit} fitTrace={null} households={4424} dongName="대치동" />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId('dash-sec-proscons-head'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('ask-ai'));
    });
    expect(screen.getByTestId('ask-ai-status').textContent).toBe(ASK_AI_COPY.copied);
    expect(copied.length).toBeGreaterThan(0);
    expect(copied.length).toBeLessThanOrEqual(ASK_AI_MAX);
    expect(copied.split('\n')[0]).toBe(ASK_AI_COPY.head('은마', '대치동', 'kapt:A13583507'));
    expect(copied).toContain(ASK_AI_COPY.ask);
    expect(copied).toContain('매수 후 실거주');
    expect(copied).toContain('꼭: 역 가까움');
    expect(copied).toContain('역까지 직선 362m(대치역)');
    // 돈 값 없음: 보유 자산 12억·대출 추정 4억이 있는 단지(파랑)인데도 들어가지 않는다
    expect(copied).not.toMatch(MONEY_RE);
    expect(copied).not.toContain('120000');
    if (process.env.P49_PRINT) console.log(`\n## 복사 글 예시(${copied.length}자)\n${copied}`);
  });
  it('askAiText: 600자 넘으면 사실 줄·링크를 줄여 600자 안, 돈 줄은 넣지 않음', () => {
    const facts = Array.from({ length: 5 }, (_, i) => ({ text: `사실 줄 ${i} ${'가'.repeat(80)}` }));
    const t = askAiText({ name: '은마', dong: '대치동', id: 'kapt:A13583507', conditions: '매수 후 실거주', facts: [...facts, { text: '내 돈 12억', money: true }], link: `https://x/#c=2.${'a'.repeat(200)}` });
    expect(t.length).toBeLessThanOrEqual(ASK_AI_MAX);
    expect(t).not.toContain('내 돈');
    expect(t).toContain(ASK_AI_COPY.ask);
  });
  it('조건 링크를 덧붙이면 돈 칸이 없다(링크 만들기 함수가 이미 뺌)', () => {
    const t = askAiText({ name: '은마', dong: '대치동', id: 'kapt:A13583507', conditions: 'c', facts: [], link: 'https://propedia-prototype-mcp.vercel.app/#c=2.eyJ1In0' });
    expect(t).toContain(ASK_AI_COPY.linkLead);
  });
});
