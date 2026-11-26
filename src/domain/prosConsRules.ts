/**
 * P49 B-1 "내 조건으로 본 좋은 점·아쉬운 점" 규칙표(D136·D137). 순수 함수 — 앱 단지 카드와 MCP get_complex(facts_for_ai)가 같이 쓴다.
 *
 * 입력은 신호등 판정(engine/fit classifyAll)이 이미 낸 단지 결과 하나(조건별 줄 = FitWhy가 보이는 줄)와 사실 자료(평형 정보 매매 건수·출처 기준일).
 * **다시 판정하지 않는다**: 줄은 그 단지 FitWhy 줄의 결과(pass·fail·partial·unknown)와 숫자를 그대로 옮긴다(가격 숫자는 FitWhy 사실 문장에서 꺼냄).
 *
 *  - 좋은 점 = 사용자 조건에 맞는 줄, 아쉬운 점 = 안 맞거나 걸친 줄. 사용자가 고르지 않은 조건은 줄이 없다(판정 결과에 줄이 없으므로).
 *  - 판정 못한 조건 → undetermined(이름만). 추정 등급·예산 줄은 사용자 조건이 아니라 줄을 만들지 않는다(예산 없음은 noBudget 표시).
 *  - 규제는 '아쉬운 점'에 섞지 않고 "알아 둘 규칙"(D137) — 문구는 신호등 규제 줄과 같은 P30 regulationImpact 문장(regulations.yaml), 확인 전이면 badge.
 *  - 순서: '꼭' 선호 → 가격 → 평형대 → 나머지('있으면 좋음').
 *  - money: 가격 줄(내 돈·대출 추정이 들어감) — 복사 글·MCP에는 넣지 않는다(D139).
 */
import { bandLabel, type FitItem, type FitResult } from '../engine/fit';
import { man } from '../engine/trace';
import { PREFERENCES } from '../config/preferences';
import { LIVE_APARTMENT_TEXT } from '../lib/regulationImpact';
import { UNVERIFIED_BADGE } from '../lib/regulationText';
import { PROS_CONS_COPY as C } from '../lib/prosConsCopy';

export interface ProsConsLine {
  /** 판정 줄 키(price·band·pref.{id}·regulation) */
  key: string;
  text: string;
  /** 출처 이름(“출처:” 없이) */
  source: string;
  /** 기준일(YYYY-MM-DD 또는 YYYY-MM). 모르면 null */
  asOf: string | null;
  /** '꼭' 조건 */
  must?: true;
  /** 돈(내 돈·대출 추정)이 들어간 줄 — 복사 글·MCP에서 뺀다 */
  money?: true;
  /** 이 숫자를 만든 규칙(“확인 전” 배지) — FitWhy 줄의 ruleIds 그대로 */
  ruleKeys?: string[];
  /** 대출 추정 규칙(FitResult.loan.rules)을 쓴 줄 */
  loanRules?: true;
  /** 규제 확인 전 표시 */
  badge?: string;
  /** 근거 창·규제 화면 열기 */
  link?: { kind: 'regulation'; docId: string };
}

export interface ProsCons {
  good: ProsConsLine[];
  short: ProsConsLine[];
  rules: ProsConsLine[];
  /** 판정하지 않은(못한) 조건 이름 */
  undetermined: string[];
  /** 예산을 넣지 않아 가격 줄이 없음 */
  noBudget: boolean;
}

export type EduSourceKey = 'schools' | 'zones' | 'academies' | 'libraries';
export interface ProsConsFacts {
  assetType: 'apartment' | 'officetel';
  /** 추정 시세 기준월(estimates.json base_month) */
  estimateAsOf?: string | null;
  /** 고른 평형대(FitResult.band)의 최근 3년 매매 건수(complex-areas.json). 모르면 null */
  bandSales?: number | null;
  /** 실거래 기간 끝(complex-areas.json period.to) */
  tradeAsOf?: string | null;
  /** 교육 자료 출처(complex-education.json sources) */
  educationSources?: Partial<Record<EduSourceKey, { name: string; as_of: string | null }>> | null;
  /** 규제(토지거래허가) 문서·출처 */
  regulation?: { docId: string; asOf: string | null } | null;
}

const EDU_SOURCE: Record<string, EduSourceKey> = {
  elementary: 'zones',
  elementary_walk: 'schools',
  middle_walk: 'schools',
  academy: 'academies',
  library: 'libraries',
};

