/**
 * DS14-C `npm run build:estimates-recent` — 최근 3개월 거래가 없는 단지·평형의 추정가(D634~D639). 네트워크 없음, 실행 시각 없음.
 * (P6 `build:estimates`는 다른 추정(추정 시세)이라 이름을 나눔 — D637.)
 * 입력(모두 저장소 파일): 단지 마스터 · 단지 사실 파일(trade.<평형대>.points_36m — 해제 이미 뺌, 직거래 표시) · P6 지수 index.json
 *   · 공시가격 중위값(칩 = complex-pubprice-trend.json 가장 최근 해, 평형대 = data-src/derived/pubprice.json) · data/rules/estimate.yaml.
 *   호별 공시가격 원본(git 밖)은 읽지 않는다 — 그 원본으로 만든 중위값 파일만(Vercel 등 원본 없는 곳에서도 같은 결과).
 * 출력: public/data/gangnam/complex-estimate.json(사이드바 — 칩별 추정가·범위·방법·경고, 없으면 까닭)
 *       public/data/gangnam/complex-estimate-card.json(목록 카드 — 평형대별 추정가 숫자 하나)
 *       docs/pricing/BACKTEST.md(되돌려 맞추기 — `--check`면 쓰지 않고 기준만 봄)
 * `--check`: 되돌려 맞추기 오차 중위값이 10%를 넘거나 결과 파일이 지금 계산과 다르면 실패(verify).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import type { ComplexMasterFile } from '../../src/data/complexMaster';
import { bandOfM2, TRADE_BANDS } from '../../src/app/v2/list/tradeModel';
import type { PubTrendFile } from '../../src/app/v2/list/pubModel';
import type { EstCardFile, EstFile, EstEntry } from '../../src/app/v2/list/estModel';
import { backtest, estimateGroup, hasRecent, summarizeBacktest, ymOf, ymText, type BacktestSummary, type ComplexIn, type EstimateParams, type IndexFn, type Pt } from './compute';

export const BACKTEST_MAX_MEDIAN_ERR = 0.1;
const OUT = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'complex-estimate.json');
const OUT_CARD = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'complex-estimate-card.json');
const OUT_BT = (root: string) => path.join(root, 'docs', 'pricing', 'BACKTEST.md');

const readJson = <T>(root: string, rel: string): T => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')) as T;

export function loadParams(root: string): { P: EstimateParams; rules: { constants: Record<string, { value: number; status: string }> } } {
  const y = YAML.parse(fs.readFileSync(path.join(root, 'data', 'rules', 'estimate.yaml'), 'utf8')) as { constants: Record<string, { value: number; status: string }>; methods?: Record<string, { use: boolean }> };
  // M5는 현실화율 상수에 기댐 — 그 상수가 확인 전이면 켤 수 없음(C0-5)
  if (y.methods?.M5?.use && y.constants.realization_apt_2026?.status === 'unverified') throw new Error('estimate.yaml M5는 현실화율이 확인 전이라 켤 수 없어요');
  if (y.methods?.M6?.use) throw new Error('estimate.yaml M6은 아직 계산 코드가 없어요(R-ONE 키 없음)');
  const c = (k: string): number => {
    const e = y.constants[k];
    if (!e || typeof e.value !== 'number') throw new Error(`estimate.yaml ${k} 없음`);
    if (e.status === 'unverified') throw new Error(`estimate.yaml ${k}는 확인 전이라 쓸 수 없어요`);
    return e.value;
  };
  return {
    P: { lambda: c('lambda'), recentMonths: c('recent_months'), pastMonths: c('past_months'), minMethods: c('min_methods'), warnSpread: c('warn_spread'), dropSpread: c('drop_spread'), m4MinNeighbors: c('m4_min_neighbors'), roundMan: c('round_man') },
    rules: y,
  };
}

type Grouping = 'chip' | 'pyeong';

/** 자료 읽기 → 단지마다 두 묶음(칩 · 평형대) */
export function loadInputs(root: string) {
  const master = readJson<ComplexMasterFile>(root, 'public/data/gangnam/complex-master.json');
  const index = readJson<{ months: { month: string; smoothed: number }[]; officetel?: { months: { month: string; smoothed: number }[] } }>(root, 'public/data/gangnam/index.json');
  const trend = readJson<PubTrendFile>(root, 'public/data/gangnam/complex-pubprice-trend.json');
  const pyeongPub = readJson<{ complexes: Record<string, Record<string, { median_won: number | null }>>; base_year: number }>(root, 'data-src/derived/pubprice.json');
  const idxMap = (ms: { month: string; smoothed: number }[] | undefined) => new Map((ms ?? []).map((m) => [ymOf(m.month), m.smoothed]));
  const aptIdx = idxMap(index.months);
  const offIdx = idxMap(index.officetel?.months);
  const idxOf = (type: 'apt' | 'officetel'): IndexFn => (ym) => (type === 'apt' ? aptIdx : offIdx).get(ym) ?? null;
  const lastY = trend.years.length - 1;
  const by: Record<Grouping, ComplexIn[]> = { chip: [], pyeong: [] };
  for (const c of master.complexes) {
    if (c.retired) continue;
    const file = path.join(root, 'public', 'data', 'gangnam', 'complex-facts', `${c.url_id}.json`);
    if (!fs.existsSync(file)) continue;
    const facts = JSON.parse(fs.readFileSync(file, 'utf8')) as { facts: { id: string; value: unknown }[] };
    const chip = new Map<string, Pt[]>();
    const pyeong = new Map<string, Pt[]>();
    for (const f of facts.facts) {
      const m = f.id.match(/^trade\.([^.]+)\.points_36m$/);
      if (!m || !Array.isArray(f.value)) continue;
      for (const r of f.value as [string, number, number, number | null, number][]) {
        const t: Pt = { ym: ymOf(r[0]), p: r[1], m2: r[2], direct: r[4] === 1 };
        const ck = bandOfM2(t.m2);
        chip.set(ck, [...(chip.get(ck) ?? []), t]);
        pyeong.set(m[1]!, [...(pyeong.get(m[1]!) ?? []), t]);
      }
    }
    const type = c.type === 'officetel' ? 'officetel' : 'apt';
    // 공시가격(아파트만) — 칩: 추이 파일의 가장 최근 해(지은 해 앞선 해는 이미 뺌), 평형대: 2026 중위값(지은 해가 그 해보다 늦으면 뺌 — 같은 필지 옛 건물)
    const chipPub = new Map<string, number>();
    for (const b of TRADE_BANDS) {
      const v = trend.complexes[c.cx_id]?.[b.key]?.[lastY];
      if (type === 'apt' && v) chipPub.set(b.key, v / 10000);
    }
    const pyPub = new Map<string, number>();
    if (type === 'apt' && !(c.approved_year && c.approved_year > pyeongPub.base_year))
      for (const [k, v] of Object.entries(pyeongPub.complexes[c.cx_id] ?? {})) if (v.median_won) pyPub.set(k, v.median_won / 10000);
    by.chip.push({ cx: c.cx_id, type, bjd: c.bjd_code, groups: chip, pub: chipPub });
    by.pyeong.push({ cx: c.cx_id, type, bjd: c.bjd_code, groups: pyeong, pub: pyPub });
  }
  const asOf = { apt: ymOf(`${master.data_as_of.trades}`), officetel: ymOf(`${master.data_as_of.officetel_trades ?? master.data_as_of.trades}`) };
  return { master, by, idxOf, asOf, trendLast: trend.years[lastY]! };
}

