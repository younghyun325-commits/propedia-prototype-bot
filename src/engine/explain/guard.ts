/**
 * A06-1 C 설명 문장 **숫자 가드**(순수 — 파일·fetch·Date 없음, 브라우저·Node 공용 — 나중에 api/explain.ts도 같은 함수).
 * 문장 속 모든 숫자(engine/shared/krw parseQuantity)를 꺼내 그 문장의 근거 사실·계산 값·기준값·문장 틀 고정 숫자와 대조한다.
 * 결과만 돌려준다(대체 문장은 부르는 쪽 몫). 검사 순서·허용 오차는 docs/pivot/EXPLAIN.md.
 *
 * 허용 오차(표시 규칙과 맞춤 — 지시 표의 "±5천만 원"은 억 소수 1자리 표시(0.1억 = 1천만 원)의 절반인 ±5백만 원으로 정함, D307):
 *  - 원: 1억 이상 ±500만 원(억 소수 1자리 반올림) · 1억 미만 ±5천 원(만 원 단위)
 *  - m: 10의 배수로 쓴 값이면 ±5m(10m 단위 표시), 아니면 정수 같음 · %: ±0.05 · ㎡: ±0.05
 *  - 세대·개수·층·연도·년 수·분·평: 같음 · 날짜: 연·월(·일을 썼으면 일)까지 같음
 * '약'이 붙어도 오차는 같다.
 */
import { forbiddenIn } from '../../lib/wording';
import { parseQuantity, type Quantity, type QuantityUnit } from '../shared/krw';
import { bandName } from '../shared/bandNames';
import { TRANSIT_MAX_M } from '../../config/station';
import { COMPUTE_FNS, type ComputeRef, type ExplainSpec, type TemplateDef } from './spec';
import type { FactStatus } from '../facts/types';
import type { ListupItem } from '../listup/types';
import specJson from '../../data/explain/explainSpec.json';
import conditionsJson from '../../data/listup/listupConditions.json';

export type ExplainSentence = { text: string; fact_ids: string[]; template_id?: string; computed?: Record<string, number> };
export interface GuardFact {
  value: unknown;
  unit: string;
  status: FactStatus;
}
/** 사실 id → 사실(Map이면 됨). 엔진 결과(listup.*)는 listupItem에서 만든다 */
export interface FactLookup {
  get(id: string): GuardFact | undefined;
}
export type GuardInput = {
  sentences: ExplainSentence[];
  facts: FactLookup;
  listupItem?: ListupItem;
  /** 최대 매입가 구간(만 원) — 계산 자리 budget.low·budget.high */
  budgetBand?: { low: number; high: number };
  /** 오늘(YYYY-MM 또는 YYYY-MM-DD) — 계산 자리 today(엔진은 시계를 읽지 않는다) */
  today?: string;
  /** 문장 틀 정의(없으면 explainSpec.json templates) */
  templates?: Readonly<Record<string, Pick<TemplateDef, 'text' | 'compute'>>>;
  /** 문장 틀 변수 값(계산 인자 {area} 등을 채울 때) */
  vars?: Readonly<Record<string, string>>;
};
export type GuardCode =
  | 'NUMBER_NOT_IN_FACTS'
  | 'NUMBER_MISMATCH'
  | 'UNIT_MISMATCH'
  | 'FORBIDDEN_WORD'
  | 'RANK_WORD'
  | 'WALK_WORD'
  | 'MISSING_FACT_ID'
  | 'UNKNOWN_FACT_ID'
  | 'FACT_NOT_OK'
  | 'UNVERIFIED_RULE_NUMBER'
  | 'SENTENCE_COUNT'
  | 'TOO_LONG';
export type GuardResult = { ok: boolean; failures: { index: number; code: GuardCode; detail: string }[] };

export const SENTENCE_MIN = 2;
export const SENTENCE_MAX = 3;
/** 문장 하나 최대 글자 수(공백 포함, 카드 한 줄 반 — D306) */
export const SENTENCE_MAX_CHARS = 60;
/** 숫자에 쓸 수 있는 사실 상태 */
export const USABLE_STATUS: readonly FactStatus[] = ['ok', 'partial', 'stale'];

const SPEC = specJson as ExplainSpec;
const FACT_ID_RES = SPEC.factIds.map((f) => new RegExp(f.re));
const DEFAULT_TEMPLATES: Record<string, Pick<TemplateDef, 'text' | 'compute'>> = Object.fromEntries(SPEC.templates.map((t) => [t.id, t]));
const WALK_RES = SPEC.banned.walkPatterns.map((p) => new RegExp(p, 'u'));

