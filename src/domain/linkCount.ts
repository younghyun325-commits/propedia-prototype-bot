/**
 * P41 D 링크 조건으로 신호등 단지 수 세기·단지 한 곳 사실 — 서버 함수(api/mcp)가 쓴다. 브라우저 전용 코드를 쓰지 않는다.
 *
 * 앱과 **같은 함수·같은 자료**만 쓴다(서버만의 계산·숫자 없음, D67):
 *   섹션 = 빈 섹션(store/sections emptySections)에 링크 항목을 엔진 필드 write로 씀 → 프로필(profileFromSections + 링크 출처) → 규칙표(applyDerive)
 *   → 자금 모델(lib/fundingModel computeFunding) → 판정 자료(domain/countData matchCountDataOf) → engine/fit classifyAll·engine/matchCount countMatchingComplexes.
 * 돈·대출 칸은 링크로 받지 않으므로(원칙 1 — 재산·소득은 브라우저 밖으로 보내지 않음) 보유 자산이 비어 대부분 노랑('예산' 미입력)이다.
 * 그 수를 "빈 칸 때문에 노랑이 된 수"로 따로 센다. 점수·순위·단지 목록은 내지 않는다.
 */
import type { Product, RatesFile, Rule } from '../data/types';
import type { IndicesFile } from '../data/indices';
import type { ComplexBuildingsFile } from '../data/buildings';
import { emptySections } from '../store/sections';
import type { AnalysisSections } from '../store/analysis';
import { fieldDef } from '../engine/conditions/fields';
import { profileFromSections } from '../engine/conditions/profile';
import type { ConditionProfile } from '../engine/conditions/types';
import { applyDerive } from './deriveConditions';
import { computeFunding } from '../lib/fundingModel';
import { matchCountDataOf, type CountFiles } from './countData';
import { classifyAll, countByStatus, FIT_STATUSES, FIT_TEXT, type FitData, type FitStatus } from '../engine/fit';
import { countMatchingComplexes } from '../engine/matchCount';
import { conditionLabel } from './conditionForm';
import type { LinkEntry } from './conditionLink';

/** 서버가 읽는 배포 자료(public/data — 앱이 받는 파일과 같다) */
export interface LinkCountData {
  rules: readonly Rule[];
  rates: RatesFile | null;
  products: readonly Product[];
  indices: IndicesFile | null;
  files: CountFiles;
  /** 준공 연도(get_complex). 없으면 실거래·단지 정보의 건축연도 */
  buildings: ComplexBuildingsFile | null;
  /** 오늘(서울, YYYY-MM-DD) — 앱 화면이 쓰는 기준일과 같은 방식 */
  today: string;
}

/** 링크 항목 → 섹션(엔진 필드 write — 앱이 조건을 쓸 때와 같은 함수) */
export function sectionsFromEntries(entries: Readonly<Record<string, LinkEntry>>): AnalysisSections {
  let s = emptySections();
  for (const [key, e] of Object.entries(entries)) {
    const d = fieldDef(key);
    if (d) s = d.write(s, e.value);
  }
  return s;
}

/** 링크 항목 → 프로필(출처는 링크 그대로, user만 잠금) → 규칙표 */
export function profileFromEntries(entries: Readonly<Record<string, LinkEntry>>, s: AnalysisSections, now: string): ConditionProfile {
  const p = profileFromSections(s, { now, batchId: 'mcp', note: false });
  const fields = { ...p.fields };
  for (const [key, e] of Object.entries(entries)) {
    const f = fields[key];
    if (!f) continue;
    fields[key] = { ...f, source: e.s, locked: e.s === 'user', confirmed: e.s === 'user' };
  }
  return applyDerive({ ...p, fields }, { now }).profile;
}

/** 판정 자료(앱 S12·S13·지도와 같은 matchCountDataOf) */
export function fitDataOf(s: AnalysisSections, data: LinkCountData): FitData {
  const model = computeFunding(s, { rules: data.rules, asOf: data.today, rates: data.rates, products: data.products });
  return matchCountDataOf({
    sections: s,
    model,
    ctx: { rules: data.rules, asOf: data.today, rates: data.rates, indices: data.indices },
    files: data.files,
    today: data.today,
  });
}

export interface LinkCountResult {
  /** 'gu' = 강남구 전체, 그 밖 = 법정동 코드 */
  scope: 'gu' | string;
  scopeName: string;
  counts: Record<FitStatus, number>;
  /** 색 이름(신호등 화면 말 그대로) */
  labels: Record<FitStatus, string>;
  /** 판정에 필요한 빈 칸 때문에 노랑·회색이 된 단지 수(지금은 보유 자산이 비어 '예산' 항목이 노랑인 단지) */
  becauseOfEmpty: { yellow: number; gray: number; fields: string[] };
  /** 판정한 단지 수 */
  total: number;
}

const YELLOW_BY_BUDGET = (items: { key: string; verdict: string }[]) => items.some((i) => i.key === 'budget' && i.verdict === 'unknown');

