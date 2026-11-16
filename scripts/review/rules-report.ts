/**
 * P20 A-1·A-5 `npm run report:rules` — docs/RULE_USAGE.md(규칙 사용처 지도)와 docs/RULE_VERIFICATION.md(원문 대조 시트, 내부 문서).
 * - 사용하는 엔진 함수: src·scripts 코드에서 규칙 id(또는 `dsr.cap.tier${…}` 같은 틀)를 읽는 곳과 감싼 함수 이름(정적 검색).
 * - 값이 보이는 화면: tests/rule-badges.test.tsx를 RULE_SCREENS_WRITE 모드로 돌려, 시나리오 1~4 × S01~S17에서 그 규칙 표식이 보인 화면.
 *   (`-- --skip-render`면 지난 결과 docs/review/rule-screens.json을 그대로 쓴다)
 * - 민감도: 숫자를 내는 미검증 규칙마다 값을 조금 바꿔(비율 ±1%p, %p ±1%p, 금액 ±10%) 엔진을 다시 돌린 결과(손으로 쓰지 않음).
 * 규칙 값·verified는 바꾸지 않는다(복사본을 바꿔 계산만 한다). 네트워크 없음.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Product, RatesFile, Rule } from '../../src/data/types';
import { computeFunding } from '../../src/lib/fundingModel';
import { computeFundingMix, validChosenFunding } from '../../src/lib/fundingMixModel';
import { computeOpportunity } from '../../src/lib/opportunityModel';
import { isPending } from '../../src/engine/types';
import { todayKst } from '../../src/data/format';
import { formatMan } from '../../src/lib/money';
import { PRESETS, type PresetId } from '../../src/dev/presets';
import type { IndicesFile } from '../../src/data/indices';

const ROOT = process.cwd();
const DATA = path.join(ROOT, 'public', 'data');
const read = <T>(...p: string[]) => JSON.parse(fs.readFileSync(path.join(DATA, ...p), 'utf8')) as T;
const SCREENS_JSON = path.join(ROOT, 'docs', 'review', 'rule-screens.json');

// ── 1. 사용처(정적 검색) ─────────────────────────────────────────

const DYNAMIC: { needle: string; keys: (k: string) => boolean }[] = [
  { needle: 'dsr.cap.tier${', keys: (k) => /^dsr\.cap\.tier\d$/.test(k) },
  { needle: 'ltv.regulated.${', keys: (k) => k.startsWith('ltv.regulated.') },
  { needle: 'dsr.stress.factor.${', keys: (k) => k.startsWith('dsr.stress.factor.') },
  { needle: 'realization.apt.${', keys: (k) => k.startsWith('realization.apt.') },
  { needle: 'assumption.existing.${', keys: (k) => k.startsWith('assumption.existing.') },
];

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return ['dev', 'node_modules'].includes(e.name) && dir.endsWith('pages') ? [] : walk(p);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
}

const FN_RE = /(?:export\s+)?(?:async\s+)?function\s+(\w+)|(?:export\s+)?const\s+(\w+)\s*(?::[^=]+)?=\s*(?:\(|async|<|function)/;
function enclosing(lines: string[], i: number): string {
  for (let j = i; j >= 0; j--) {
    const m = FN_RE.exec(lines[j]!);
    if (m) return m[1] ?? m[2]!;
  }
  return '(파일 최상위)';
}

export function usageMap(keys: readonly string[]): Map<string, string[]> {
  const out = new Map<string, Set<string>>(keys.map((k) => [k, new Set<string>()]));
  const files = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'scripts'))].filter(
    (f) => !f.includes(`${path.sep}review${path.sep}`) && !f.endsWith(`${path.sep}types.ts`),
  );
  for (const f of files) {
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/^\s*(\*|\/\/)/.test(line)) return;
      for (const k of keys)
        if (line.includes(`'${k}'`) || line.includes(`"${k}"`) || line.includes(`\`${k}\``))
          out.get(k)!.add(`${rel} ${enclosing(lines, i)}`);
      for (const d of DYNAMIC)
        if (line.includes(d.needle)) for (const k of keys.filter(d.keys)) out.get(k)!.add(`${rel} ${enclosing(lines, i)}`);
    });
  }
  return new Map([...out].map(([k, v]) => [k, [...v].sort()]));
}

// ── 2. 민감도 ───────────────────────────────────────────────────

type Metric = { key: string; label: string; value: number | null; unit: 'man' | 'pct' };

function metrics(preset: PresetId, rules: readonly Rule[], ctxBase: { rates: RatesFile; products: Product[]; indices: IndicesFile; asOf: string }): Metric[] {
  const s = PRESETS.find((p) => p.id === preset)!.build().sections;
  const ctx = { rules, asOf: ctxBase.asOf, rates: ctxBase.rates, products: ctxBase.products };
  const m = computeFunding(s, ctx);
  const octx = { rules, asOf: ctxBase.asOf, rates: ctxBase.rates, indices: ctxBase.indices };
  const mix = computeFundingMix(s, m, octx);
  const opp = computeOpportunity(s, m, octx, validChosenFunding(mix));
  const plan = m.plan && !isPending(m.plan) ? m.plan.value.totalMan : null;
  const max = m.maxPrice && !isPending(m.maxPrice) ? m.maxPrice.value.withSelectedLoans.value.priceMan : null;
  const g = opp.ready && opp.result && !isPending(opp.result) ? opp.result.value.g : null;
  const loan = opp.ready ? opp.price.loans.reduce((a, l) => a + l.principalMan, 0) : null;
  const equity = opp.ready && loan !== null ? opp.price.priceMan - loan : null;
  return [
    { key: 'plan', label: 'S09 마련 가능 금액', value: plan, unit: 'man' },
    { key: 'max', label: 'S09 최대 시세(고른 대출 포함)', value: max, unit: 'man' },
    { key: 'equity', label: 'S10 자기자본(기준 가격 − 대출, 요약 패널)', value: equity, unit: 'man' },
    { key: 'g', label: 'S11 필요 연 상승률', value: g === null ? null : g * 100, unit: 'pct' },
  ];
}

/** 규칙 값 바꾸기(복사본). 숫자가 아닌 규칙은 null */
export function perturb(r: Rule, dir: 1 | -1): Rule | null {
  const v = r.value as Record<string, unknown> | null;
  if (!v) return null;
  if (r.unit === 'ratio' && typeof v.ratio === 'number') return { ...r, value: { ratio: Math.max(0, v.ratio + dir * 0.01) } } as Rule;
  if (r.unit === 'pp' && typeof v.pp === 'number') return { ...r, value: { pp: v.pp + dir * 1 } } as Rule;
  // P23 D5: 가정 규칙(만기·금리·상환 방식)은 금리를 ±1%p 바꿔 본다(만기·상환 방식은 그대로)
  if (r.unit === 'assumption' && typeof v.rate === 'number') return { ...r, value: { ...v, rate: Math.max(0, v.rate + dir * 0.01) } } as unknown as Rule;
  if (Array.isArray(v.bands))
    return {
      ...r,
      value: { ...v, bands: (v.bands as Record<string, unknown>[]).map((b) => (typeof b.cap_man === 'number' ? { ...b, cap_man: Math.round(b.cap_man * (1 + dir * 0.1)) } : b)) },
    } as unknown as Rule;
  return null;
}
export const STEP_TEXT: Record<string, string> = { ratio: '1%p', pp: '1%p', price_band: '구간 한도 10%', assumption: '가정 금리 1%p' };

