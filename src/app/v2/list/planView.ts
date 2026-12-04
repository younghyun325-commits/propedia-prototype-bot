/**
 * DS12-C C1(D598) 개발 계획 패널 순수 규칙 — plans.json 한 사업 → 화면 줄. 숫자는 자료 그대로(다시 계산하지 않음), 모르면 '확인 불가 ?'.
 * 단계 목록 = 원자료 단계 표(REDEV_STAGES, 건축 심의 포함 9단계) — 지난 단계 ●, 지금 ◉, 남은 단계 ○. 끝나는 때는 말하지 않는다.
 */
import { plainPlan as P } from '../../../copy/plainPlan';
import { REDEV_STAGES, stageByCode } from '../../../domain/redevelopmentStages';
import { isOfficialUrl } from '../../../domain/officialUrl';
import type { RedevPlan } from '../../../data/redevPlans';

export interface PlanNumberView {
  key: 'floors' | 'households' | 'buildings' | 'far' | 'bcr';
  label: string;
  value: string;
  /** 지금 값(회색 괄호) */
  now: string | null;
  known: boolean;
  /** ⓘ 출처 한 줄 */
  source: string | null;
  big: boolean;
}

export interface PlanStepView {
  code: string;
  plain: string;
  state: 'passed' | 'now' | 'left';
}

export interface PlanView {
  name: string;
  head: string;
  numbers: PlanNumberView[];
  /** 계획 숫자가 하나도 없음 */
  noNumbers: boolean;
  steps: PlanStepView[];
  stepSentence: string;
  about: string;
  history: { key: string; date: string; text: string; url: string | null }[];
  sources: { id: string; title: string; date: string | null; url: string | null }[];
}

export function planView(p: RedevPlan): PlanView {
  const src = (id: string | undefined, page: number | null) => {
    const s = id ? p.sources.find((x) => x.id === id) : undefined;
    return s ? P.srcLine(s.title, s.date, page) : null;
  };
  const n = p.numbers;
  const row = (key: PlanNumberView['key'], label: string, v: RedevPlan['numbers']['floors'], fmt: (x: number) => string, big: boolean, now: string | null = null): PlanNumberView => ({
    key,
    label,
    value: v ? fmt(v.value) : P.change.unknown,
    now,
    known: !!v,
    source: v ? src(v.source, v.page) : null,
    big,
  });
  const numbers = [
    row('floors', P.change.floors, n.floors, P.change.floorsValue, true),
    row('households', P.change.households, n.households, P.change.householdsValue, true, n.households_now ? P.change.nowHouseholds(n.households_now.value) : null),
    row('buildings', P.change.buildings, n.buildings, P.change.buildingsValue, true),
    row('far', P.change.far, n.far, P.change.pctValue, false),
    row('bcr', P.change.bcr, n.bcr, P.change.pctValue, false),
  ];
  const st = p.stage_code ? stageByCode(p.stage_code) : null;
  const at = st ? REDEV_STAGES.findIndex((s) => s.code === st.code) + 1 : 0;
  const total = REDEV_STAGES.length;
  const done = st?.code === 'done';
  const steps: PlanStepView[] = REDEV_STAGES.map((s, i) => ({ code: s.code, plain: s.plain, state: !st ? 'left' : done || i + 1 < at ? 'passed' : i + 1 === at ? 'now' : 'left' }));
  return {
    name: p.name,
    head: P.head(p.kind, st?.plain ?? null),
    numbers,
    noNumbers: numbers.every((x) => !x.known),
    steps,
    stepSentence: !st ? P.steps.unknown : done ? P.steps.allDone(total) : P.steps.where(total, at),
    about: P.about.sentence(p.kind),
    history: p.history.map((h, i) => {
      const s = p.sources.find((x) => x.id === h.source);
      return { key: `${h.date}-${i}`, date: P.history.date(h.date), text: h.text, url: isOfficialUrl(s?.url) ? s!.url : null };
    }),
    sources: p.sources.map((s) => ({ ...s, url: isOfficialUrl(s.url) ? s.url : null })),
  };
}
