/**
 * P12 B-1 동네 전월세 범위 계산. 순수 함수(scripts/build-rent-ranges.ts가 부른다).
 *   - 최근 12개월(데이터 마지막 달 포함), 신규 계약만(계약구분 '신규'). 갱신·빈 값은 빼고 건수만 센다.
 *   - 자치구 × 법정동 × 유형 × 평형대(아파트 areaBand, 오피스텔 officetelBand) + 자치구 합계 행(bjd_code null).
 *   - 전세 = 월세 0원, 월세 = 월세 > 0. 분위는 stats.ts quantile(type 7). 시점 보정은 하지 않는다.
 *   - 칸마다 거래가 min_n(5) 미만이면 값 null, 건수만 남긴다.
 *   - 월세 보증금 구간: 아래 경계 포함·위 경계 미포함(1,000만 원은 1천만~5천만 구간).
 */
import { areaBand, officetelBand, AREA_BANDS, OFFICETEL_BANDS } from '../../src/engine/areaBand';
import { addMonths } from '../../src/engine/estimate';
import { quantile } from '../../src/engine/stats';
import {
  DEPOSIT_BINS,
  type DepositBinId,
  type Quartiles,
  type RentRangeRow,
} from '../../src/data/rentRanges';

export const RANGE_PARAMS = { recent_months: 12, min_n: 5 } as const;

export interface RangeRecord {
  property_type: 'apt' | 'officetel';
  sgg_cd: string;
  bjd_code: string;
  dong_name: string;
  area_m2: number;
  deposit_man: number;
  monthly_man: number;
  contract_date: string;
  contract_kind?: string | null;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

export function quartiles(xs: readonly number[], minN: number = RANGE_PARAMS.min_n): Quartiles {
  if (xs.length < minN) return { p25: null, median: null, p75: null };
  return {
    p25: r1(quantile(xs, 0.25)),
    median: r1(quantile(xs, 0.5)),
    p75: r1(quantile(xs, 0.75)),
  };
}

/** 월세 보증금 → 구간 id */
export function depositBin(depositMan: number): DepositBinId {
  for (const b of DEPOSIT_BINS) if (b.to === null || depositMan < b.to) return b.id;
  return 'gte30000';
}

function cell(
  sgg: { code: string; name: string },
  dong: { code: string; name: string } | null,
  asset: 'apartment' | 'officetel',
  band: string,
  recs: readonly RangeRecord[],
  minN: number,
): RentRangeRow {
  const jeonse = recs.filter((r) => r.monthly_man === 0).map((r) => r.deposit_man);
  const wolse = recs.filter((r) => r.monthly_man > 0);
  return {
    sgg_code: sgg.code,
    sgg_name: sgg.name,
    bjd_code: dong?.code ?? null,
    dong_name: dong?.name ?? null,
    asset_type: asset,
    band: band as RentRangeRow['band'],
    jeonse: { n: jeonse.length, deposit: quartiles(jeonse, minN) },
    wolse: {
      n: wolse.length,
      deposit: quartiles(
        wolse.map((w) => w.deposit_man),
        minN,
      ),
      rent: quartiles(
        wolse.map((w) => w.monthly_man),
        minN,
      ),
      by_deposit: DEPOSIT_BINS.map((b) => {
        const xs = wolse
          .filter((w) => depositBin(w.deposit_man) === b.id)
          .map((w) => w.monthly_man);
        return { bin: b.id, n: xs.length, rent_median: quartiles(xs, minN).median };
      }),
    },
  };
}

export interface RangeBuild {
  period: { from: string; to: string };
  base_date: string;
  rows: RentRangeRow[];
  counts: {
    used: number;
    renewal_excluded: number;
    kind_unknown_excluded: number;
    outside_sgg: number;
  };
}

/**
 * records: 아파트·오피스텔 전월세 실거래(해제 제외 후). dongs: 자치구의 법정동 목록(코드 순서대로 행을 만든다).
 * 거래가 없는 칸도 행을 만든다(건수 0, 값 null).
 */
export function buildRentRanges(
  records: readonly RangeRecord[],
  sgg: { code: string; name: string },
  dongs: readonly { code: string; name: string }[],
  minN: number = RANGE_PARAMS.min_n,
): RangeBuild {
  const dates = records.map((r) => r.contract_date).sort();
  const lastDate = dates.at(-1) ?? '1970-01-01';
  const to = lastDate.slice(0, 7);
  const from = addMonths(to, -(RANGE_PARAMS.recent_months - 1));
  let renewal = 0;
  let unknown = 0;
  let outside = 0;
  const known = new Set(dongs.map((d) => d.code));
  const used: RangeRecord[] = [];
  for (const r of records) {
    if (r.contract_date.slice(0, 7) < from) continue;
    if (r.sgg_cd !== sgg.code || !known.has(r.bjd_code)) {
      outside++;
      continue;
    }
    if (r.contract_kind === '신규') used.push(r);
    else if (r.contract_kind === '갱신') renewal++;
    else unknown++;
  }
  const bandOf = (r: RangeRecord) =>
    r.property_type === 'officetel' ? officetelBand(r.area_m2) : areaBand(r.area_m2);
  const assetOf = (r: RangeRecord) => (r.property_type === 'officetel' ? 'officetel' : 'apartment');
  const types = [
    { asset: 'apartment' as const, bands: AREA_BANDS as readonly string[] },
    { asset: 'officetel' as const, bands: OFFICETEL_BANDS as readonly string[] },
  ];
  const rows: RentRangeRow[] = [];
  for (const t of types) {
    const ofType = used.filter((r) => assetOf(r) === t.asset);
    for (const band of t.bands) {
      const inBand = ofType.filter((r) => bandOf(r) === band);
      rows.push(cell(sgg, null, t.asset, band, inBand, minN));
      for (const d of dongs)
        rows.push(
          cell(
            sgg,
            d,
            t.asset,
            band,
            inBand.filter((r) => r.bjd_code === d.code),
            minN,
          ),
        );
    }
  }
  return {
    period: { from, to },
    base_date: lastDate,
    rows,
    counts: {
      used: used.length,
      renewal_excluded: renewal,
      kind_unknown_excluded: unknown,
      outside_sgg: outside,
    },
  };
}