const METHOD_NAME = { M1: '과거 거래 한 건(시점 맞춤)', M2: '과거 거래 여러 건(최근 것 무겁게)', M3: '같은 단지 다른 평형 비율', M4: '같은 동 공시가격 배율' } as const;

export function buildAll(root: string) {
  const { P } = loadParams(root);
  const { by, idxOf, asOf, trendLast } = loadInputs(root);
  const bt: Record<'apt' | 'officetel', BacktestSummary> = {
    apt: summarizeBacktest(backtest(by.chip.filter((c) => c.type === 'apt'), asOf.apt, idxOf('apt'), P)),
    officetel: summarizeBacktest(backtest(by.chip.filter((c) => c.type === 'officetel'), asOf.officetel, idxOf('officetel'), P)),
  };
  // D639 종류마다 되돌려 맞추기 기준(오차율 중위값 10% 이하)을 넘은 종류만 켠다 — 넘으면 그 종류는 결과 파일에 넣지 않음(숫자는 BACKTEST.md에)
  const enabled = { apt: bt.apt.medianErr !== null && bt.apt.medianErr <= BACKTEST_MAX_MEDIAN_ERR, officetel: bt.officetel.medianErr !== null && bt.officetel.medianErr <= BACKTEST_MAX_MEDIAN_ERR };
  const run = (g: Grouping) => {
    const out: Record<string, Record<string, EstEntry>> = {};
    const reasons = { ok: 0, few: 0, spread: 0 };
    for (const type of ['apt', 'officetel'] as const) {
      if (!enabled[type]) continue;
      const all = by[g].filter((c) => c.type === type);
      for (const c of all) {
        // 대상 = 거래(36개월) 또는 공시가격이 있는 묶음 중 최근 3개월 거래가 없는 묶음
        const bands = new Set([...c.groups.keys(), ...c.pub.keys()]);
        for (const b of bands) {
          if (hasRecent(c.groups.get(b), asOf[type], P)) continue;
          const r = estimateGroup(c, b, all, asOf[type], idxOf(type), P);
          (out[c.cx] ??= {})[b] = r.ok ? { v: r.v, lo: r.lo, hi: r.hi, warn: r.warn, m: r.methods.map((m) => ({ id: m.id, v: m.v, n: m.n })) } : { none: r.reason };
          reasons[r.ok ? 'ok' : r.reason] += 1;
        }
      }
    }
    return { out, reasons };
  };
  const chip = run('chip');
  const py = run('pyeong');
  const sortObj = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
  const file: EstFile = {
    version: 1,
    unit: '만원',
    as_of: { apt: ymText(asOf.apt), officetel: ymText(asOf.officetel) },
    basis: { index: 'P6 자체 지수(index.json smoothed)', pub_year: trendLast, recent_months: P.recentMonths },
    enabled,
    method_names: METHOD_NAME,
    counts: chip.reasons,
    complexes: sortObj(chip.out),
  };
  const card: EstCardFile = {
    version: 1,
    unit: '만원',
    complexes: sortObj(
      Object.fromEntries(
        Object.entries(py.out)
          .map(([cx, bands]) => [cx, Object.fromEntries(Object.entries(bands).flatMap(([b, e]) => ('v' in e ? [[b, e.v]] : [])))] as const)
          .filter(([, b]) => Object.keys(b).length > 0),
      ),
    ),
  };
  return { file, card, bt, cardReasons: py.reasons, P, enabled };
}

