/**
 * P49 B-1 "내 조건으로 본 좋은 점·아쉬운 점" 규칙표(D136·D137): 모든 줄(조건 × 결과), 고르지 않은 조건은 줄 없음, 판정 못함 → undetermined,
 * '꼭' 표시·순서, 규제는 알아 둘 규칙(신호등 규제 줄 = P30 regulationImpact 문장 그대로), FitWhy 사실 문장과 같은 숫자(다시 계산하지 않음).
 * 실제 자료: 은마(시나리오 1 + 역 가까움 꼭)·역삼자이(시나리오 1)·시나리오 3 오피스텔 한 곳(P49_PRINT=1이면 전문 출력 — 보고서용).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { firstMoneyInFact, moneyFree, prosConsOf, rangeInFact, type ProsConsFacts } from '../src/domain/prosConsRules';
import { classifyAll, type FitItem, type FitResult } from '../src/engine/fit';
import { man } from '../src/engine/trace';
import { PROS_CONS_COPY as C } from '../src/lib/prosConsCopy';
import { LIVE_APARTMENT_TEXT, rentalBlockText } from '../src/lib/regulationImpact';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { countDataOf } from './helpers/p31Data';
import type { AnalysisSections } from '../src/store/analysis';

const F: ProsConsFacts = { assetType: 'apartment', estimateAsOf: '2026-10', bandSales: 12, tradeAsOf: '2026-11', regulation: { docId: 'D6', asOf: '2026-11-20' } };
const item = (key: FitItem['key'], verdict: FitItem['verdict'], fact: string, extra: Partial<FitItem> = {}): FitItem => ({ key, verdict, severity: 'none', fact, ...extra });
const res = (items: FitItem[], extra: Partial<FitResult> = {}): FitResult => ({ status: 'yellow', band: '30', items, priceBasis: 'maxPrice', priceLimitMan: 120000, perBand: [], ...extra });
const LOAN = { cashMan: 120000, loanMan: 40000, limitMan: 160000, method: 'ltv_only', rules: [{ rule_key: 'ltv.capital', version: 1, value: 0.4, verified: false }] } as unknown as NonNullable<FitResult['loan']>;

describe('P49 가격 줄', () => {
  it('초록(내 돈) → 좋은 점, 범위는 FitWhy 문장 그대로', () => {
    const r = res([item('price', 'pass', '추정 범위 9억 5,000만~10억 2,000만이 내 돈 12억 안에 있어요')], { loan: LOAN, status: 'green' });
    const pc = prosConsOf(r, F);
    expect(pc.good[0]!.text).toBe(C.priceCash('9억 5,000만~10억 2,000만'));
    expect(pc.good[0]!.money).toBe(true);
    expect(pc.good[0]!.asOf).toBe('2026-10');
  });
  it('파랑 → 좋은 점 "대출 추정을 더하면 값 안이에요(내 돈 ○ + 대출 추정 ○)", 대출 규칙 배지', () => {
    const r = res([item('price', 'pass', 'x', { viaLoan: true })], { loan: LOAN, status: 'blue' });
    const l = prosConsOf(r, F).good[0]!;
    expect(l.text).toBe(C.priceLoan(man(120000), man(40000)));
    expect(l.loanRules).toBe(true);
  });
  it('걸침 → 아쉬운 점, 안 맞음 → 아쉬운 점(대출을 더해도 / 가격 기준 / 필요한 내 돈)', () => {
    expect(prosConsOf(res([item('price', 'partial', '추정 범위 위쪽이 내 돈 + 대출 추정 = 16억보다 높아요(추정 범위 15억~17억)')], { loan: LOAN }), F).short[0]!.text).toBe(C.pricePartial('15억~17억'));
    expect(prosConsOf(res([item('price', 'fail', '추정 범위 아래쪽 20억도 내 돈 12억 + 대출 추정 4억 = 16억보다 높아요')], { loan: LOAN, status: 'red' }), F).short[0]!.text).toBe(C.priceFailLoan('20억'));
    expect(prosConsOf(res([item('price', 'fail', '추정 범위 아래쪽 20억도 내 가격 기준 16억보다 높아요')], { status: 'red' }), F).short[0]!.text).toBe(C.priceFailLimit('20억'));
    expect(
      prosConsOf(res([item('price', 'fail', '필요한 내 돈이 가장 적게 잡아도 3억 2,000만으로 보유 자산 2억보다 많아요')], { priceBasis: 'fundsNeeded', status: 'red' }), F).short[0]!.text,
    ).toBe(C.priceFailFunds('3억 2,000만'));
  });
  it('대출 규칙이 확인 전이라 못 더함 → 아쉬운 점(대출 계산 못 함)', () => {
    const r = res([item('price', 'partial', '추정 범위 13억~14억이 내 돈 12억보다 높아요. 대출 규칙이 확인 전이라 대출을 더한 계산을 못 했어요')], { loan: null });
    expect(prosConsOf(r, F).short[0]!.text).toBe(C.priceNoLoan('13억~14억'));
  });
  it('예산 없음 → 가격 줄 없음 + noBudget', () => {
    const pc = prosConsOf(res([item('price', 'unknown', '가격 기준이 아직 없어 추정 범위 1억~2억을 비교하지 않았어요'), item('budget', 'unknown', 'b')]), F);
    expect(pc.noBudget).toBe(true);
    expect([...pc.good, ...pc.short].some((l) => l.key === 'price')).toBe(false);
  });
  it('추정 없음 → 판정하지 않은 조건', () => {
    expect(prosConsOf(res([item('price', 'unknown', '추정 시세가 없어 가격을 비교하지 못했어요')]), F).undetermined).toEqual([C.undeterminedPrice]);
  });
  it('돈 표기 꺼내기: 범위·첫 금액', () => {
    expect(rangeInFact('추정 범위 16억 1,200만~18억이 …')).toBe('16억 1,200만~18억');
    expect(rangeInFact('필요한 내 돈 9,800만~1억 2,000만이 …')).toBe('9,800만~1억 2,000만');
    expect(firstMoneyInFact('아래쪽 35억도')).toBe('35억');
    expect(rangeInFact('범위 없음')).toBeNull();
  });
});

describe('P49 평형대·선호·규제 줄', () => {
  it('평형대 맞음(매매 n건) → 좋은 점, 거래 없음 → 아쉬운 점, 확인 못함 → 판정하지 않은 조건', () => {
    expect(prosConsOf(res([item('band', 'pass', '')]), F).good[0]!.text).toBe(C.bandPass('30평대', 12));
    expect(prosConsOf(res([item('band', 'pass', '')]), { ...F, bandSales: null }).good[0]!.text).toBe(C.bandPass('30평대', null));
    expect(prosConsOf(res([item('band', 'fail', '')]), F).short[0]!.text).toBe(C.bandFail('30평대'));
    expect(prosConsOf(res([item('band', 'unknown', '')]), F).undetermined).toEqual([C.undeterminedBand]);
  });
  const st = (v: FitItem['verdict'], level: 'must' | 'nice' = 'must') =>
    item('pref.station_near', v, `역 가까움(${level === 'must' ? '꼭' : '있으면 좋음'}): 역까지 직선 420m(선릉역) — 기준 500m ${v === 'pass' ? '안' : '밖'}(걸어서 재는 거리가 아니에요)`, {
      level,
      source: '출처: 지하철역 위치(OA-21232) · 기준일 2026-11-16 · 역 대표점 기준(출입구 아님)',
    });
  it('역 가까움: 맞음/안 맞음 → 좋은 점/아쉬운 점, 본문 = FitWhy 문장(같은 숫자), 출처·기준일, (꼭)', () => {
    const g = prosConsOf(res([st('pass')]), F).good[0]!;
    expect(g.text).toBe('역까지 직선 420m(선릉역) — 기준 500m 안(걸어서 재는 거리가 아니에요)');
    expect(g.must).toBe(true);
    expect(g.asOf).toBe('2026-11-16');
    expect(g.source).toContain('지하철역 위치');
    expect(prosConsOf(res([st('fail')]), F).short[0]!.key).toBe('pref.station_near');
  });
  it('신축·대단지도 같은 규칙(본문 그대로)', () => {
    const n = item('pref.new_5y', 'fail', '신축(5년 이내)(꼭): 사용승인 1979.08.27 — 5년 넘게 지났어요', { level: 'must', source: '출처: 건물 사용승인일 · 기준일 2026-11-09' });
    const l = item('pref.large_complex', 'pass', '대단지(1,000세대 이상)(있으면 좋음): 4,424세대 — 1,000세대 이상', { level: 'nice', source: '출처: 공동주택 단지 정보 · 기준일 2026-11-14' });
    const pc = prosConsOf(res([n, l]), F);
    expect(pc.short[0]!.text).toBe('사용승인 1979.08.27 — 5년 넘게 지났어요');
    expect(pc.good[0]!.text).toBe('4,424세대 — 1,000세대 이상');
    expect(pc.good[0]!.must).toBeUndefined();
  });
  it('교육: "이름: 본문"(FitWhy 교육 줄 문구 그대로), 출처 = 교육 자료', () => {
    const e = item('pref.elementary', 'pass', '초품아(꼭): 대곡초등학교까지 직선거리 250m', { level: 'must' });
    const pc = prosConsOf(res([e]), { ...F, educationSources: { zones: { name: '통학구역 자료', as_of: '2026-09-20' } } });
    expect(pc.good[0]!.text).toBe('초품아: 대곡초등학교까지 직선거리 250m');
    expect(pc.good[0]!.source).toBe('통학구역 자료');
    expect(pc.good[0]!.asOf).toBe('2026-09-20');
  });
  it('판정하지 않는 선호(GTX 등)는 줄 없이 이름만', () => {
    const pc = prosConsOf(res([item('pref.gtx', 'unknown', 'GTX 인접(꼭): 이 조건은 아직 판정하지 않아요', { level: 'must' })]), F);
    expect(pc.good.length + pc.short.length).toBe(0);
    expect(pc.undetermined).toEqual(['GTX 인접']);
  });
  it('고르지 않은 조건은 줄이 없다(판정 결과에 없는 줄은 만들지 않음) — 등급·예산 줄도 없음', () => {
    const pc = prosConsOf(res([item('grade', 'partial', '추정 C등급'), item('band', 'pass', '')]), F);
    expect([...pc.good, ...pc.short].map((l) => l.key)).toEqual(['band']);
    expect([...pc.good, ...pc.short].some((l) => /준공|사용승인/.test(l.text))).toBe(false);
  });
  it('순서: 꼭 → 가격 → 평형대 → 나머지', () => {
    const pc = prosConsOf(
      res(
        [
          item('price', 'pass', '추정 범위 1억~2억이 내 돈 3억 안에 있어요'),
          item('band', 'pass', ''),
          item('pref.large_complex', 'pass', '대단지(1,000세대 이상)(있으면 좋음): 1,200세대 — 1,000세대 이상', { level: 'nice', source: '출처: a · 기준일 2026-11-14' }),
          st('pass'),
        ],
        { loan: LOAN },
      ),
      F,
    );
    expect(pc.good.map((l) => l.key)).toEqual(['pref.station_near', 'price', 'band', 'pref.large_complex']);
  });
  it('규제: 아쉬운 점에 섞지 않고 알아 둘 규칙 — 문장은 P30 regulationImpact 그대로, 확인 전 배지, 규제 화면 링크', () => {
    const block = rentalBlockText({ obligations: ['허가받아 사면 2년 동안 직접 살아야 함'] });
    const r = res([item('regulation', 'fail', `${block.replace(/\.$/, '')}(확인 전)`, { ruleIds: ['regulation:land-permit-seoul-apt'] })]);
    const pc = prosConsOf(r, F);
    expect(pc.short).toEqual([]);
    expect(pc.rules[0]!.text).toBe(block);
    expect(pc.rules[0]!.badge).toBe('확인 전');
    expect(pc.rules[0]!.link).toEqual({ kind: 'regulation', docId: 'D6' });
    const live = prosConsOf(res([item('regulation', 'pass', `${LIVE_APARTMENT_TEXT.replace(/\.$/, '')}(확인 전)`)]), F);
    expect(live.rules[0]!.text).toBe(LIVE_APARTMENT_TEXT);
    // 대상이 아님(오피스텔)은 줄 없음
    expect(prosConsOf(res([item('regulation', 'pass', '오피스텔은 토지거래허가구역 대상이 아니에요.')]), F).rules).toEqual([]);
  });
  it('돈과 무관한 줄만(moneyFree) — 가격 줄은 빠진다', () => {
    const pc = prosConsOf(res([item('price', 'pass', '추정 범위 1억~2억이 내 돈 3억 안에 있어요'), item('band', 'pass', '')], { loan: LOAN }), F);
    expect(moneyFree(pc.good).map((l) => l.key)).toEqual(['band']);
  });
  it('판정 결과가 없으면 빈 목록', () => {
    expect(prosConsOf(null, F)).toEqual({ good: [], short: [], rules: [], undetermined: [], noBudget: false });
  });
});

// ── 실제 자료: FitWhy와 같은 숫자 ──
const NOW = '2026-11-25T00:00:00.000Z';
const base = PRESETS.find((p) => p.id === 'baseline')!.build().sections;
const withMust = (s: AnalysisSections, ids: string[]): AnalysisSections => ({ ...s, conditions: { ...s.conditions, preferences: [...new Set([...(s.conditions.preferences ?? []), ...ids])] } });
const fitOf = (s: AnalysisSections) => classifyAll(applyDerive(profileFromSections(s, { now: NOW, batchId: 'p49' }), { now: NOW }).profile, countDataOf(s)).value;
const edu = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/gangnam/complex-education.json'), 'utf8')) as { sources: ProsConsFacts['educationSources'] };
const nums = (s: string) => (s.match(/[\d][\d,.]*/g) ?? []).map((x) => x.replace(/[.,]$/, ''));