/** 링크 조건으로 센 신호등 색별 단지 수(구 전체 또는 그 동). countMatchingComplexes와 같은 집합 */
export function countForEntries(
  entries: Readonly<Record<string, LinkEntry>>,
  data: LinkCountData,
  opts: { dong?: string | null; now?: string } = {},
): LinkCountResult {
  const now = opts.now ?? `${data.today}T00:00:00.000Z`;
  const s = sectionsFromEntries(entries);
  const profile = profileFromEntries(entries, s, now);
  const fit = fitDataOf(s, data);
  const all = classifyAll(profile, fit).value;
  const dong = opts.dong ?? null;
  // 관심 동이 있으면 countMatchingComplexes는 그 동만 센다 — 구 전체를 볼 때는 관심 동으로 거른 결과와 같게
  const mc = countMatchingComplexes(profile, fit).value;
  const counts = dong ? countByStatus(all, [dong]) : mc.byStatus;
  let yellow = 0;
  const dongSet = dong ? new Set([dong]) : null;
  const interest = (profile.fields['conditions.dongs']?.value as string[] | null) ?? null;
  const interestSet = !dong && interest && interest.length ? new Set(interest) : null;
  for (const [id, r] of Object.entries(all.byId)) {
    const b = all.meta[id]?.bjd ?? '';
    if (dongSet && !dongSet.has(b)) continue;
    if (interestSet && !interestSet.has(b)) continue;
    if (r.status === 'yellow' && YELLOW_BY_BUDGET(r.items)) yellow++;
  }
  const names = new Map<string, string>();
  for (const c of data.files.complexes.complexes) names.set(c.bjd_code, c.dong_name);
  return {
    scope: dong ?? 'gu',
    scopeName: dong ? (names.get(dong) ?? dong) : '강남구 전체',
    counts,
    labels: { ...FIT_TEXT },
    becauseOfEmpty: { yellow, gray: 0, fields: yellow ? [conditionLabel('funding.totalAssetsMan')] : [] },
    total: FIT_STATUSES.reduce((a, k) => a + counts[k], 0),
  };
}

/** 법정동 이름·코드 목록(관심 동 선택지 — 단지 자료에서) */
export function dongOptions(files: CountFiles): { value: string; label: string }[] {
  const m = new Map<string, string>();
  for (const c of files.complexes.complexes) m.set(c.bjd_code, c.dong_name);
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([value, label]) => ({ value, label }));
}

/** 동 이름("역삼동"·"역삼") 또는 코드 → 코드 */
export function dongResolverOf(files: CountFiles): (x: string) => string | null {
  const opts = dongOptions(files);
  return (x) => {
    const t = x.replace(/\s+/g, '');
    const hit = opts.find((o) => o.value === t || o.label === t || o.label.replace(/동$/, '') === t.replace(/동$/, ''));
    return hit?.value ?? null;
  };
}

export interface ComplexFacts {
  id: string;
  name: string;
  /** 법정동 이름·코드 */
  dong: string;
  dongCode: string;
  kind: '아파트' | '오피스텔';
  /** 대표 사용승인 연도(건물 나이 카드와 같은 자료), 없으면 실거래 건축연도. 모르면 null */
  builtYear: number | null;
  builtYearBasis: string | null;
  /** 세대수·동 수(공동주택 단지 정보). 오피스텔·실거래에만 있는 단지는 null */
  households: number | null;
  buildings: number | null;
  sources: { title: string; url: string | null; asOf: string | null }[];
}

/**
 * 단지 한 곳(앱 단지 카드 기본 상태의 사실 값: 이름·동·집 종류·준공 연도·세대수·동 수)과 출처. 카드에 없는 숫자·비교·순위는 내지 않는다.
 */
export function complexFacts(id: string, data: LinkCountData): ComplexFacts | null {
  const b = data.buildings?.complexes.find((x) => x.complexId === id) ?? null;
  const bSrc = data.buildings ? [{ title: '건물 나이(complex-buildings.json)', url: null, asOf: data.buildings.as_of }] : [];
  const apt = data.files.complexes.complexes.find((c) => c.complex_id === id);
  if (apt) {
    const year = b?.approvedYear ?? apt.build_year ?? null;
    return {
      id,
      name: apt.name,
      dong: apt.dong_name,
      dongCode: apt.bjd_code,
      kind: '아파트',
      builtYear: year,
      builtYearBasis: b?.approvedYear ? '대표 사용승인일' : apt.build_year ? '실거래 건축연도' : null,
      households: apt.households,
      buildings: apt.buildings,
      sources: [...data.files.complexes.sources.map((x) => ({ title: x.title, url: x.url ?? null, asOf: x.fetched_at ?? null })), ...bSrc],
    };
  }
  const off = data.files.officetel?.complexes.complexes.find((c) => c.officetel_id === id);
  if (off) {
    const year = b?.approvedYear ?? off.build_year ?? null;
    return {
      id,
      name: off.name,
      dong: off.dong_name,
      dongCode: off.bjd_code,
      kind: '오피스텔',
      builtYear: year,
      builtYearBasis: b?.approvedYear ? '대표 사용승인일' : off.build_year ? '실거래 건축연도 최빈값' : null,
      households: null,
      buildings: null,
      sources: [...data.files.officetel!.complexes.sources.map((x) => ({ title: x.title, url: x.url ?? null, asOf: x.fetched_at ?? null })), ...bSrc],
    };
  }
  return null;
}
