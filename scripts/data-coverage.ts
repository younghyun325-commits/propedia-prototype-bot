/**
 * A17a `npm run data:coverage` → docs/review/DATA_COVERAGE.md(생성 파일). 네트워크 없음, 실행 시각 없음(같은 자료면 같은 글).
 * 리스트가 단지 가격을 아는지는 평형대마다 `priceBasis`(src/engine/listup/priceBasis.ts)와 같은 규칙:
 *  ① 추정 범위(estimate) → ② 최근 24개월 같은 평형대 매매 3건 이상(trades) → ③ 모름. 오늘 = 리스트 검사 기준일 REVIEW_TODAY.
 * "가격 근거"는 단지의 평형대 중 하나라도 ①·②면 그것, 아니면 공시가격 중앙값만 / 전월세 기록만 / 없음으로 나눈다(공시가격·전월세는 리스트 가격에 쓰지 않음 — 보고만).
 * 이미 가진 자료 중 **연결이 안 돼서 빠진 매매**를 찾는다: (a) 마스터에 없는 단지 id에 붙은 매매 (b) 가격 모름 단지와 같은 법정동·번지에 매매가 있는 다른 단지.
 * 확실한 연결(같은 번지 + 이름 정규화 같음 + 후보 하나)만 바꿀 대상이고, 나머지는 후보로만 적는다. 가격을 추정해서 채우지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { MasterRow } from '../src/data/complexMaster';
import { priceBasis } from '../src/engine/listup/priceBasis';
import { REVIEW_TODAY } from './listup/presets';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const COVERAGE_FILE = path.join(ROOT, 'docs', 'review', 'DATA_COVERAGE.md');

export type Evidence = 'estimate' | 'trades' | 'pubprice_only' | 'rent_only' | 'none';
export const EVIDENCE_LABEL: Record<Evidence, string> = {
  estimate: '추정 범위(평형대 하나 이상)',
  trades: '최근 24개월 매매 3건 이상(추정 없음)',
  pubprice_only: '공시가격 중앙값만(리스트 가격엔 안 씀)',
  rent_only: '전월세 기록만(매매 0건)',
  none: '아무 가격 자료 없음',
};
export const PRICE_KNOWN: Evidence[] = ['estimate', 'trades'];

export interface SaleRow {
  key: string; // 단지 id(아파트) 또는 법정동:번지(오피스텔)
  bjdJibun: string;
  name: string;
  date: string;
}

/** 순수: 단지 하나의 가격 근거 */
export function evidenceOf(cx: MasterRow, today: string, rentKeys: Set<string>): Evidence {
  const bands = new Set([...Object.keys(cx.summary.est ?? {}), ...Object.keys(cx.summary.trades_36m ?? {})]);
  const kinds = [...bands].map((b) => priceBasis(cx, b, today).kind);
  if (kinds.includes('estimate')) return 'estimate';
  if (kinds.includes('trades')) return 'trades';
  if (cx.summary.pubprice_median_main != null) return 'pubprice_only';
  const hasRent = rentKeys.has(cx.cx_id) || cx.trade_keys.bjd_jibun.some((k) => rentKeys.has(k)) || cx.trade_keys.apt_seqs.some((s) => rentKeys.has(`aptseq:${s}`));
  return hasRent ? 'rent_only' : 'none';
}

/** 순수: 이름 정규화(공백·괄호 속·아파트·단지 글자 지움) */
export const normName = (s: string) => s.replace(/\(.*?\)/g, '').replace(/아파트|단지|\s+/g, '').toLowerCase();

const bucket = (n: number | null, edges: number[], labels: string[]) => {
  if (n == null) return '모름';
  const i = edges.findIndex((e) => n < e);
  return labels[i === -1 ? labels.length - 1 : i]!;
};
const HH = { edges: [100, 300, 1000], labels: ['100세대 미만', '100~299세대', '300~999세대', '1000세대 이상'] };
const YR = { edges: [1990, 2000, 2010, 2020], labels: ['1990년 전', '1990년대', '2000년대', '2010년대', '2020년 이후'] };

export interface Coverage {
  byType: Record<string, Record<Evidence, number>>;
  unknown: MasterRow[];
  traits: { households: Record<string, number>; approved: Record<string, number>; dong: Record<string, number>; source: Record<string, number> };
  orphanSales: { key: string; name: string; count: number; last: string }[];
  sameLot: { cx: MasterRow; others: { cx_id: string; name: string; sales: number }[]; safe: boolean }[];
  /** 가격 확인 불가 단지 중 자기 매매(36개월, 해제 제외) 건수 구간 */
  unknownSales: Record<'0건' | '1~2건' | '3건 이상', number>;
}

