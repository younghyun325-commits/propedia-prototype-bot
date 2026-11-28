// @vitest-environment jsdom
/**
 * P56 D190 카드 맨 위 요약을 더해도 단지 카드 글자 예산(inspector-complex 200자) 그대로.
 * 전체 단지 × 목적 3 × 활용 방식 3: 요약 문장(틀·2문장째)은 순수 함수로 전부 계산하고, 화면은 표본 단지(은마·글이 긴 카드 포함)를 실제로 그려 잰다.
 * 넘으면 2문장째를 빼는 규칙(D190 ②)이 화면에서 동작하는지 보고, 줄인 방법별 단지 수를 기록한다(P56_PRINT=1).
 * D190 ①("좋은 점·아쉬운 점" 미리보기 줄 줄이기)은 접힌 카드에 미리보기 줄이 없어(머리 요약 한 줄뿐) 쓸 수 없다 — ②만 쓴다.
 */
import { createElement } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashAppCard } from '../src/pages/analyze/S13MapPage';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { classifyAll, type FitAll } from '../src/engine/fit';
import { countDataOf } from './helpers/p31Data';
import { installFetch } from './helpers/smokeHarness';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import { prosConsOf } from '../src/domain/prosConsRules';
import { areaRegsOf, purposeViewOf } from '../src/domain/purposeView';
import { dongNoticesOf } from '../src/domain/dongNotices';
import { PREFERENCES } from '../src/config/preferences';
import { SET_PURPOSES } from '../src/domain/purpose';
import { readData } from './helpers/p31Data';
import type { PersonaRulesFile } from '../src/data/personaRules';
import type { GosiFile } from '../src/data/gosi';
import type { RegulationsFile } from '../src/data/regulations';
import { complexCounts } from './helpers/dataCounts';

const USES = ['live', 'jeonse', 'wolse'] as const;
const MAX = TEXT_BUDGET_AREA_MAX['inspector-complex']!;
const persona = readData<PersonaRulesFile>('persona-rules.json');
const gosi = readData<GosiFile>('gangnam', 'gosi.json');
const regs = readData<RegulationsFile>('regulations.json');
const prefLabel = (id: string) => PREFERENCES.find((p) => p.id === id)?.label ?? id;

/** 예산 25억(D191 은마 예시와 같은 값)·두 집 종류로 판정 */
const fitsFor = (use: (typeof USES)[number]): FitAll => {
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  useAnalysisStore.setState((s) => ({ listing: { ...s.listing, assetTypes: ['apartment', 'officetel'], use }, funding: { ...s.funding, totalAssetsMan: 250000 } }));
  return classifyAll(ensureProfile(), countDataOf(useAnalysisStore.getState())).value;
};
const fits: Partial<Record<(typeof USES)[number], FitAll>> = {};

