/**
 * A03b F-6 `npm run report:fees` → docs/data/FEE_DISTRIBUTION.md(자동 생성, 손으로 고치지 않음). 네트워크 없음.
 * 단지별 사실 파일(public/data/gangnam/complex-facts/, build:complex-facts)의 fee.* 값과 마스터(준공 연도·세대수)만 읽어 센다(새 계산 없음 — 분위만).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import type { ComplexFactsFile, Fact } from '../../src/engine/facts/types';
import type { ComplexMasterFile } from '../../src/data/complexMaster';
import { FEE_OUTLIER_MULTIPLE } from '../../src/engine/facts/fees';

export const FEE_REPORT = (root: string) => path.join(root, 'docs', 'data', 'FEE_DISTRIBUTION.md');

/** 선형 보간 분위(p 0~1) */
export function quantile(sorted: readonly number[], p: number): number | null {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (i - lo);
}

export interface FeeRow {
  cx_id: string;
  name: string;
  approved_year: number | null;
  households: number | null;
  facts: Record<string, Fact>;
}

const REASON_TEXT: Record<string, string> = {
  not_fetched: '자료를 받지 못함(관리비 서비스 키 미반영 등)',
  not_parsed: '원본은 있으나 응답 칸 이름 확인 전',
  not_kapt: 'K-apt 단지가 아님(오피스텔·실거래만 있는 단지)',
  no_data: '자료 없음',
  too_few_months: '월 부족(5개월 이하)',
  no_area: '관리비 부과 면적 없음',
  no_households: '세대수 없음',
  unit_unconfirmed: '단위 미확정',
};

const yearBand = (y: number | null) => (y === null ? null : y < 2000 ? '1999년 이전' : y < 2010 ? '2000년대' : y < 2020 ? '2010년대' : '2020년 이후');
const hhBand = (h: number | null) => (h === null ? null : h < 300 ? '300 미만' : h < 1000 ? '300~999' : '1,000 이상');
const fmt = (v: number | null, d = 0) => (v === null ? '-' : v.toLocaleString('ko-KR', { maximumFractionDigits: d }));

