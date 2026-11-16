/**
 * 규칙 조회와 trace 기록을 한곳에서 한다.
 * - 규칙을 꺼낼 때마다 trace.rules에 남긴다.
 * - 값이 null이거나 기준일에 규칙이 없으면 PendingSignal을 던지고, run()이 Pending으로 바꾼다.
 */
import type { AssumptionValue, PriceBand, Rule } from '../data/types';
import { formatManWon } from '../data/format';
import { getRule } from './rules';
import { noteRuleUse } from './ruleSpy';
import type { Pending, Result, Trace, TraceAssumption, TraceRule, TraceWarning } from './types';

export class PendingSignal extends Error {
  readonly pending: Pending;
  constructor(pending: Pending) {
    super(pending.message);
    this.name = 'PendingSignal';
    this.pending = pending;
  }
}

export function toTraceRule(r: Rule): TraceRule {
  return {
    rule_key: r.rule_key,
    version: r.version,
    label: r.label,
    verified: r.verified,
    source_title: r.source_title ?? '출처 원문 확인 필요',
    checked_on: r.checked_on,
    ...(r.value === null ? { value_null: true } : {}),
  };
}

export class TraceBuilder {
  private readonly ruleList: TraceRule[] = [];
  private readonly assumptionList: TraceAssumption[] = [];
  private readonly warningList: TraceWarning[] = [];

  constructor(
    readonly rules: readonly Rule[],
    readonly asOf: string,
  ) {}

  private record(r: Rule): void {
    noteRuleUse(r);
    if (!this.ruleList.some((x) => x.rule_key === r.rule_key && x.version === r.version)) {
      this.ruleList.push(toTraceRule(r));
    }
  }

  /** 기준일에 효력 있는 규칙. 없으면 Pending. */
  rule(key: string): Rule {
    const r = getRule(this.rules, key, this.asOf);
    if (!r) {
      throw new PendingSignal({
        status: 'rule_not_ready',
        rule_key: key,
        message: `기준일(${this.asOf})에 효력이 있는 규칙이 없어요: ${key}`,
      });
    }
    this.record(r);
    return r;
  }

  private notReady(r: Rule): never {
    throw new PendingSignal({
      status: 'rule_not_ready',
      rule_key: r.rule_key,
      message: `아직 확인되지 않은 규칙: ${r.label}`,
    });
  }

  /** ratio 규칙. 값이 null이면 null(호출하는 쪽이 대체 여부를 정한다). */
  ratioOrNull(key: string): { rule: Rule; value: number | null } {
    const r = this.rule(key);
    if (r.unit !== 'ratio') throw new TypeError(`ratio 규칙이 아닙니다: ${key}`);
    return { rule: r, value: r.value === null ? null : r.value.ratio };
  }

  ratio(key: string): number {
    const { rule, value } = this.ratioOrNull(key);
    if (value === null) this.notReady(rule);
    return value;
  }

  pp(key: string): number {
    const r = this.rule(key);
    if (r.unit !== 'pp') throw new TypeError(`pp 규칙이 아닙니다: ${key}`);
    if (r.value === null) this.notReady(r);
    return r.value.pp;
  }

  bands(key: string): PriceBand[] {
    const r = this.rule(key);
    if (r.unit !== 'man_won') throw new TypeError(`가격 구간 규칙이 아닙니다: ${key}`);
    if (r.value === null) this.notReady(r);
    return r.value.bands;
  }

  assumption(key: string): AssumptionValue {
    const r = this.rule(key);
    if (r.unit !== 'assumption') throw new TypeError(`가정 규칙이 아닙니다: ${key}`);
    if (r.value === null) this.notReady(r);
    return r.value;
  }

  assume(key: string, label: string, value: string): void {
    if (!this.assumptionList.some((a) => a.key === key)) {
      this.assumptionList.push({ key, label, value });
    }
  }

  warn(code: string, message: string, source?: string): void {
    if (!this.warningList.some((w) => w.code === code)) {
      this.warningList.push(source === undefined ? { code, message } : { code, message, source });
    }
  }

  /**
   * fn이 PendingSignal을 던지면 sink에 모으고 undefined를 돌려준다.
   * 확인 전 규칙 여러 개를 한 번에 알리고 싶을 때 쓴다. 끝에 throwCollected(sink)를 부른다.
   */
  attempt<T>(sink: Pending[], fn: () => T): T | undefined {
    try {
      return fn();
    } catch (e) {
      if (e instanceof PendingSignal) {
        sink.push(e.pending);
        return undefined;
      }
      throw e;
    }
  }

  /** 모은 Pending이 있으면 첫 번째를 대표로, 나머지는 also에 넣어 던진다. */
  throwCollected(sink: Pending[]): void {
    const [first, ...rest] = sink;
    if (!first) return;
    if (rest.length === 0) throw new PendingSignal(first);
    throw new PendingSignal({
      ...first,
      message: [first.message, ...rest.map((p) => p.message)].join(' / '),
      also: rest.map((p) => p.rule_key),
    });
  }

  /** 하위 계산의 규칙·가정·경고를 합친다(식은 합치지 않는다). */
  merge(t: Trace): void {
    for (const r of t.rules) {
      if (!this.ruleList.some((x) => x.rule_key === r.rule_key && x.version === r.version)) {
        this.ruleList.push(r);
      }
    }
    for (const a of t.assumptions) this.assume(a.key, a.label, a.value);
    for (const w of t.warnings) this.warn(w.code, w.message, w.source);
  }

  build(formula: string): Trace {
    return {
      formula,
      rules: [...this.ruleList],
      assumptions: [...this.assumptionList],
      warnings: [...this.warningList],
    };
  }
}

/** 계산 본문을 실행하고 PendingSignal을 Pending으로 바꾼다. */
export function run<T>(
  rules: readonly Rule[],
  asOf: string,
  body: (t: TraceBuilder) => { value: T; formula: string },
): Result<T> {
  const t = new TraceBuilder(rules, asOf);
  try {
    const { value, formula } = body(t);
    return { value, trace: t.build(formula) };
  } catch (e) {
    if (e instanceof PendingSignal) return e.pending;
    throw e;
  }
}

/** 하위 결과를 꺼낸다. Pending이면 그대로 위로 전달한다. */
export function unwrap<T>(r: Result<T>): { value: T; trace: Trace } {
  if ('status' in r) throw new PendingSignal(r);
  return r;
}

// ── 식 표기 ──────────────────────────────────────────────────

/** 만 원 금액(식 표기용, 만 원 단위 반올림). 0 → "0원" */
export function man(n: number): string {
  const v = Math.round(n);
  if (v === 0) return '0원';
  return v < 0 ? `−${formatManWon(-v)}` : formatManWon(v);
}

/** 비율·금리: 0.4 → "40%", 0.075 → "7.5%", 0.0525 → "5.25%" */
export function pct(ratio: number): string {
  const v = Math.round(ratio * 10000) / 100;
  return `${v}%`;
}

/** 개월 → "30년", "18개월" */
export function term(months: number): string {
  return months % 12 === 0 ? `${months / 12}년` : `${months}개월`;
}