describe('P49 실제 자료', () => {
  const s1 = withMust(base, ['station_near']);
  const s3 = PRESETS.find((p) => p.id === 'officetel_wolse')!.build().sections;
  const all1 = fitOf(s1);
  const all0 = fitOf(base);
  const all3 = fitOf(s3);
  const off = Object.keys(all3.byId).find((k) => k.startsWith('OF-') && all3.byId[k]!.status === 'green') ?? Object.keys(all3.byId).find((k) => k.startsWith('OF-'))!;
  const cases: [string, FitResult, ProsConsFacts][] = [
    ['은마(시나리오 1 + 역 가까움 꼭)', all1.byId['kapt:A13583507']!, { assetType: 'apartment', estimateAsOf: '2026-10', educationSources: edu.sources, regulation: { docId: 'D6', asOf: null } }],
    ['역삼자이(시나리오 1)', all0.byId['kapt:A10027474']!, { assetType: 'apartment', estimateAsOf: '2026-10', educationSources: edu.sources, regulation: { docId: 'D6', asOf: null } }],
    [`시나리오 3 오피스텔(${all3.meta[off]!.name})`, all3.byId[off]!, { assetType: 'officetel', estimateAsOf: '2026-10', educationSources: edu.sources, regulation: { docId: 'D6', asOf: null } }],
  ];
  // 단지 5곳(B-1 "FitWhy와 같은 숫자"): 위 셋 + 시나리오 1의 첫 파랑(대출 추정) + 시나리오 1(+역 꼭)의 첫 노랑(걸침)
  for (const [st, all, label] of [['blue', all0, '시나리오 1'], ['yellow', all1, '시나리오 1 + 역 꼭']] as const) {
    const id = Object.keys(all.byId).find((k) => all.byId[k]!.status === st && all.byId[k]!.items.some((i) => i.key === 'price' && i.verdict !== 'unknown'));
    if (id) cases.push([`${label} 첫 ${st}(${all.meta[id]!.name})`, all.byId[id]!, { assetType: 'apartment', estimateAsOf: '2026-10', educationSources: edu.sources }]);
  }
  it('표본 5곳', () => expect(cases.length).toBe(5));
  for (const [name, r, f] of cases)
    it(`${name}: 줄 숫자 = FitWhy 줄 숫자, 모든 줄에 출처`, () => {
      expect(r).toBeDefined();
      const pc = prosConsOf(r, f);
      for (const l of [...pc.good, ...pc.short, ...pc.rules]) {
        expect(l.source.length).toBeGreaterThan(0);
        const fact = r.items.find((i) => i.key === l.key)!;
        expect(fact).toBeDefined();
        if (l.key === 'band') continue; // 평형대 줄 숫자는 평형대 이름(30평대)·매매 건수(평형 정보)
        if (l.loanRules && r.loan) continue; // 파랑: 대출 추정 숫자(FitWhy 계산 줄과 같은 man())
        for (const n of nums(l.text)) expect(nums(fact.fact)).toContain(n);
      }
      if (process.env.P49_PRINT) {
        const show = (ls: typeof pc.good) => ls.map((l) => `  - ${l.text}${l.must ? ' (꼭)' : ''}${l.badge ? ` [${l.badge}]` : ''} ← 출처: ${l.source}${l.asOf ? ` · 기준일 ${l.asOf}` : ''}`).join('\n');
        console.log(`\n## ${name} (${r.status})\n좋은 점:\n${show(pc.good)}\n아쉬운 점:\n${show(pc.short)}\n알아 둘 규칙:\n${show(pc.rules)}\n판정하지 않은 조건: ${pc.undetermined.join(', ') || '없음'} · 예산 없음 ${pc.noBudget}`);
      }
    });
  it('규칙표는 판정을 바꾸지 않는다(같은 결과 객체를 읽기만)', () => {
    const r = all1.byId['kapt:A13583507']!;
    const before = JSON.stringify(r);
    prosConsOf(r, { assetType: 'apartment' });
    expect(JSON.stringify(r)).toBe(before);
  });
});
