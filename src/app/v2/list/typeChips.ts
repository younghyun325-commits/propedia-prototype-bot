/**
 * DS10 S9(D537) 목록 위 "살펴볼 유형" 칩 — 지금 목록에서 그 유형만 보이게 좁힌다(보기 거르기 — 맞춤 판정·순서·n/m은 그대로).
 * v5.2 P55 유형 칩(토지거래허가구역 밖·정비구역 안·오피스텔) + 지시의 신축·대단지·역 가까움. 판정 자료는 단지 마스터 줄 그대로:
 *  - 토지거래허가구역 밖 = regulation_ids에 서울 아파트 토지거래허가(land-permit-seoul-apt)가 없음
 *  - 정비구역 안 = redev_badge(이 단지가 정비사업 구역 안 — DS5-4) 있음
 *  - 신축 = 사용승인일 + 5년 ≥ 오늘(P47 PREF_JUDGE_PARAMS.new_5y, 날짜 없으면 아님)
 *  - 대단지 = 세대수 ≥ 1,000(P47 large_complex) · 역 가까움 = 가장 가까운 역 직선 500m 이내(역 칩 기본값)
 * 여러 칩을 고르면 모두 맞는 단지(그리고). 칩 값은 주소 `types=`(보기 설정 — 조건·돈 아님).
 */
import type { MasterRow } from '../../../data/complexMaster';
import { PREF_JUDGE_PARAMS } from '../../../engine/preferenceJudge';
import { STATION_DEFAULT_M } from '../../../config/station';

export const TYPE_CHIPS = ['outside_permit', 'in_redev', 'officetel', 'new_built', 'large', 'station'] as const;
export type TypeChip = (typeof TYPE_CHIPS)[number];
export const TYPES_PARAM = 'types';
const LAND_PERMIT = 'land-permit-seoul-apt';

/** 순수: 단지 한 곳이 그 유형인가(자료가 없으면 아님) */
export function isType(row: MasterRow | undefined, chip: TypeChip, today: string): boolean {
  if (!row) return false;
  const s = row.summary as unknown as Record<string, unknown> & { station?: { dist_m?: number } | null };
  switch (chip) {
    case 'outside_permit':
      return !((s.regulation_ids as readonly string[] | undefined) ?? []).includes(LAND_PERMIT);
    case 'in_redev':
      return !!s.redev_badge;
    case 'officetel':
      return row.type === 'officetel';
    case 'new_built': {
      const d = row.approved_date;
      if (!d) return false;
      const y = Number(d.slice(0, 4)) + PREF_JUDGE_PARAMS.new_5y;
      return `${y}${d.slice(4)}` >= today;
    }
    case 'large':
      return typeof row.households === 'number' && row.households >= PREF_JUDGE_PARAMS.large_complex;
    case 'station':
      return typeof s.station?.dist_m === 'number' && s.station.dist_m <= STATION_DEFAULT_M;
  }
}

/** 순수: 주소 값 → 칩 목록(모르는 값은 버림) */
export function parseTypes(raw: string | null): TypeChip[] {
  return (raw ?? '').split(',').filter((x): x is TypeChip => (TYPE_CHIPS as readonly string[]).includes(x));
}

/** 순수: 고른 칩에 모두 맞는 것만(고른 칩이 없으면 그대로) */
export function filterByTypes<T extends { cx_id: string }>(items: readonly T[], rows: ReadonlyMap<string, MasterRow>, chips: readonly TypeChip[], today: string): T[] {
  if (chips.length === 0) return [...items];
  return items.filter((it) => chips.every((c) => isType(rows.get(it.cx_id), c, today)));
}

/** 순수: 칩마다 지금 목록에서 맞는 수(다른 칩 고름과 상관없이 — 칩 옆 "n곳", 순위가 아님) */
export function typeCounts(items: readonly { cx_id: string }[], rows: ReadonlyMap<string, MasterRow>, today: string): Record<TypeChip, number> {
  const out = Object.fromEntries(TYPE_CHIPS.map((c) => [c, 0])) as Record<TypeChip, number>;
  for (const it of items) for (const c of TYPE_CHIPS) if (isType(rows.get(it.cx_id), c, today)) out[c]++;
  return out;
}

/** 경매 안내 카드 — 법원경매정보 첫 화면 주소만(목록·검색 주소를 만들지 않음, P55 D188) */
export const COURT_AUCTION_URL = 'https://www.courtauction.go.kr/';