/** 만 원 표기(engine/trace man) 한 개 — "35억", "16억 1,200만", "9,800만" */
const MONEY = String.raw`−?[\d,]+(?:억(?: [\d,]+만)?|만|원)`;
const RANGE_RE = new RegExp(`(${MONEY})~(${MONEY})`);
const MONEY_RE = new RegExp(MONEY);

/** FitWhy 사실 문장에서 범위("X~Y")를 그대로 꺼낸다(같은 숫자 — 다시 계산하지 않음) */
export function rangeInFact(fact: string): string | null {
  const m = RANGE_RE.exec(fact);
  return m ? `${m[1]}~${m[2]}` : null;
}
/** FitWhy 사실 문장의 첫 금액 */
export function firstMoneyInFact(fact: string): string | null {
  return MONEY_RE.exec(fact)?.[0] ?? null;
}

const asOfInSource = (s: string | undefined): string | null => /기준일 ([\d-]+)/.exec(s ?? '')?.[1] ?? null;
const sourceName = (s: string | undefined): string =>
  (s ?? '')
    .replace(/^출처:\s*/, '')
    .replace(/\s*·\s*기준일 [\d-]+/, '')
    .trim();

function priceLine(r: FitResult, i: FitItem, f: ProsConsFacts): { line: ProsConsLine; to: 'good' | 'short' } | 'undetermined' {
  const range = rangeInFact(i.fact);
  const funds = r.priceBasis === 'fundsNeeded';
  const blueMode = r.loan !== undefined;
  const base = {
    key: 'price',
    source: f.assetType === 'officetel' ? C.officetelPriceSource : C.priceSource,
    asOf: f.estimateAsOf ?? null,
    money: true as const,
    ...(i.ruleIds?.length ? { ruleKeys: [...i.ruleIds] } : {}),
  };
  if (i.verdict === 'pass') {
    if (i.viaLoan && r.loan) return { to: 'good', line: { ...base, text: C.priceLoan(man(r.loan.cashMan), man(r.loan.loanMan)), loanRules: true } };
    const text = funds ? C.priceFunds(range ?? '') : blueMode ? C.priceCash(range ?? '') : C.priceLimit(range ?? '');
    return { to: 'good', line: { ...base, text } };
  }
  if (i.verdict === 'partial') {
    if (/보증금이 추정 시세 이상/.test(i.fact)) return { to: 'short', line: { ...base, text: i.fact } };
    if (blueMode && !r.loan) return { to: 'short', line: { ...base, text: C.priceNoLoan(range) } };
    return { to: 'short', line: { ...base, text: funds ? C.pricePartialFunds(range) : C.pricePartial(range), ...(blueMode ? { loanRules: true as const } : {}) } };
  }
  if (i.verdict === 'fail') {
    const low = firstMoneyInFact(i.fact);
    const text = funds ? C.priceFailFunds(low) : blueMode ? C.priceFailLoan(low) : C.priceFailLimit(low);
    return { to: 'short', line: { ...base, text, ...(blueMode && r.loan ? { loanRules: true as const } : {}) } };
  }
  return 'undetermined';
}

function bandLineOf(r: FitResult, i: FitItem, f: ProsConsFacts): { line: ProsConsLine; to: 'good' | 'short' } | 'undetermined' {
  const label = bandLabel(r.band ?? '');
  const off = f.assetType === 'officetel';
  const base = { key: 'band', source: off ? C.officetelTradeSource : C.tradeSource, asOf: f.tradeAsOf ?? null };
  if (i.verdict === 'pass') return { to: 'good', line: { ...base, text: off ? C.officetelBandPass(label) : C.bandPass(label, f.bandSales ?? null) } };
  if (i.verdict === 'fail') return { to: 'short', line: { ...base, text: off ? C.officetelBandFail(label) : C.bandFail(label) } };
  return 'undetermined';
}

/** 선호 줄 사실 문장 "이름(꼭): 본문"의 본문 */
const prefBody = (fact: string): string => {
  const k = fact.indexOf(': ');
  return k >= 0 ? fact.slice(k + 2) : fact;
};

