// @vitest-environment jsdom
/**
 * P56 D191 요약 2문장째: 틀 1(가격 빨강)·7(노랑)에만 "{목적 1순위 해당 규칙 이름}도 확인할 점이에요.", 1순위가 가격이면 그다음, 해당 규칙이 없으면 없음.
 * 금지어·숫자 없음. 은마를 예산 25억으로 놓으면 세 목적 요약 문장이 서로 다르다.
 */
import { describe, expect, it } from 'vitest';
import { secondRuleOf, summaryTemplateOf, purposeViewOf, areaRegsOf, type PurposeRuleItem } from '../src/domain/purposeView';
import { summarySecond, SUMMARY_TEMPLATE_TEXT } from '../src/lib/purposeViewCopy';
import { forbiddenInPurpose } from '../src/lib/wording';
import { numbersIn } from '../src/data/personaRules';
import type { FitItem, FitResult } from '../src/engine/fit';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { classifyAll } from '../src/engine/fit';
import { countDataOf, readData } from './helpers/p31Data';
import { prosConsOf } from '../src/domain/prosConsRules';
import { dongNoticesOf } from '../src/domain/dongNotices';
import { PREFERENCES } from '../src/config/preferences';
import type { PersonaRulesFile } from '../src/data/personaRules';
import type { GosiFile } from '../src/data/gosi';
import type { RegulationsFile } from '../src/data/regulations';

const fit = (status: FitResult['status'], items: FitItem[] = []): FitResult => ({ status, band: '30', items, priceBasis: 'maxPrice', priceLimitMan: null, perBand: [], loan: null, loanNote: null });
const priceFail: FitItem = { key: 'price', verdict: 'fail', severity: 'red', fact: 'x' };
const it_ = (id: string, name = id, category: PurposeRuleItem['category'] = '규제'): PurposeRuleItem => ({ id, name, category, glossaryId: null, line: null, note: null, myCase: null, variantApplied: false, verified: false, sources: [] });

describe('P56 요약 2문장째', () => {
  it('틀 1·7에만, 1순위가 가격이면 건너뜀, 해당 규칙 없으면 없음', () => {
    const items = [it_('price', '가격', '조건'), it_('loan_limit', '대출 한도 규칙', '대출')];
    expect(secondRuleOf(items)?.id).toBe('loan_limit');
    expect(summaryTemplateOf('first_home', fit('red', [priceFail]), items, 'live')).toMatchObject({ id: 1, second: summarySecond('대출 한도 규칙') });
    expect(summaryTemplateOf('first_home', fit('yellow'), items, 'live')).toMatchObject({ id: 7, second: '대출 한도 규칙도 확인할 점이에요.' });
    expect(summaryTemplateOf('first_home', fit('green'), items, 'live')!.second).toBeNull();
    expect(summaryTemplateOf('first_home', fit('blue'), items, 'live')!.second).toBeNull();
    expect(summaryTemplateOf('first_home', fit('gray'), items, 'live')!.second).toBeNull();
    expect(summaryTemplateOf('first_home', fit('yellow'), [it_('price', '가격', '조건')], 'live')!.second).toBeNull();
    expect(summaryTemplateOf('first_home', fit('yellow'), [], 'live')!.second).toBeNull();
  });
  it('문장: 금지어·숫자 없음', () => {
    for (const t of [...Object.values(SUMMARY_TEMPLATE_TEXT), summarySecond('토지거래허가구역'), summarySecond('집 수에 따른 취득세')]) {
      expect(forbiddenInPurpose(t)).toEqual([]);
      expect(numbersIn(t)).toEqual([]);
    }
  });
  it('은마 예산 25억: 세 목적 요약이 서로 다르다', () => {
    useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
    useAnalysisStore.setState((s) => ({ funding: { ...s.funding, totalAssetsMan: 250000 } }));
    const all = classifyAll(ensureProfile(), countDataOf(useAnalysisStore.getState())).value;
    const r = all.byId['kapt:A13583507']!;
    const texts = (['first_home', 'move_up', 'remote_investor'] as const).map((p) => {
      const s = purposeViewOf({
        purpose: p,
        result: r,
        prosCons: prosConsOf(r, { assetType: 'apartment' }),
        facts: { areaRegs: areaRegsOf(readData<RegulationsFile>('regulations.json')), redevelopment: null, dongNotices: dongNoticesOf(readData<GosiFile>('gangnam', 'gosi.json'), all.meta['kapt:A13583507']!.bjd) },
        file: readData<PersonaRulesFile>('persona-rules.json'),
        use: p === 'remote_investor' ? 'jeonse' : 'live',
        prefLabel: (id) => PREFERENCES.find((x) => x.id === id)?.label ?? id,
      }).summary!;
      return `${s.text} ${s.second ?? ''}`.trim();
    });
    expect(new Set(texts).size).toBe(3);
    if (process.env.P56_PRINT) console.log(`[P56 은마 25억] ${texts.join(' | ')}`);
  });
});