export const knownFactId = (id: string): boolean => FACT_ID_RES.some((re) => re.test(id));

interface Cand {
  value: number;
  unit: QuantityUnit;
}

/** 리스트업 조건 기준값(문장에 "기준 500m"처럼 써도 됨) */
const THRESHOLDS: Cand[] = (conditionsJson as { conditions: { threshold: number | null; unit: string }[] }).conditions.flatMap((c) => {
  if (c.threshold === null) return [];
  const u = c.unit.startsWith('m') ? 'm' : c.unit.startsWith('세대') ? 'households' : c.unit.startsWith('년') ? 'years' : c.unit.startsWith('곳') ? 'count' : c.unit.startsWith('분') ? 'min' : null;
  return u ? [{ value: c.threshold, unit: u as QuantityUnit }] : [];
});

/** 단위 틀림(UNIT_MISMATCH)으로 보는 단위 짝 — 그 밖의 다른 단위는 '사실에 없는 숫자' */
const CONFUSABLE: readonly [QuantityUnit, QuantityUnit][] = [
  ['m', 'min'],
  ['m2', 'pyeong'],
  ['households', 'count'],
  ['years', 'year'],
];

/** 사실 값 → 대조 후보(사실 단위 글로 종류를 정함) */
function candidatesOf(f: GuardFact): Cand[] {
  const out: Cand[] = [];
  const u = f.unit;
  const pushDate = (s: string) => {
    const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(s);
    if (!m) return false;
    const y = Number(m[1]);
    out.push({ value: y, unit: 'year' }, { value: y * 10000 + (m[2] ? Number(m[2]) : 0) * 100 + (m[3] ? Number(m[3]) : 0), unit: 'date' });
    return true;
  };
  const numUnit = (n: number, unit: string, key = ''): Cand | null => {
    if (key === 'count' || /_count$/.test(key)) return { value: n, unit: 'count' };
    if (/_man$/.test(key) || unit === '만원') return { value: n * 1e4, unit: 'won' };
    if (/_m2$/.test(key) || unit === '㎡') return { value: n, unit: 'm2' };
    if (key === 'floor' || unit === '층') return { value: n, unit: 'floor' };
    if (/dist_m$/.test(key) || unit === 'm' || unit.startsWith('m(')) return { value: n, unit: 'm' };
    if (key === 'minutes' || unit === '분') return { value: n, unit: 'min' };
    if (unit === '원' || unit.startsWith('원/')) return { value: n, unit: 'won' };
    if (unit === '세대') return { value: n, unit: 'households' };
    if (['동', '건', '곳', '개', '대'].includes(unit) || unit.startsWith('곳')) return { value: n, unit: 'count' };
    if (unit === '%') return { value: n, unit: 'percent' };
    if (unit === '년') return { value: n, unit: n >= 1900 && n <= 2200 ? 'year' : 'years' };
    return { value: n, unit: 'bare' };
  };
  const walk = (v: unknown, key: string) => {
    if (typeof v === 'number') {
      const c = numUnit(v, u, key);
      if (c) out.push(c);
    } else if (typeof v === 'string') {
      if (/date|_ym|^ym$/.test(key) || /^YYYY/.test(u)) {
        if (pushDate(v)) return;
      }
      // 글 값(단계 이름 '3/9단계 …' 등) 속 숫자
      out.push(...parseQuantity(v).map((q) => ({ value: q.value, unit: q.unit })));
    } else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(f.value, '');
  return out;
}

const tolOk = (q: Quantity, c: Cand): boolean => {
  if (q.unit === 'date') {
    if (c.unit !== 'date') return false;
    const [qy, qm, qd] = [Math.floor(q.value / 10000), Math.floor(q.value / 100) % 100, q.value % 100];
    const [cy, cm, cd] = [Math.floor(c.value / 10000), Math.floor(c.value / 100) % 100, c.value % 100];
    return (qy === 0 || qy === cy) && qm === cm && (qd === 0 || qd === cd);
  }
  if (q.unit === 'bare') return Math.abs(q.value - c.value) < 1e-9;
  if (q.unit !== c.unit) return false;
  const d = Math.abs(q.value - c.value);
  switch (q.unit) {
    case 'won':
      return d <= (q.value >= 1e8 ? 5_000_000 : 5_000);
    case 'm':
      return q.value % 10 === 0 ? d <= 5 : d < 0.5;
    case 'percent':
    case 'm2':
      return d <= 0.05 + 1e-9;
    default:
      return d < 1e-9;
  }
};

/** 같은 종류로 견줄 수 있는지(맞는지와 상관없이) */
const sameKind = (q: Quantity, c: Cand) => q.unit === 'bare' || q.unit === c.unit || (q.unit === 'year' && c.unit === 'date');

/** 사실 id 속 평형대 코드 → 평형대 이름의 숫자(문장에 "30평대"로 써도 됨) */
function bandCands(ids: readonly string[]): Cand[] {
  const out: Cand[] = [];
  for (const id of ids) {
    const m = /\.(10|20|30|40p|O[1-4])(?:\.|$)/.exec(id);
    if (m) out.push(...parseQuantity(bandName(m[1]!)).map((q) => ({ value: q.value, unit: q.unit })));
  }
  return out;
}

/** 사실 id에 정해진 숫자(사실 뜻 자체에 든 숫자 — fact-ids.yaml meaning) */
const FACT_ID_NUMBERS: Readonly<Record<string, Cand[]>> = {
  // 가까운 역이 2km 밖인지(TRANSIT_MAX_M — config/station)
  'transit.station.beyond_2km': [{ value: TRANSIT_MAX_M, unit: 'm' }],
};

/** 리스트업 조건 → 기준값 단위(엔진 CondResult threshold — 통근처럼 프로필에서 온 기준도 포함) */
const COND_UNIT: Partial<Record<string, QuantityUnit>> = { station_near: 'm', school_near: 'm', large_complex: 'households', newish: 'years', academy: 'count', commute: 'min' };

/** 엔진 결과 사실(listup.*) — 리스트업 항목에서 만든다(guard·pick 공용) */
export function engineFacts(item: ListupItem | undefined): Map<string, GuardFact> {
  const m = new Map<string, GuardFact>();
  if (!item) return m;
  const pm = item.conds.find((c) => c.id === 'price_margin');
  m.set('listup.price_margin', { value: typeof pm?.value === 'number' ? pm.value : null, unit: '만원', status: typeof pm?.value === 'number' ? 'ok' : 'unknown' });
  const b = item.priceBasis;
  m.set('listup.price_basis', b?.kind === 'trades' ? { value: { median_man: b.median, count: b.count }, unit: '만원', status: 'ok' } : { value: null, unit: '만원', status: 'unknown' });
  m.set('listup.price_group', { value: item.priceGroup, unit: '묶음', status: 'ok' });
  m.set('listup.price_note', { value: item.priceNote ?? null, unit: '표시', status: item.priceNote ? 'ok' : 'unknown' });
  m.set('listup.unknown_count', { value: item.conds.filter((c) => c.state === 'unknown').length, unit: '개', status: 'ok' });
  return m;
}

export function guardSentences(input: GuardInput): GuardResult {
  const failures: GuardResult['failures'] = [];
  const fail = (index: number, code: GuardCode, detail: string) => failures.push({ index, code, detail });
  const { sentences } = input;
  if (sentences.length < SENTENCE_MIN || sentences.length > SENTENCE_MAX) fail(-1, 'SENTENCE_COUNT', `문장 ${sentences.length}개(2~3개여야 해요)`);
  const eng = engineFacts(input.listupItem);
  const get = (id: string): GuardFact | undefined => (id.startsWith('listup.') ? eng.get(id) : input.facts.get(id));
  const templates = input.templates ?? DEFAULT_TEMPLATES;

  sentences.forEach((s, i) => {
    const text = s.text;
    // 1·2 길이·말
    if ([...text].length > SENTENCE_MAX_CHARS) fail(i, 'TOO_LONG', `${[...text].length}자 > ${SENTENCE_MAX_CHARS}자`);
    const forb = forbiddenIn(text);
    for (const w of forb) fail(i, 'FORBIDDEN_WORD', w);
    for (const w of SPEC.banned.orderWords) if (text.includes(w) && !forb.some((f) => w.includes(f) || f.includes(w))) fail(i, 'RANK_WORD', w);
    const walkHit = SPEC.banned.walk.filter((w) => text.includes(w)).concat(WALK_RES.filter((re) => re.test(text)).map((re) => re.source));
    for (const w of walkHit) fail(i, 'WALK_WORD', w);
    // 3 사실 id
    if (!s.fact_ids.length) fail(i, 'MISSING_FACT_ID', '근거 사실 id가 없어요');
    for (const id of s.fact_ids) if (!knownFactId(id)) fail(i, 'UNKNOWN_FACT_ID', id);
    const facts = s.fact_ids.map((id) => ({ id, f: get(id) }));
    const usable = facts.filter((x) => x.f && USABLE_STATUS.includes(x.f.status));
    const unusable = facts.filter((x) => !x.f || !USABLE_STATUS.includes(x.f.status));
    const qs = parseQuantity(text);
    // 6 확인 전 규칙의 숫자
    const unverifiedRule = facts.some((x) => x.id.startsWith('rule.') && x.f?.status === 'unverified');
    if (unverifiedRule && qs.length) {
      fail(i, 'UNVERIFIED_RULE_NUMBER', qs.map((q) => q.raw).join(', '));
      return;
    }
    // 계산 자리: 문장 틀 정의로 다시 계산
    const tpl = s.template_id ? templates[s.template_id] : undefined;
    const computed: Cand[] = [];
    for (const [k, claimed] of Object.entries(s.computed ?? {})) {
      const ref: ComputeRef | undefined = tpl?.compute?.[k];
      if (!ref) continue; // 정의 없는 계산 값은 근거가 되지 않는다
      const args = ref.args.map((a) => {
        const id = a.replace(/\{(\w+)\}/g, (_, v: string) => input.vars?.[v] ?? `{${v}}`);
        if (id === 'today') return input.today ?? null;
        if (id === 'budget.low') return input.budgetBand?.low ?? null;
        if (id === 'budget.high') return input.budgetBand?.high ?? null;
        return get(id)?.value ?? null;
      });
      const r = COMPUTE_FNS[ref.fn](...args);
      if (r === null || Math.abs(r - claimed) > 1e-6) {
        fail(i, 'NUMBER_MISMATCH', `계산 ${k}: 문장 값 ${claimed} ≠ 다시 계산 ${r}`);
        continue;
      }
      computed.push({ value: ref.unit === 'won_man' ? r * 1e4 : r, unit: ref.unit === 'won_man' ? 'won' : ref.unit });
    }
    // 고정 숫자: 문장 틀 글(자리 뺀 것)·평형대 이름·조건 기준값
    const condThresholds: Cand[] = (input.listupItem?.conds ?? []).flatMap((c) => (typeof c.threshold === 'number' && COND_UNIT[c.id] ? [{ value: c.threshold, unit: COND_UNIT[c.id]! }] : []));
    const fixed: Cand[] = [
      ...(tpl ? parseQuantity(tpl.text.replace(/\{\w+\}/g, ' ')).map((q) => ({ value: q.value, unit: q.unit })) : []),
      ...bandCands(s.fact_ids),
      ...THRESHOLDS,
      ...condThresholds,
      ...usable.flatMap((x) => FACT_ID_NUMBERS[x.id] ?? []),
    ];
    const okCands = usable.flatMap((x) => candidatesOf(x.f!));
    const pool = [...okCands, ...computed, ...fixed];
    // 4 숫자 대조
    for (const q of qs) {
      if (walkHit.length && q.unit === 'min') {
        fail(i, 'NUMBER_NOT_IN_FACTS', `${q.raw}(걸어서 재는 시간은 사실에 없어요)`);
        continue;
      }
      if (pool.some((c) => tolOk(q, c))) continue;
      if (unusable.length) {
        fail(i, 'FACT_NOT_OK', `${q.raw} — 근거 ${unusable.map((x) => `${x.id}(${x.f?.status ?? '없음'})`).join(', ')}`);
        continue;
      }
      // 값이 다름: 같은 종류의 **사실·계산 값**이 있는데 다를 때(기준값·고정 숫자와 종류만 같은 것은 '사실에 없음')
      if ([...okCands, ...computed].some((c) => sameKind(q, c))) {
        fail(i, 'NUMBER_MISMATCH', `${q.raw}`);
        continue;
      }
      // 헷갈리기 쉬운 단위끼리만 단위 틀림(예: 거리 사실을 분으로)
      if (okCands.some((c) => CONFUSABLE.some(([a, b]) => (q.unit === a && c.unit === b) || (q.unit === b && c.unit === a)))) {
        fail(i, 'UNIT_MISMATCH', `${q.raw}`);
        continue;
      }
      fail(i, 'NUMBER_NOT_IN_FACTS', `${q.raw}`);
    }
  });
  return { ok: failures.length === 0, failures };
}