function prefLine(i: FitItem, f: ProsConsFacts): { line: ProsConsLine; to: 'good' | 'short' } | 'undetermined' {
  if (i.verdict === 'unknown') return 'undetermined';
  const id = i.key.slice('pref.'.length);
  const label = PREFERENCES.find((p) => p.id === id)?.label ?? id;
  const body = prefBody(i.fact);
  const eduKey = EDU_SOURCE[id];
  const edu = eduKey ? (f.educationSources?.[eduKey] ?? null) : null;
  const line: ProsConsLine = {
    key: i.key,
    // P47 판정 항목(역·신축·대단지)은 본문이 조건 이름을 담고 있어 그대로, 교육 항목은 "이름: 본문"(FitWhy 교육 줄 문구 그대로)
    text: i.source ? body : `${label}: ${body}`,
    source: i.source ? sourceName(i.source) : (edu?.name ?? C.educationSource),
    asOf: i.source ? asOfInSource(i.source) : (edu?.as_of ?? null),
    ...(i.level === 'must' ? { must: true as const } : {}),
  };
  return { to: i.verdict === 'pass' ? 'good' : 'short', line };
}

function regulationLine(i: FitItem, f: ProsConsFacts): ProsConsLine | null {
  const m = /\((확인 전)\)$/.exec(i.fact);
  const badge = m ? UNVERIFIED_BADGE : null;
  const raw = m ? i.fact.slice(0, m.index) : i.fact;
  // 신호등 줄은 배지를 붙이며 끝 마침표를 뗐다(fit.ts) — regulationImpact 원래 문장으로 되돌린다
  const text = raw.endsWith('.') ? raw : `${raw}.`;
  const live = text === LIVE_APARTMENT_TEXT;
  // 활용 방식에 걸리는 사실만(막힘·확인 필요, 실거주 아파트의 허가). 대상이 아닌 경우(오피스텔 등)는 줄 없음
  if (i.verdict === 'pass' && !live) return null;
  return {
    key: 'regulation',
    text,
    source: C.regulationSource,
    asOf: f.regulation?.asOf ?? null,
    ...(badge ? { badge } : {}),
    ...(f.regulation?.docId ? { link: { kind: 'regulation' as const, docId: f.regulation.docId } } : {}),
  };
}

/** 줄 순서: '꼭' 선호 → 가격 → 평형대 → 나머지 */
const rank = (l: ProsConsLine): number => (l.must ? 0 : l.key === 'price' ? 1 : l.key === 'band' ? 2 : 3);
const sortLines = (ls: ProsConsLine[]): ProsConsLine[] => ls.map((l, n) => ({ l, n })).sort((a, b) => rank(a.l) - rank(b.l) || a.n - b.n).map((x) => x.l);

/** 단지 하나의 좋은 점·아쉬운 점·알아 둘 규칙. 판정 결과가 없으면 모두 빈 목록 */
export function prosConsOf(result: FitResult | null | undefined, facts: ProsConsFacts): ProsCons {
  const out: ProsCons = { good: [], short: [], rules: [], undetermined: [], noBudget: false };
  if (!result) return out;
  out.noBudget = result.items.some((i) => i.key === 'budget');
  for (const i of result.items) {
    if (i.key === 'grade' || i.key === 'budget') continue;
    if (i.key === 'regulation') {
      const l = regulationLine(i, facts);
      if (l) out.rules.push(l);
      continue;
    }
    if (i.key === 'price' && out.noBudget) continue;
    const r = i.key === 'price' ? priceLine(result, i, facts) : i.key === 'band' ? bandLineOf(result, i, facts) : prefLine(i, facts);
    if (r === 'undetermined') {
      const name =
        i.key === 'price'
          ? C.undeterminedPrice
          : i.key === 'band'
            ? C.undeterminedBand
            : (PREFERENCES.find((p) => p.id === i.key.slice('pref.'.length))?.label ?? i.key);
      if (!out.undetermined.includes(name)) out.undetermined.push(name);
      continue;
    }
    out[r.to].push(r.line);
  }
  out.good = sortLines(out.good);
  out.short = sortLines(out.short);
  return out;
}

/**
 * P53 4-3 규칙 ID 전부(좋은 점·아쉬운 점·알아 둘 규칙 줄 키 = ProsConsLine.key): 가격·평형대·판정 가능한 선호 조건(pref.{id})·규제.
 * data/rules/persona-rules.yaml(목적별 순서·설명, P54에서 채움)의 id와 1:1이어야 한다(npm run check:persona-rules).
 * 판정 준비 중인 선호(judgeable false)는 줄이 생기지 않아(판정하지 않은 조건 이름만) 넣지 않는다.
 */
export const PROS_CONS_RULE_IDS: readonly string[] = ['price', 'band', ...PREFERENCES.filter((p) => p.judgeable).map((p) => `pref.${p.id}`), 'regulation'];

/** 돈과 무관한 줄만(복사 글·MCP) */
export const moneyFree = (ls: readonly ProsConsLine[]): ProsConsLine[] => ls.filter((l) => !l.money);