/** 순수: 단지의 매매 건수(아파트는 단지 id, 오피스텔은 법정동·번지) */
export function salesOf(cx: MasterRow, salesBy: Map<string, number>): number {
  if (cx.type === 'officetel') return cx.trade_keys.bjd_jibun.reduce((n, k) => n + (salesBy.get(k) ?? 0), 0);
  return salesBy.get(cx.cx_id) ?? 0;
}

/** 순수: 집계 */
export function computeCoverage(rows: MasterRow[], sales: SaleRow[], rentKeys: Set<string>, today: string): Coverage {
  const byType: Coverage['byType'] = {};
  const unknown: MasterRow[] = [];
  for (const r of rows) {
    const ev = evidenceOf(r, today, rentKeys);
    const t = (byType[r.type] ??= { estimate: 0, trades: 0, pubprice_only: 0, rent_only: 0, none: 0 });
    t[ev] += 1;
    if (!PRICE_KNOWN.includes(ev)) unknown.push(r);
  }
  const inc = (o: Record<string, number>, k: string) => void (o[k] = (o[k] ?? 0) + 1);
  const traits: Coverage['traits'] = { households: {}, approved: {}, dong: {}, source: {} };
  for (const r of unknown) {
    inc(traits.households, bucket(r.households, HH.edges, HH.labels));
    inc(traits.approved, bucket(r.approved_year, YR.edges, YR.labels));
    inc(traits.dong, r.dong_name);
    inc(traits.source, r.type === 'officetel' ? '오피스텔' : r.cx_id.startsWith('kapt:') ? 'K-apt 단지' : '실거래만 있는 단지(aptseq)');
  }
  // (a) 마스터에 없는 단지에 붙은 매매(아파트만 — 오피스텔은 번지로 묶음)
  const ids = new Set(rows.map((r) => r.cx_id));
  const orphanMap = new Map<string, SaleRow[]>();
  for (const s of sales) if (!s.key.includes(':') || s.key.startsWith('kapt:') || s.key.startsWith('aptseq:')) if (!ids.has(s.key) && (s.key.startsWith('kapt:') || s.key.startsWith('aptseq:'))) orphanMap.set(s.key, [...(orphanMap.get(s.key) ?? []), s]);
  const orphanSales = [...orphanMap].map(([key, v]) => ({ key, name: v[0]!.name, count: v.length, last: v.map((x) => x.date).sort().at(-1)! })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  // (b) 같은 법정동·번지에 매매가 있는 다른 단지
  const salesBy = new Map<string, number>();
  for (const s of sales) salesBy.set(s.key, (salesBy.get(s.key) ?? 0) + 1);
  const byLot = new Map<string, MasterRow[]>();
  for (const r of rows) for (const k of r.trade_keys.bjd_jibun) byLot.set(k, [...(byLot.get(k) ?? []), r]);
  const sameLot: Coverage['sameLot'] = [];
  for (const u of unknown) {
    const others = new Map<string, { cx_id: string; name: string; sales: number }>();
    for (const k of u.trade_keys.bjd_jibun) for (const o of byLot.get(k) ?? []) if (o.cx_id !== u.cx_id && o.type === u.type && (salesBy.get(o.cx_id) ?? 0) > 0) others.set(o.cx_id, { cx_id: o.cx_id, name: o.name, sales: salesBy.get(o.cx_id) ?? 0 });
    if (!others.size) continue;
    const list = [...others.values()].sort((a, b) => a.cx_id.localeCompare(b.cx_id));
    // 확실한 연결: 후보 하나 + 이름 정규화가 같음(그 번지를 쓰는 가격 모름 단지도 이것 하나)
    const lotPeers = new Set(u.trade_keys.bjd_jibun.flatMap((k) => (byLot.get(k) ?? []).filter((x) => x.cx_id !== u.cx_id && unknown.includes(x)).map((x) => x.cx_id)));
    const safe = list.length === 1 && normName(list[0]!.name) === normName(u.name) && lotPeers.size === 0;
    sameLot.push({ cx: u, others: list, safe });
  }
  const unknownSales: Coverage['unknownSales'] = { '0건': 0, '1~2건': 0, '3건 이상': 0 };
  for (const u of unknown) {
    const n = salesOf(u, salesBy);
    unknownSales[n === 0 ? '0건' : n < 3 ? '1~2건' : '3건 이상'] += 1;
  }
  return { byType, unknown, traits, orphanSales, sameLot, unknownSales };
}

const TYPE_LABEL: Record<string, string> = { apt: '아파트', officetel: '오피스텔' };

export function coverageMarkdown(c: Coverage, today: string): string {
  const zeroSale = c.unknownSales['0건'];
  const L: string[] = [
    '# 가격 자료 빈칸 (생성 파일 — `npm run data:coverage`, 손으로 고치지 않음)',
    '',
    `기준일 ${today}(리스트 검사 기준일과 같음). 가격 규칙은 리스트와 같다: 평형대마다 ① 추정 범위 → ② 최근 24개월 같은 평형대 매매 3건 이상의 중앙값 → ③ 확인 불가.`,
    '공시가격·전월세는 리스트 가격에 쓰지 않는다(보고만). **가격을 추정해서 채우지 않는다**(주변 평균 등 없음).',
    '',
    '## 1. 유형별 가격 근거',
    '',
    `| 유형 | 단지 | ${(Object.keys(EVIDENCE_LABEL) as Evidence[]).map((e) => EVIDENCE_LABEL[e]).join(' | ')} | 가격 확인 불가 합 |`,
    `|---|---:|${'---:|'.repeat(Object.keys(EVIDENCE_LABEL).length)}---:|`,
  ];
  let all = 0;
  let unk = 0;
  for (const [t, m] of Object.entries(c.byType)) {
    const n = Object.values(m).reduce((a, b) => a + b, 0);
    const u = n - m.estimate - m.trades;
    all += n;
    unk += u;
    L.push(`| ${TYPE_LABEL[t] ?? t} | ${n} | ${(Object.keys(EVIDENCE_LABEL) as Evidence[]).map((e) => m[e]).join(' | ')} | ${u} |`);
  }
  L.push(`| 합 | ${all} | | | | | | ${unk} |`);
  const tbl = (title: string, o: Record<string, number>, order?: string[]) => {
    L.push('', `### ${title}`, '', '| 구간 | 가격 확인 불가 단지 |', '|---|---:|');
    const keys = order ? order.filter((k) => o[k]) : Object.keys(o).sort((a, b) => o[b]! - o[a]! || a.localeCompare(b));
    for (const k of keys) L.push(`| ${k} | ${o[k]} |`);
  };
  L.push('', '## 2. 가격 확인 불가 단지의 공통점');
  tbl('출처', c.traits.source);
  tbl('세대수', c.traits.households, [...HH.labels, '모름']);
  tbl('사용승인 연도', c.traits.approved, [...YR.labels, '모름']);
  tbl('법정동', c.traits.dong);
  L.push(
    '',
    '## 3. 이미 가진 자료로 채울 수 있는가',
    '',
    `- 가격 확인 불가 단지 ${unk}곳의 자기 매매(36개월, 해제 제외): 0건 ${c.unknownSales['0건']}곳 · 1~2건 ${c.unknownSales['1~2건']}곳 · 3건 이상 ${c.unknownSales['3건 이상']}곳.`,
    '  - 0건: 실거래만 있는 단지(aptseq)는 국토교통부 **전월세** 자료에서만 생긴 단지가 많고, 오피스텔·K-apt도 기간 안 매매가 없다 — 이미 가진 자료로는 채울 것이 없다.',
    '  - 1~2건: 매매가 있으나 추정 범위(같은 단지 3건 이상 등)·24개월 3건 기준에 못 미친다 — 기준을 낮추는 것은 추정 규칙 변경이라 하지 않음(가격을 지어내지 않음).',
    '  - 3건 이상: 매매는 있으나 평형대마다 나뉘어 한 평형대에 3건이 안 되거나 24개월 밖이다(같은 이유로 그대로).',
    `- 연결 규칙을 바꿔 채울 수 있는 것은 "매매가 다른 단지 id에 붙어 있는" 경우뿐이다. 확실한 연결 기준 = 같은 법정동·번지 + 이름 정규화가 같음 + 후보 하나(그 번지에 가격 확인 불가 단지도 하나).`,
    '',
    '### (a) 마스터에 없는 단지에 붙은 매매',
    '',
  );
  if (!c.orphanSales.length) L.push('- 없음');
  else {
    L.push('| 단지 id | 이름 | 매매 | 마지막 계약 | 까닭 |', '|---|---|---:|---|---|');
    for (const o of c.orphanSales) L.push(`| ${o.key} | ${o.name} | ${o.count} | ${o.last} | K-apt 분류 '기타'(도시형 생활주택·분류 빈 값)라 P5.2부터 단지 범위에서 뺌 — 연결 문제가 아니라 범위 결정 |`);
  }
  L.push('', '### (b) 같은 번지에 매매가 있는 다른 단지(가격 확인 불가 단지 기준)', '');
  if (!c.sameLot.length) L.push('- 없음');
  else {
    L.push('| 가격 확인 불가 단지 | 같은 번지의 매매 있는 단지 | 판정 |', '|---|---|---|');
    for (const s of c.sameLot)
      L.push(`| ${s.cx.name} (${s.cx.cx_id}) | ${s.others.map((o) => `${o.name} (${o.cx_id}, 매매 ${o.sales})`).join(' · ')} | ${s.safe ? '확실한 연결' : '후보만(이름이 다르거나 후보·같은 번지 단지가 여럿)'} |`);
  }
  const safe = c.sameLot.filter((s) => s.safe).length;
  L.push(
    '',
    `→ 확실한 연결 **${safe}곳**. ${safe ? '' : '이번에 바꾼 연결 없음(가격 확인 불가 단지 수 그대로).'}`,
    '',
    '## 4. 새로 받으면 채울 수 있는 자료(호출하지 않음 — 이름과 추정만)',
    '',
    `- 국토교통부 아파트 매매 실거래(지금 쓰는 같은 API) **기간 늘리기**(36개월 → 60개월 이상): 매매 0건인 가격 확인 불가 단지 ${zeroSale}곳 중 일부에 오래된 매매가 있을 수 있다. 몇 곳인지는 받아 보기 전에는 모름(상한 ${zeroSale}곳, 강남구 1년치 = 12번 호출 · 전월세 포함이면 약 36번). 다만 리스트 가격은 최근 24개월 매매만 쓰므로 **오래된 매매로는 리스트 가격이 채워지지 않는다**(추정 범위 계산 규칙을 바꿔야 함 — 결정 필요).`,
    '- 국토교통부 연립다세대 매매 실거래: 이 서비스의 단지(아파트·오피스텔) 범위 밖이라 해당 없음.',
    '',
  );
  return L.join('\n');
}

function readJson<T>(p: string): T {
  return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;
}

function main() {
  const master = readJson<{ complexes: MasterRow[] }>('public/data/gangnam/complex-master.json').complexes;
  type Rec = { complex_id?: string; apt_name?: string; building_name?: string; name?: string; bjd_code: string; jibun: string; contract_date: string; cancelled?: boolean };
  const aptSales = readJson<{ records: Rec[] }>('data-src/derived/trades-matched.json').records;
  const offSales = readJson<{ records: Rec[] }>('data-src/derived/officetel-trades-matched.json').records;
  const aptRents = readJson<{ records: Rec[] }>('data-src/derived/rents-matched.json').records;
  const offRents = readJson<{ records: Rec[] }>('data-src/derived/officetel-rents-matched.json').records;
  const sales: SaleRow[] = [
    ...aptSales.filter((r) => !r.cancelled).map((r) => ({ key: r.complex_id ?? `${r.bjd_code}:${r.jibun}`, bjdJibun: `${r.bjd_code}:${r.jibun}`, name: r.apt_name ?? '', date: r.contract_date })),
    ...offSales.filter((r) => !r.cancelled).map((r) => ({ key: `${r.bjd_code}:${r.jibun}`, bjdJibun: `${r.bjd_code}:${r.jibun}`, name: r.building_name ?? '', date: r.contract_date })),
  ];
  const rentKeys = new Set<string>([...aptRents.map((r) => r.complex_id ?? `${r.bjd_code}:${r.jibun}`), ...offRents.map((r) => `${r.bjd_code}:${r.jibun}`)]);
  const c = computeCoverage(master, sales, rentKeys, REVIEW_TODAY);
  fs.writeFileSync(COVERAGE_FILE, coverageMarkdown(c, REVIEW_TODAY));
  const unk = c.unknown.length;
  console.log(`data:coverage → docs/review/DATA_COVERAGE.md · 가격 확인 불가 ${unk}곳(아파트 ${c.unknown.filter((r) => r.type === 'apt').length} · 오피스텔 ${c.unknown.filter((r) => r.type === 'officetel').length}) · 확실한 연결 ${c.sameLot.filter((s) => s.safe).length}곳`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
