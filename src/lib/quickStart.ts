/**
 * P31 F 질문 3개로 시작(D15 (a): ① 활용 방식 ② 집 종류·평형대 ③ 보유 자산(합계)).
 * - 보유 자산 구간 경계는 rules.yaml 규칙 값(비율 ×100·만 원 ÷10,000 포함)과 겹치지 않게 1·7·10·20·35억으로 정했다
 *   (tests/p31-quick3가 lib/glossaryCheck ruleNumberSet으로 검사, 예외 목록에 넣지 않음).
 * - 구간을 고르면 계산에는 구간 아래쪽 값(source user_stated, 점선). 직접 입력은 user_edited.
 * - 답하지 않은 질문은 기본값(default)으로 둔다.
 * - "대출도 같이 볼까요?" 예 → 칩 "대출: 아직 안 넣음 [넣기]"(계산은 대출 없이), 아니오 → 대출 없이.
 */
import type { Change } from '../engine/conditions/types';
import type { AnalysisSections } from '../store/analysis';
import type { AreaBand, OfficetelBand } from '../engine/areaBand';

export interface AssetRange {
  id: string;
  /** 아래쪽 값(만 원) — 계산에 쓴다 */
  lowMan: number;
  /** 위쪽 값(만 원). 없으면 "이상" */
  highMan: number | null;
}

const EOK = 10000;
export const ASSET_RANGES: readonly AssetRange[] = [
  { id: 'r1', lowMan: 1 * EOK, highMan: 7 * EOK },
  { id: 'r2', lowMan: 7 * EOK, highMan: 10 * EOK },
  { id: 'r3', lowMan: 10 * EOK, highMan: 20 * EOK },
  { id: 'r4', lowMan: 20 * EOK, highMan: 35 * EOK },
  { id: 'r5', lowMan: 35 * EOK, highMan: null },
];

const eok = (man: number) => `${man / EOK}억`;
export function assetRangeLabel(r: AssetRange): string {
  return r.highMan === null ? `${eok(r.lowMan)} 이상` : `${eok(r.lowMan)}~${eok(r.highMan)}`;
}

export const QUICK3_RANGE_BASIS = '질문 3개에서 고른 구간의 아래쪽 값';

export interface Quick3Answers {
  use?: 'live' | 'jeonse' | 'wolse';
  assetTypes?: ('apartment' | 'officetel')[];
  aptBands?: AreaBand[];
  offiBands?: OfficetelBand[];
  /** 구간 id 또는 직접 입력(만 원) */
  assets?: { rangeId: string } | { manualMan: number };
  /** 대출도 같이 볼까요? */
  loanWanted?: boolean;
}

/** 답 → 조건 변경(via quick3). 답하지 않은 질문은 넣지 않는다(기본값 그대로) */
export function quick3Changes(a: Quick3Answers): Change[] {
  const out: Change[] = [];
  if (a.use) out.push({ key: 'listing.use', value: a.use, source: 'user_edited' });
  if (a.assetTypes?.length) out.push({ key: 'listing.assetTypes', value: a.assetTypes, source: 'user_edited' });
  if (a.aptBands?.length) out.push({ key: 'regions.band', value: a.aptBands, source: 'user_edited' });
  if (a.offiBands?.length) out.push({ key: 'regions.officetelBand', value: a.offiBands, source: 'user_edited' });
  if (a.assets && 'rangeId' in a.assets) {
    const r = ASSET_RANGES.find((x) => x.id === (a.assets as { rangeId: string }).rangeId);
    if (r) out.push({ key: 'funding.totalAssetsMan', value: r.lowMan, source: 'user_stated', basis: QUICK3_RANGE_BASIS });
  } else if (a.assets && 'manualMan' in a.assets)
    out.push({ key: 'funding.totalAssetsMan', value: a.assets.manualMan, source: 'user_edited' });
  // 대출: 질문 3개만으로는 소득(DSR)이 없어 먼저 대출 없이 본다. "예"면 칩에 "아직 안 넣음 [넣기]"
  if (a.loanWanted !== undefined) out.push({ key: 'funding.loanChoice', value: 'none', source: 'user_edited' });
  return out;
}

/**
 * 질문 3개로 들어오면 S01을 완료로 본다(필수값: 평형 기준·평형대). 고른 아파트 평형대 첫 값을 S01 평형으로 둔다(대출 칩 넣기 전 계산은 대출 없이).
 */
export function quick3Sections(s: AnalysisSections, a: Quick3Answers): AnalysisSections {
  const band = a.aptBands?.[0];
  return {
    ...s,
    conditions: {
      ...s.conditions,
      sizeMode: s.conditions.sizeMode ?? 'size',
      ...(band ? { sizeBand: band } : s.conditions.sizeBand ? {} : { sizeBand: '30' as const }),
      regions: s.conditions.regions?.length ? s.conditions.regions : ['11680'],
    },
  };
}

/** 확인 화면 경로(S01 안 단계, 지연 로드) */
export const QUICK3_PATH = '/analyze/conditions/quick';
export const QUICK3_FLOW_NOTE = '질문 3개로 시작했어요 — 자세한 자금 조달은 언제든 넣을 수 있어요';