const pct = (x: number | null) => (x === null ? '—' : `${(x * 100).toFixed(1)}%`);
export function backtestMarkdown(bt: Record<'apt' | 'officetel', BacktestSummary>, P: EstimateParams, enabled: Record<'apt' | 'officetel', boolean>): string {
  const row = (k: string, s: BacktestSummary) =>
    `| ${k} | ${s.groups} | ${s.estimated} | ${pct(s.medianErr)} | ${pct(s.within10)} | ${pct(s.warnShare)} | ${s.noEstimate.few} · ${s.noEstimate.spread} |`;
  const meth = (k: string, s: BacktestSummary) =>
    (['M1', 'M2', 'M3', 'M4'] as const).map((id) => `| ${k} | ${id} | ${s.byMethod[id]?.n ?? 0} | ${pct(s.byMethod[id]?.medianErr ?? null)} |`).join('\n');
  return [
    '# 추정가 되돌려 맞추기 (DS14-C C3)',
    '',
    '`npm run build:estimates-recent`가 쓴 표예요(손으로 고치지 않음). 실행 시각은 적지 않아요 — 같은 자료면 같은 표.',
    '',
    `최근 ${P.recentMonths}개월(자료 기준 달 포함) 거래가 있는 단지·평형(칩)에서 그 거래를 숨기고(과거 ${P.recentMonths}개월~${P.pastMonths}개월 전 거래·다른 평형·이웃 단지만 씀) 추정해,`,
    '숨긴 거래의 중위 거래가와 비교해요. 운영 추정과 같은 함수예요. 해제·직거래는 입력과 비교 모두에서 뺐어요.',
    '',
    `기준: 오차율 중위값 ${pct(BACKTEST_MAX_MEDIAN_ERR)} 이하 — 종류마다 따로 보고, 넘는 종류는 화면에 켜지 않아요. 아파트가 넘으면 아무것도 켜지 않고 verify가 실패해요(D639).`,
    '',
    `켠 종류: 아파트 ${enabled.apt ? '켬' : '끔(기준 넘음)'} · 오피스텔 ${enabled.officetel ? '켬' : '끔(기준 넘음)'}`,
    '',
    '| 종류 | 대상(칩) | 추정함 | 오차율 중위값 | 오차 10% 안 | 차이 경고(10%↑) | 추정 없음(방법 부족 · 차이 큼) |',
    '|---|---:|---:|---:|---:|---:|---|',
    row('아파트', bt.apt),
    row('오피스텔', bt.officetel),
    '',
    '방법별(그 방법 값 하나만으로 본 오차 — 방법이 계산된 묶음만):',
    '',
    '| 종류 | 방법 | 묶음 수 | 오차율 중위값 |',
    '|---|---|---:|---:|',
    meth('아파트', bt.apt),
    meth('오피스텔', bt.officetel),
    '',
  ].join('\n');
}