beforeAll(() => {
  for (const u of USES) fits[u] = fitsFor(u);
}, 120_000);
afterAll(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P56 카드 맨 위 요약과 글자 예산', () => {
  it('전체 단지 × 목적 3 × 활용 방식 3: 요약 문장 길이(공백 제외) 기록', () => {
    let n = 0;
    let longest = { chars: 0, id: '', p: '', u: '' };
    for (const u of USES)
      for (const [id, r] of Object.entries(fits[u]!.byId)) {
        const meta = fits[u]!.meta[id]!;
        for (const p of SET_PURPOSES) {
          const v = purposeViewOf({
            purpose: p,
            result: r,
            prosCons: prosConsOf(r, { assetType: meta.assetType }),
            facts: { areaRegs: areaRegsOf(regs), redevelopment: null, dongNotices: dongNoticesOf(gosi, meta.bjd) },
            file: persona,
            use: u,
            prefLabel,
          });
          const s = v.summary;
          if (!s) continue;
          n++;
          const chars = `${s.text}${s.second ?? ''}`.replace(/\s+/g, '').length;
          if (chars > longest.chars) longest = { chars, id, p, u };
        }
      }
    // 931곳 × 9조합 중 요약이 있는 조합(틀 9 = 빨강이지만 가격 때문이 아닌 단지는 상자 없음)
    const total = complexCounts().total; // P63-1 §8-6 자료에서
    expect(Object.keys(fits.live!.byId)).toHaveLength(total);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(total * 9);
    expect(longest.chars).toBeLessThan(80);
    if (process.env.P56_PRINT) console.log(`[P56 budget] 조합 ${931 * 9}개 중 요약 ${n}개, 가장 긴 요약 ${longest.chars}자(${longest.id} · ${longest.p} · ${longest.u})`);
  });

  it('계획 사업 자료가 있는 은마(실제 화면과 같은 섹션) 세 목적 × 활용 방식: 200자 안', async () => {
    installFetch();
    const future = readData<never>('gangnam', 'future-projects.json');
    useMapStore.setState({ selected: null, future: { status: 'ready', file: future } });
    const id = 'kapt:A13583507';
    const out: string[] = [];
    for (const u of USES) {
      const r = fits[u]!.byId[id]!;
      const meta = fits[u]!.meta[id]!;
      for (const p of SET_PURPOSES) {
        act(() => useAnalysisStore.setState({ purpose: p }));
        const pt = { complexId: id, assetType: meta.assetType, name: meta.name, bjd: meta.bjd, lon: 127.0635, lat: 37.4995, coord: 'origin' as const, originId: null, status: r.status, pnu: null };
        render(
          createElement(
            MemoryRouter,
            null,
            createElement(
              'div',
              { 'data-text-budget': 'inspector-complex' },
              createElement(DashAppCard, { p: pt, row: undefined, gosi: null, mode: u, band: '30', edu: undefined, eduFile: null, fit: r, fitTrace: null, households: 4424, dongName: '대치동', estimateAsOf: '2026-10', areaHead: { bands: ['30'], kapt: true } } as never),
            ),
          ),
        );
        // 요약이 없는 조합(틀 9 — 빨강이지만 가격 때문이 아님)도 있다
        await new Promise((res) => setTimeout(res, 300));
        const top = screen.queryByTestId('card-top-summary');
        const c = netChars(measureTextBudget(document).find((x) => x.area === 'inspector-complex')!);
        out.push(`${p}·${u} ${c}자 ${top ? `squeeze=${top.getAttribute('data-squeeze')} second=${top.getAttribute('data-second')}` : '요약 없음'}`);
        if (process.env.P56_PRINT && p === 'first_home' && u === 'live') {
          const area = document.querySelector('[data-text-budget="inspector-complex"]')!;
          console.log(`[P56 은마 글] ${(area.textContent ?? '').replace(/\s+/g, ' ').slice(0, 600)}`);
        }
        expect(c, `${p} ${u}`).toBeLessThanOrEqual(MAX);
        cleanup();
      }
    }
    if (process.env.P56_PRINT) console.log(`[P56 은마 계획 있음] ${out.join(' · ')}`);
  }, 120_000);

  it('표본 단지를 그려 잼: 200자 안, 넘으면 2문장째를 뺌(그 수를 기록)', async () => {
    installFetch();
    useMapStore.setState({ selected: null, future: { status: 'none', file: null } });
    const ids = ['kapt:A13583507', 'aptseq:11680-384', 'kapt:A13527203', 'kapt:A10019854', 'kapt:A10027985', 'OF-1168010100-9cd4006a'];
    let max = 0;
    let dropped = 0;
    let rendered = 0;
    for (const u of USES)
      for (const id of ids) {
        const r = fits[u]!.byId[id];
        const meta = fits[u]!.meta[id];
        if (!r || !meta) continue;
        for (const p of SET_PURPOSES) {
          act(() => useAnalysisStore.setState({ purpose: p }));
          const pt = { complexId: id, assetType: meta.assetType, name: meta.name, bjd: meta.bjd, lon: 127.06, lat: 37.5, coord: 'origin' as const, originId: null, status: r.status, pnu: null };
          render(
            createElement(
              MemoryRouter,
              null,
              createElement(
                'div',
                { 'data-text-budget': 'inspector-complex' },
                createElement(DashAppCard, { p: pt, row: undefined, gosi: null, mode: u, band: '30', edu: undefined, eduFile: null, fit: r, fitTrace: null, households: 1000, dongName: '대치동', estimateAsOf: '2026-10' } as never),
              ),
            ),
          );
          const want = purposeViewOf({
            purpose: p,
            result: r,
            prosCons: prosConsOf(r, { assetType: meta.assetType }),
            facts: { areaRegs: areaRegsOf(regs), redevelopment: null, dongNotices: dongNoticesOf(gosi, meta.bjd) },
            file: persona,
            use: u,
            prefLabel,
          }).summary;
          if (want) await waitFor(() => expect(screen.getByTestId('card-top-summary')).toBeInTheDocument(), { timeout: 10_000 });
          else expect(screen.queryByTestId('card-top-summary')).toBeNull();
          // 목적 자료가 오면 2문장째가 붙거나(넘으면) 빠진다
          await new Promise((res) => setTimeout(res, 30));
          const m = measureTextBudget(document).find((x) => x.area === 'inspector-complex')!;
          const c = netChars(m);
          max = Math.max(max, c);
          expect(c, `${id} ${p} ${u}`).toBeLessThanOrEqual(MAX);
          if (want?.second && screen.getByTestId('card-top-summary').getAttribute('data-second') === '0') dropped++;
          rendered++;
          cleanup();
        }
      }
    expect(rendered).toBeGreaterThan(40);
    if (process.env.P56_PRINT) console.log(`[P56 budget] 그린 카드 ${rendered}장, 최대 ${max}자/${MAX}, 2문장째를 뺀 카드 ${dropped}장`);
  }, 120_000);
});
