/**
 * P12 B-2·B-3 전월세 기준치·동네 전월세 범위 문구(순수 함수). 데이터는 rent-ranges.json(시점 보정 없음).
 * 판단 문구(적당·싸다·비싸다 등)를 쓰지 않는다. 숫자·건수·기준만.
 */
import { DEPOSIT_BINS, type RentRangeRow, type RentRangesFile } from '../data/rentRanges';
import {
  AREA_BANDS,
  OFFICETEL_BANDS,
  anyBandLabel,
  type AreaBand,
  type AssetType,
  type OfficetelBand,
} from '../engine/areaBand';
import { REGIONS, labelOf } from '../config/options';
import { formatManShort } from './money';
import { withJosa } from './josa';

export const RANGE_BASIS_TEXT = '최근 12개월 신규 계약 실거래 기준(시점 보정 없음)';
/** P13 E: S01 기준치 상자 기준 문구 끝(국토교통부 전월세 자료 전체라 단지 목록에 없는 단지 거래도 들어간다) */
export const RANGE_ALL_TRADES_NOTE = '(단지 목록에 없는 거래 포함)';
export const RANGE_MIDDLE_NOTE = '‘보통’은 가운데 50% 거래 범위예요';
export const RANGE_THIN_TEXT = '자료 적음';
export const ASSET_LABEL: Record<AssetType, string> = {
  apartment: '아파트',
  officetel: '오피스텔',
};
/** 평형대를 고르지 않았을 때 기준 */
export const BASELINE_DEFAULT_BAND: { apartment: AreaBand; officetel: OfficetelBand } = {
  apartment: '30',
  officetel: 'O2',
};

export function noDataSggText(name: string): string {
  return `${withJosa(name, '은/는')} 아직 자료가 없어요(지금은 강남구만 있어요).`;
}

const short = (man: number) => formatManShort(man);
const bare = (man: number) => short(man).replace(/ 원$/, '');
/** 8억 5천만~15억 원 */
export function rangeText(lo: number, hi: number): string {
  return `${bare(lo)}~${short(hi)}`;
}
const n = (x: number) => `${x.toLocaleString('ko-KR')}건`;

export function bandsOf(asset: AssetType): readonly string[] {
  return asset === 'officetel' ? OFFICETEL_BANDS : AREA_BANDS;
}

export function findRange(
  file: RentRangesFile | null,
  q: { sggCode: string; bjd: string | null; asset: AssetType; band: string },
): RentRangeRow | null {
  return (
    file?.rows.find(
      (r) =>
        r.sgg_code === q.sggCode &&
        r.bjd_code === q.bjd &&
        r.asset_type === q.asset &&
        r.band === q.band,
    ) ?? null
  );
}

/** "강남구 아파트 30평대 전세 중앙값 11억 원 (보통 8억 5천만~15억 원, 1,626건)" */
export function jeonseLine(r: RentRangeRow, place: string): string {
  const head = `${place} ${ASSET_LABEL[r.asset_type]} ${anyBandLabel(r.band as never)} 전세`;
  const d = r.jeonse.deposit;
  if (d.median === null || d.p25 === null || d.p75 === null)
    return `${head}: 거래가 적어 값을 보여 주지 않아요(${n(r.jeonse.n)})`;
  return `${head} 중앙값 ${short(d.median)} (보통 ${rangeText(d.p25, d.p75)}, ${n(r.jeonse.n)})`;
}

/** "강남구 아파트 30평대 월세 보증금 중앙값 5억 원, 월세 중앙값 280만 원 (월세는 보통 160만~410만 원, 1,799건)" */
export function wolseLine(r: RentRangeRow, place: string): string {
  const head = `${place} ${ASSET_LABEL[r.asset_type]} ${anyBandLabel(r.band as never)} 월세`;
  const d = r.wolse.deposit;
  const m = r.wolse.rent;
  if (d.median === null || m.median === null || m.p25 === null || m.p75 === null)
    return `${head}: 거래가 적어 값을 보여 주지 않아요(${n(r.wolse.n)})`;
  return `${head} 보증금 중앙값 ${short(d.median)}, 월세 중앙값 ${short(m.median)} (월세는 보통 ${rangeText(m.p25, m.p75)}, ${n(r.wolse.n)})`;
}

export type BaselineLine =
  | { kind: 'line'; sggCode: string; asset: AssetType; text: string }
  | { kind: 'no_data'; sggCode: string; text: string };

/**
 * S01 전월세 기준치 상자 줄: 희망 자치구마다(여러 개면 한 줄씩), 고른 유형마다.
 * 자료가 없는 자치구는 강남구 값으로 대신하지 않고 "자료가 없어요" 한 줄.
 */
export function baselineLines(args: {
  file: RentRangesFile | null;
  regions: readonly string[];
  assetTypes: readonly AssetType[];
  use: 'jeonse' | 'wolse';
  bands: { apartment: AreaBand; officetel: OfficetelBand };
}): BaselineLine[] {
  const regions = args.regions.length ? args.regions : [];
  const out: BaselineLine[] = [];
  for (const code of regions) {
    const name = labelOf(REGIONS, code) ?? code;
    const has = args.file?.rows.some((r) => r.sgg_code === code) ?? false;
    if (!has) {
      out.push({ kind: 'no_data', sggCode: code, text: noDataSggText(name) });
      continue;
    }
    for (const asset of args.assetTypes) {
      const r = findRange(args.file, {
        sggCode: code,
        bjd: null,
        asset,
        band: args.bands[asset],
      });
      if (!r) continue;
      out.push({
        kind: 'line',
        sggCode: code,
        asset,
        text: args.use === 'jeonse' ? jeonseLine(r, name) : wolseLine(r, name),
      });
    }
  }
  return out;
}

/** 표 칸: 중앙값과 보통 범위(5건 미만이면 null → "자료 적음") */
export function quartileCell(q: {
  p25: number | null;
  median: number | null;
  p75: number | null;
}): { median: string; range: string } | null {
  if (q.median === null || q.p25 === null || q.p75 === null) return null;
  return { median: short(q.median), range: rangeText(q.p25, q.p75) };
}

export function depositBinLabel(id: string): string {
  return DEPOSIT_BINS.find((b) => b.id === id)?.label ?? id;
}

/** 한 동(또는 자치구 합계)의 유형별 평형대 행 */
export function dongRangeRows(
  file: RentRangesFile | null,
  bjd: string | null,
  asset: AssetType,
  sggCode = '11680',
): RentRangeRow[] {
  return bandsOf(asset)
    .map((band) => findRange(file, { sggCode, bjd, asset, band }))
    .filter((r): r is RentRangeRow => r !== null);
}