export interface Sensitivity {
  rule: Rule;
  step: string | null;
  lines: { preset: PresetId; metric: string; base: string; minus: string; plus: string; maxRel: number }[];
  maxRel: number;
}

function fmt(m: Metric['unit'], v: number | null): string {
  if (v === null) return '없음';
  return m === 'man' ? formatMan(v) : `${v.toFixed(2)}%`;
}
function diffText(m: Metric['unit'], base: number | null, v: number | null): string {
  if (base === null || v === null) return v === base ? '그대로' : `${fmt(m, base)} → ${fmt(m, v)}`;
  const d = v - base;
  if (Math.abs(d) < 1e-9) return '그대로';
  return m === 'man' ? `${d > 0 ? '+' : '−'}${formatMan(Math.abs(d))}` : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}%p`;
}

export function sensitivity(rules: Rule[], keys: readonly string[], ctxBase: Parameters<typeof metrics>[2], presets: PresetId[]): Sensitivity[] {
  const base = new Map(presets.map((p) => [p, metrics(p, rules, ctxBase)]));
  return keys.map((k) => {
    const idx = rules.findIndex((r) => r.rule_key === k && r.effective_to === null);
    const r = rules[idx]!;
    const up = perturb(r, 1);
    const down = perturb(r, -1);
    if (!up || !down) return { rule: r, step: null, lines: [], maxRel: 0 };
    const rs = (x: Rule) => rules.map((y, i) => (i === idx ? x : y));
    const lines: Sensitivity['lines'] = [];
    for (const p of presets) {
      const b = base.get(p)!;
      const mu = metrics(p, rs(up), ctxBase);
      const md = metrics(p, rs(down), ctxBase);
      b.forEach((bm, i) => {
        const pv = mu[i]!.value;
        const mv = md[i]!.value;
        const rel = bm.value ? Math.max(Math.abs((pv ?? bm.value) - bm.value), Math.abs((mv ?? bm.value) - bm.value)) / Math.abs(bm.value) : 0;
        if (pv === bm.value && mv === bm.value) return;
        lines.push({ preset: p, metric: bm.label, base: fmt(bm.unit, bm.value), minus: diffText(bm.unit, bm.value, mv), plus: diffText(bm.unit, bm.value, pv), maxRel: rel });
      });
    }
    return { rule: r, step: r.unit === 'ratio' ? STEP_TEXT.ratio! : r.unit === 'pp' ? STEP_TEXT.pp! : r.unit === 'assumption' ? STEP_TEXT.assumption! : STEP_TEXT.price_band!, lines, maxRel: Math.max(0, ...lines.map((l) => l.maxRel)) };
  });
}

// ── 3. 문서 ─────────────────────────────────────────────────────

const valueText = (r: Rule) => (r.value === null ? 'null' : JSON.stringify(r.value).replace(/\|/g, '/'));

function main(): void {
  if (!process.argv.includes('--skip-render')) {
    const res = spawnSync(process.execPath, [path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run', 'tests/rule-badges.test.tsx'], {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...process.env, RULE_SCREENS_WRITE: SCREENS_JSON },
    });
    if (res.status !== 0) {
      console.error('rule-badges 테스트가 실패했어요(표시 빠짐). 먼저 고치고 다시 돌려 주세요');
      process.exit(res.status ?? 1);
    }
  }
  const shown = fs.existsSync(SCREENS_JSON) ? (JSON.parse(fs.readFileSync(SCREENS_JSON, 'utf8')) as Record<string, string[]>) : {};
  const rulesFile = read<{ rules: Rule[] }>('rules.json');
  const rules = rulesFile.rules;
  const current = rules.filter((r) => r.effective_to === null);
  const usage = usageMap(current.map((r) => r.rule_key));

  const U: string[] = [
    '# 규칙 사용처 지도 (RULE_USAGE)',
    '',
    '`npm run report:rules`가 만든다. 사용하는 엔진 함수는 코드 정적 검색(규칙 id 또는 `dsr.cap.tier${…}` 같은 틀), 값이 보이는 화면은',
    '`tests/rule-badges.test.tsx`가 시나리오 1~4 × S01~S17을 렌더해 그 규칙의 "확인 전·반영 안 됨" 표식이 보인 화면이다(표식이 없으면 그 화면에 그 규칙으로 만든 숫자가 없다).',
    '엔진은 규칙 값을 꺼낼 때마다 trace.rules에 남긴다(src/engine/trace.ts). trace 밖에서 읽던 3곳(afterTaxPct·acqCostRateFromRules·assumptionOf)은 P20에서 사용 기록(ruleSpy)을 더했다.',
    '',
    '| 규칙 id | 이름 | 값 | 단위 | verified | 사용하는 엔진 함수 | 값이 보이는 화면 | 보류 |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...current.map(
      (r) =>
        `| ${r.rule_key} | ${r.label} | ${valueText(r)} | ${r.unit} | ${r.verified ? '예' : '아니오'} | ${(usage.get(r.rule_key) ?? []).join('<br>') || '(코드에서 직접 읽지 않음)'} | ${(shown[r.rule_key] ?? []).join(', ') || '-'} | ${(r as Rule & { status?: string; status_note?: string }).status === 'parked' ? `보류(${(r as Rule & { status_note?: string }).status_note ?? ''})` : '-'} |`,
    ),
    '',
  ];
  fs.writeFileSync(path.join(ROOT, 'docs', 'RULE_USAGE.md'), U.join('\n'), 'utf8');

  const numeric = current.filter((r) => !r.verified && r.value !== null);
  const ctxBase = {
    rates: read<RatesFile>('rates.json'),
    products: [...read<{ products: Product[] }>('products', 'mortgage.json').products, ...read<{ products: Product[] }>('products', 'credit.json').products],
    indices: read<IndicesFile>('indices.json'),
    asOf: todayKst(),
  };
  const sens = sensitivity(rules, numeric.map((r) => r.rule_key), ctxBase, ['baseline', 'hanyang7_jeonse', 'officetel_wolse']).sort(
    (a, b) => b.maxRel - a.maxRel || a.rule.rule_key.localeCompare(b.rule.rule_key),
  );
  const name = (p: PresetId) => PRESETS.find((x) => x.id === p)!.name;
  const V: string[] = [
    '# 규칙 원문 대조 시트 (RULE_VERIFICATION, 내부 문서)',
    '',
    'HUMAN_TODO H-01 준비. 숫자를 내는 미검증 규칙마다 한 카드, **민감도 큰 순**. `npm run report:rules`가 만든다(화면에 나가지 않음).',
    'P23 결정 D5-(b)로 검증 기록(verified_on·verified_by)이 없던 8개(가정 5개 `assumption.*`·현실화율 3개 `realization.*.2026`)를 확인 전으로 되돌려 카드에 더했다(값은 그대로).',
    '민감도는 시나리오 1~3 입력으로 규칙 값만 조금 바꿔(비율 ±1%p, 가산금리 ±1%p, 가격 구간 한도 ±10%, 가정 규칙은 금리 ±1%p) 엔진을 다시 돌린 결과다. 손으로 쓴 숫자가 없다.',
    '규칙 값과 verified는 이 시트를 만들며 바꾸지 않았다. 대조가 끝나면 `data-src/rules.yaml`에서 값·`verified: true`·`verified_on`·`source_url`·`verified_by`를 채운다.',
    '',
  ];
  for (const s of sens) {
    const r = s.rule;
    V.push(`## ${r.rule_key} — ${r.label}`, '');
    V.push(`- 현재 값·단위: \`${valueText(r)}\` (${r.unit}), 효력 ${r.effective_from}~${r.effective_to ?? ''}`);
    V.push(`- 출처 제목: ${r.source_title ?? '(없음)'}`);
    V.push(`- source_hint: ${(r as Rule & { source_hint?: string | null }).source_hint ?? '출처 미기재'}`);
    V.push(`- 값이 보이는 화면: ${(shown[r.rule_key] ?? []).join(', ') || '-'}`);
    if (!s.step) V.push('- 민감도: 숫자 값이 아니라(제한 여부·지역 목록) 바꿔 볼 수 없음');
    else if (!s.lines.length) V.push(`- 민감도(${s.step}): 시나리오 1~3의 핵심 결과가 바뀌지 않음`);
    else {
      V.push(`- 민감도(이 값이 ${s.step} 달라지면):`, '', '| 시나리오 | 결과 | 지금 | 낮추면 | 높이면 |', '| --- | --- | --- | --- | --- |');
      for (const l of s.lines) V.push(`| ${name(l.preset)} | ${l.metric} | ${l.base} | ${l.minus} | ${l.plus} |`);
      V.push('');
    }
    V.push('', '| 원문 값 | 확인한 날짜 | 확인한 사람 | 원문 주소 | 값이 같은가 |', '| --- | --- | --- | --- | --- |', '|  |  |  |  | ☐ |', '');
  }
  fs.writeFileSync(path.join(ROOT, 'docs', 'RULE_VERIFICATION.md'), V.join('\n'), 'utf8');
  console.log(`→ docs/RULE_USAGE.md(${current.length}개 규칙), docs/RULE_VERIFICATION.md(${numeric.length}개, 민감도 순: ${sens.slice(0, 3).map((s) => s.rule.rule_key).join(', ')})`);
}

if (process.argv[1] && /rules-report\.ts$/.test(process.argv[1])) main();