function main(): void {
  const check = process.argv.includes('--check');
  const { file, card, bt, cardReasons, P, enabled } = buildAll(ROOT);
  const text = `${JSON.stringify(file)}\n`;
  const cardText = `${JSON.stringify(card)}\n`;
  const md = backtestMarkdown(bt, P, enabled);
  // 아파트(대상 대부분)가 기준을 넘으면 아무것도 켜지 않고 실패. 오피스텔만 넘으면 오피스텔만 끔(D639)
  const over = !enabled.apt;
  console.log(`켠 종류: 아파트 ${enabled.apt ? '켬' : '끔'} · 오피스텔 ${enabled.officetel ? '켬' : '끔'}`);
  console.log(`build:estimates-recent: 칩 추정 ${file.counts.ok} · 방법 부족 ${file.counts.few} · 차이 큼 ${file.counts.spread} | 카드(평형대) 추정 ${cardReasons.ok}`);
  console.log(`되돌려 맞추기 아파트 ${pct(bt.apt.medianErr)}(${bt.apt.estimated}/${bt.apt.groups}) · 오피스텔 ${pct(bt.officetel.medianErr)}(${bt.officetel.estimated}/${bt.officetel.groups})`);
  if (check) {
    const same = fs.existsSync(OUT(ROOT)) && fs.readFileSync(OUT(ROOT), 'utf8') === text && fs.existsSync(OUT_CARD(ROOT)) && fs.readFileSync(OUT_CARD(ROOT), 'utf8') === cardText && fs.existsSync(OUT_BT(ROOT)) && fs.readFileSync(OUT_BT(ROOT), 'utf8') === md;
    if (!same) console.error('build:estimates-recent --check: 결과 파일이 지금 계산과 달라요 — npm run build:estimates-recent');
    if (over) console.error(`build:estimates-recent --check: 되돌려 맞추기 오차율 중위값이 ${pct(BACKTEST_MAX_MEDIAN_ERR)}를 넘어요`);
    if (!same || over) process.exit(1);
    return;
  }
  fs.mkdirSync(path.dirname(OUT_BT(ROOT)), { recursive: true });
  fs.writeFileSync(OUT_BT(ROOT), md);
  if (over) {
    console.error(`되돌려 맞추기 오차율 중위값이 ${pct(BACKTEST_MAX_MEDIAN_ERR)}를 넘어 결과 파일을 쓰지 않았어요(docs/pricing/BACKTEST.md만).`);
    process.exit(1);
  }
  fs.writeFileSync(OUT(ROOT), text);
  fs.writeFileSync(OUT_CARD(ROOT), cardText);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) main();