export function feeReport(rows: readonly FeeRow[]): string {
  const apts = rows;
  const pm = (r: FeeRow) => r.facts['fee.per_m2'];
  const withVal = apts.filter((r) => pm(r)?.value !== null && pm(r) !== undefined);
  const has = (id: string) => apts.filter((r) => r.facts[id] && r.facts[id]!.value !== null).length;
  const reasons = new Map<string, number>();
  for (const r of apts) {
    const f = pm(r);
    if (f && f.value === null) reasons.set(f.reason ?? 'no_data', (reasons.get(f.reason ?? 'no_data') ?? 0) + 1);
  }
  const statusCount = new Map<string, number>();
  for (const r of apts) statusCount.set(pm(r)?.status ?? 'unknown', (statusCount.get(pm(r)?.status ?? 'unknown') ?? 0) + 1);
  const dist = (id: string) => {
    const xs = apts
      .map((r) => r.facts[id]?.value)
      .filter((v): v is number => typeof v === 'number')
      .sort((a, b) => a - b);
    return { n: xs.length, q: [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => quantile(xs, p)) };
  };
  const L: string[] = [];
  L.push('# 관리비 분포(자동 생성 — `npm run report:fees`, 손으로 고치지 않음)', '');
  L.push('자료: 단지별 사실 파일 `fee.*`(src/engine/facts/fees.ts) · 마스터 준공 연도·세대수. 대상: K-apt 코드가 있는 아파트.', '');
  L.push('## 값 있는 단지', '');
  L.push(`| 항목 | 단지 수 |`, '|---|---:|');
  L.push(`| 대상(K-apt 아파트) | ${apts.length} |`, `| 공용관리비 값 있음(fee.common.latest) | ${has('fee.common.latest')} |`, `| 개별사용료 값 있음(fee.individual.latest) | ${has('fee.individual.latest')} |`);
  L.push(`| 장기수선충당금 월부과액 있음 | ${has('fee.ltrf.monthly_accrual')} |`, `| ㎡당 관리비 있음(fee.per_m2) | ${withVal.length} |`, '');
  L.push('상태별(fee.per_m2): ' + [...statusCount].map(([k, v]) => `${k} ${v}`).join(' · '), '');
  L.push('값이 없는 까닭(fee.per_m2):', '');
  for (const [k, v] of [...reasons].sort((a, b) => b[1] - a[1])) L.push(`- ${REASON_TEXT[k] ?? k}(\`${k}\`): ${v}곳`);
  L.push('', '## 분포', '', '| 사실 | 단지 수 | p10 | p25 | p50 | p75 | p90 |', '|---|---:|---:|---:|---:|---:|---:|');
  for (const [id, label] of [['fee.per_m2', '㎡당 월 공용관리비(원)'], ['fee.per_household', '세대당 월 공용관리비(원)'], ['fee.ltrf.rate', '장기수선충당금 적립요율(%)']] as const) {
    const d = dist(id);
    L.push(`| ${label} | ${d.n} | ${d.q.map((x) => fmt(x, id === 'fee.ltrf.rate' ? 2 : 0)).join(' | ')} |`);
  }
  L.push('', '## 준공 연도대 × 세대수 구간별 ㎡당 중앙값', '', '| 준공 \\ 세대수 | 300 미만 | 300~999 | 1,000 이상 |', '|---|---|---|---|');
  for (const yb of ['1999년 이전', '2000년대', '2010년대', '2020년 이후']) {
    const cells = ['300 미만', '300~999', '1,000 이상'].map((hb) => {
      const xs = withVal
        .filter((r) => yearBand(r.approved_year) === yb && hhBand(r.households) === hb)
        .map((r) => pm(r)!.value as number)
        .sort((a, b) => a - b);
      if (!xs.length) return '0곳';
      if (xs.length < 5) return `표본 적음(${xs.length}곳)`;
      return `${fmt(quantile(xs, 0.5))}원(${xs.length}곳)`;
    });
    L.push(`| ${yb} | ${cells.join(' | ')} |`);
  }
  const outliers = withVal.filter((r) => pm(r)!.flags?.includes('outlier'));
  L.push('', `## 이상치(㎡당 0 이하 또는 강남구 중앙값의 ${FEE_OUTLIER_MULTIPLE}배 초과 — 값은 그대로)`, '');
  if (!outliers.length) L.push('- 없음');
  for (const r of outliers) L.push(`- ${r.name}(${r.cx_id}): ${fmt(pm(r)!.value as number)}원/㎡`);
  const d = dist('fee.per_m2');
  const p50 = d.q[2] ?? null;
  L.push('', '## 영현 님이 정할 것 — 리스트업 조건 "관리비 부담이 큰 단지 표시" 기준(data-src/listup-conditions.yaml 조건 `fee_level`의 `threshold`)', '');
  L.push('| 후보 | 값(원/㎡·월) |', '|---|---:|');
  L.push(`| p75 | ${fmt(d.q[3] ?? null)} |`, `| p90 | ${fmt(d.q[4] ?? null)} |`, `| 강남구 중앙값의 1.3배 | ${fmt(p50 === null ? null : p50 * 1.3)} |`);
  if (!d.n) L.push('', '지금은 값이 있는 단지가 0곳이라 후보 값을 낼 수 없다(자료를 받은 뒤 `npm run build:kapt-fees` → `npm run build:complex-facts` → 이 보고서).');
  return `${L.join('\n')}\n`;
}

function main(): void {
  const master = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as ComplexMasterFile;
  const dir = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts');
  const rows: FeeRow[] = master.complexes
    .filter((c) => c.type === 'apt' && c.kapt_code && !c.retired)
    .map((c) => {
      const f = JSON.parse(fs.readFileSync(path.join(dir, `${c.url_id}.json`), 'utf8')) as ComplexFactsFile;
      return { cx_id: c.cx_id, name: c.name, approved_year: c.approved_year, households: c.households, facts: Object.fromEntries(f.facts.filter((x) => x.id.startsWith('fee.')).map((x) => [x.id, x])) };
    });
  fs.writeFileSync(FEE_REPORT(ROOT), feeReport(rows));
  console.log(`report:fees: 대상 ${rows.length}곳 → docs/data/FEE_DISTRIBUTION.md`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) main();
