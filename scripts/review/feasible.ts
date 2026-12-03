/**
 * P20 B `npm run review:feasible` — 시나리오 1 입력으로 S09(최대 매입가)·S12 기준(같은 엔진 assetRows)의 "조건 맞음"(가격·교육 모두 만족) 단지를 동별로 센다.
 * 결과: 화면 출력 + docs/review/FEASIBLE.md. 시나리오 1 즐겨찾기 1번(조건 안 단지)은 pickFeasibleFavorite 규칙으로 고른다(src/dev/presets.ts와 테스트가 확인).
 * 입력값은 바꾸지 않는다. 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Product, RatesFile, Rule } from '../../src/data/types';
import type { ComplexesFile } from '../../src/data/gangnam';
import type { EstimatesFile, IndexFile } from '../../src/data/estimates';
import type { RentCompareFile } from '../../src/data/rentCompare';
import type { GosiFile } from '../../src/data/gosi';
import type { ComplexEducationFile } from '../../src/data/education';
import type { IndicesFile } from '../../src/data/indices';
import { computeFunding } from '../../src/lib/fundingModel';
import { buildRegionsInput, maxPurchasePrice } from '../../src/lib/regionsModel';
import { assetRows } from '../../src/engine/regions';
import { todayKst } from '../../src/data/format';
import { formatMan } from '../../src/lib/money';
import { presetById, type PresetState } from '../../src/dev/presets';
import type { Favorite } from '../../src/store/favorites';
import type { OfficetelsFile } from '../../src/data/gangnam';
import type { OfficetelComplexesFile } from '../../src/data/officetel';
import type { PnuOverridesFile } from '../../src/data/loadGangnam';
import type { OriginApt } from '../../src/features/map/joinComplexes';
import { mergeBrokers, type Broker, type BrokerDetailsFile, type BrokersFile } from '../../src/data/brokers';
import { favoritePlaces } from '../../src/lib/contactPlaces';
import { brokersNear, type NearBroker } from '../../src/engine/brokersNear';

const ROOT = process.cwd();
const read = <T>(...p: string[]) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', ...p), 'utf8')) as T;

export interface FeasibleComplex {
  complex_id: string;
  name: string;
  bjd_code: string;
  dong_name: string;
  grade: string | null;
  mid_man: number;
  trade_count_36m: number;
}

/** 시나리오 입력으로 조건 맞는 단지(평형대는 시나리오 S12 평형대) */
export function feasibleComplexes(sections: PresetState['sections']): { maxPriceMan: number | null; band: string; list: FeasibleComplex[] } {
  const rules = read<{ rules: Rule[] }>('rules.json').rules;
  const rates = read<RatesFile>('rates.json');
  const products = [...read<{ products: Product[] }>('products', 'mortgage.json').products, ...read<{ products: Product[] }>('products', 'credit.json').products];
  const asOf = todayKst();
  const m = computeFunding(sections, { rules, asOf, rates, products });
  const complexes = read<ComplexesFile>('gangnam', 'complexes.json');
  const input = buildRegionsInput({
    sections,
    model: m,
    ctx: { rules, asOf, rates, indices: read<IndicesFile>('indices.json') },
    complexes,
    estimates: read<EstimatesFile>('gangnam', 'estimates.json'),
    rents: read<RentCompareFile>('gangnam', 'rent-compare.json'),
    index: read<IndexFile>('gangnam', 'index.json'),
    gosi: read<GosiFile>('gangnam', 'gosi.json'),
    today: asOf,
    education: read<ComplexEducationFile>('gangnam', 'complex-education.json'),
  });
  const cx = new Map(complexes.complexes.map((c) => [c.complex_id, c]));
  const list = assetRows(input)
    .filter((r) => r.matches === true)
    .map((r) => {
      const c = cx.get(r.complex_id)!;
      return {
        complex_id: r.complex_id,
        name: c.name,
        bjd_code: c.bjd_code,
        dong_name: c.dong_name,
        grade: r.row.grade ?? null,
        mid_man: r.row.mid_man!,
        trade_count_36m: c.trade_count_36m ?? 0,
      };
    })
    .sort((a, b) => a.dong_name.localeCompare(b.dong_name) || a.name.localeCompare(b.name));
  return { maxPriceMan: maxPurchasePrice(sections, m), band: input.band, list };
}

/**
 * 시나리오 1 즐겨찾기 1번 고르는 규칙(입력은 바꾸지 않는다):
 *  1단계(명세): 대치동(1168010600)·도곡동(1168011800)의 조건 맞는 단지 중 추정 등급 A, 그중 최근 36개월 매매 건수(trade_count_36m)가 가장 많은 단지.
 *  2단계(1단계가 없을 때, P20 결정): 같은 두 동에서 등급을 가장 높은 것(A > B > C)으로 낮추고, 그중 매매 건수 최다.
 *  같으면 이름순 앞. 두 단계 모두 없으면 null(보고만).
 */
export const FEASIBLE_DONGS = ['1168010600', '1168011800'] as const;
const GRADE_ORDER: Record<string, number> = { A: 0, B: 1, C: 2 };
export function pickFeasibleFavorite(list: readonly FeasibleComplex[]): { pick: FeasibleComplex; step: 1 | 2 } | null {
  const inDongs = list.filter((c) => (FEASIBLE_DONGS as readonly string[]).includes(c.bjd_code));
  const byTrades = (a: FeasibleComplex, b: FeasibleComplex) => b.trade_count_36m - a.trade_count_36m || a.name.localeCompare(b.name);
  const a = inDongs.filter((c) => c.grade === 'A').sort(byTrades)[0];
  if (a) return { pick: a, step: 1 };
  const best = inDongs
    .filter((c) => c.grade !== null)
    .sort((x, y) => (GRADE_ORDER[x.grade!] ?? 9) - (GRADE_ORDER[y.grade!] ?? 9) || byTrades(x, y))[0];
  return best ? { pick: best, step: 2 } : null;
}

/**
 * P23 D3-(b): 영현님 결정으로 시나리오 1 즐겨찾기 1번은 강남자곡힐스테이트아파트로 **교체**했다(규칙 pickFeasibleFavorite는 그대로 두고 결과만 보고).
 * 프리셋(src/dev/presets.ts)과 테스트(tests/p20.test.ts)가 이 id를 쓴다. 지금 자료로는 bestOverall(참고 후보)과 같은 단지다.
 */
export const D3_FAVORITE_ID = 'kapt:A10027985';

/** 즐겨찾기 장소 기준 S15 기본 정렬("단지 안 먼저, 그다음 이름순")의 첫 사무소. 프리셋 사무소를 고르는 규칙(P23 D3). */
export function firstNearBroker(f: Favorite): NearBroker<Broker> | null {
  const complexes = read<ComplexesFile>('gangnam', 'complexes.json');
  const origin = read<{ features: { properties: OriginApt }[] }>('map', 'layers', 'apartments.geojson').features.map((x) => x.properties);
  const dongNames = new Map(complexes.complexes.map((c) => [c.bjd_code, c.dong_name]));
  const place = favoritePlaces({
    favorites: [f],
    origin,
    complexes,
    oComplexes: f.kind === 'officetel' ? read<OfficetelComplexesFile>('gangnam', 'officetels-complexes.json') : null,
    oBuildings: f.kind === 'officetel' ? read<OfficetelsFile>('gangnam', 'officetels.json') : null,
    overrides: read<PnuOverridesFile>('gangnam', 'complex-pnu-overrides.json').overrides,
    dongNames,
  })[0];
  if (!place) return null;
  const brokers = mergeBrokers(read<BrokersFile>('gangnam', 'brokers.json').brokers, read<BrokerDetailsFile>('gangnam', 'brokers-detail.json'));
  return brokersNear(place, brokers).items[0] ?? null;
}

/** 전체 동에서 등급·매매 건수가 가장 좋은 단지(보고용 후보) */
export function bestOverall(list: readonly FeasibleComplex[]): FeasibleComplex | null {
  return (
    [...list].sort(
      (x, y) => (GRADE_ORDER[x.grade ?? ''] ?? 9) - (GRADE_ORDER[y.grade ?? ''] ?? 9) || y.trade_count_36m - x.trade_count_36m || x.name.localeCompare(y.name),
    )[0] ?? null
  );
}

function main(): void {
  const s = presetById('baseline').build().sections;
  const r = feasibleComplexes(s);
  const byDong = new Map<string, FeasibleComplex[]>();
  for (const c of r.list) byDong.set(c.dong_name, [...(byDong.get(c.dong_name) ?? []), c]);
  const picked = pickFeasibleFavorite(r.list);
  const pick = picked?.pick ?? null;
  const other = bestOverall(r.list);
  const d3 = r.list.find((c) => c.complex_id === D3_FAVORITE_ID) ?? null;
  const L = [
    '# 시나리오 1 조건 안 단지 (FEASIBLE)',
    '',
    `\`npm run review:feasible\`가 만든다. 입력(현금 8억·처분 자산 4억·연소득 1억·시세 16억, 실거주·아파트·${r.band}평대)으로 S09 최대 매입가`,
    `${r.maxPriceMan === null ? '(계산 안 됨)' : formatMan(r.maxPriceMan)} 이하인 추정 중심 단지(교육 조건 없음 = 가격 조건만)를 S12와 같은 엔진(assetRows)으로 셌다.`,
    '',
    '| 동 | 조건 안 단지 수 | 단지(이름순, 등급·추정 중심·36개월 매매 건수) |',
    '| --- | ---: | --- |',
    ...[...byDong].map(([d, cs]) => `| ${d} | ${cs.length} | ${cs.map((c) => `${c.name}(${c.grade ?? '-'}·${formatMan(c.mid_man)}·${c.trade_count_36m}건)`).join(', ')} |`),
    '',
    `합계 ${r.list.length}곳.`,
    '',
    `- 1단계(대치동·도곡동, 등급 A, 매매 건수 최다): ${picked?.step === 1 ? `**${pick!.name}**` : '해당 없음(두 동에 등급 A인 조건 안 단지가 없음)'}`,
    `- 2단계(같은 두 동, 가장 높은 등급, 매매 건수 최다): ${picked?.step === 2 ? `**${pick!.name}**(${pick!.dong_name}, 등급 ${pick!.grade}, ${pick!.complex_id}, ${pick!.trade_count_36m}건)` : picked ? '(1단계에서 정함)' : '해당 없음'}`,
    `- 참고 후보(동 제한 없이 등급·매매 건수가 가장 좋은 단지): ${other ? `${other.name}(${other.dong_name}, 등급 ${other.grade}, ${other.trade_count_36m}건)` : '없음'}`,
    `- **시나리오 1 즐겨찾기 1번(P23 결정 D3-b, 교체)**: ${d3 ? `**${d3.name}**(${d3.dong_name}, 등급 ${d3.grade}, ${d3.complex_id}, ${d3.trade_count_36m}건)` : `${D3_FAVORITE_ID}가 조건 안 목록에 없음 — 다시 정해야 함`}. 위 1·2단계 규칙 결과는 참고로만 남긴다.`,
    '- 입력(현금·처분 자산·연소득·시세)은 바꾸지 않았다.',
    '',
  ];
  fs.mkdirSync(path.join(ROOT, 'docs', 'review'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'docs', 'review', 'FEASIBLE.md'), L.join('\n'), 'utf8');
  console.log(L.join('\n'));
}

if (process.argv[1] && /feasible\.ts$/.test(process.argv[1])) main();
