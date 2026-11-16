/**
 * P18 C-3 단지(또는 필지) ↔ 중개사무소 묶음. 순수 함수(React·fetch·Date 없음).
 *
 * 묶음
 *   1. 단지 안(in_complex): 사무소 PNU가 단지 PNU 목록(이 앱 대표 PNU + 연결된 원본 지도 단지의 신고 지번 PNU)에 있음
 *   2. 같은 법정동(same_dong): 나머지 중 bjd_code가 같은 곳
 *   3. 인접 동(adjacent): 사용자가 켰을 때만. 경계가 닿는 동(bjd-adjacency.json, 빌드 때 계산)
 * 거리: 단지 위치와 사무소 좌표가 둘 다 있으면 직선거리(m, 정수). 하나라도 없으면 null.
 * 정렬은 하나만 쓰고 이름을 화면에 적는다: 기본 "단지 안 먼저, 그다음 이름순" / "거리순"(거리 없는 곳은 뒤, 같은 거리는 이름순).
 * 사무소에 점수·평점·순위를 매기지 않는다(결과에 score·rank 키 없음).
 */
import { distanceMInt } from './geoDistance';

export interface BrokerLike {
  id: string;
  name: string;
  bjd_code: string;
  pnu: string | null;
  lon: number | null;
  lat: number | null;
}

export interface BrokerPlace {
  bjd_code: string;
  /** 단지(필지) PNU 목록. 비어 있으면 '단지 안' 판정 없음 */
  pnus: readonly string[];
  lon: number | null;
  lat: number | null;
}

export type BrokerGroup = 'in_complex' | 'same_dong' | 'adjacent';
export type BrokerSort = 'in_complex_first' | 'distance';

export const BROKER_SORT_LABEL: Record<BrokerSort, string> = {
  in_complex_first: '단지 안 먼저, 그다음 이름순',
  distance: '거리순(직선거리, 거리 모르는 곳은 뒤)',
};
export const BROKER_GROUP_LABEL: Record<BrokerGroup, string> = {
  in_complex: '단지 안',
  same_dong: '같은 동',
  adjacent: '인접 동',
};

export interface NearBroker<B extends BrokerLike = BrokerLike> {
  broker: B;
  group: BrokerGroup;
  dist_m: number | null;
}

export interface BrokersNearResult<B extends BrokerLike = BrokerLike> {
  items: NearBroker<B>[];
  counts: Record<BrokerGroup, number>;
  /** 거리가 있는 사무소가 하나라도 있으면 '거리순'을 고를 수 있다 */
  distanceAvailable: boolean;
}

const byName = (a: { broker: BrokerLike }, b: { broker: BrokerLike }) =>
  a.broker.name.localeCompare(b.broker.name, 'ko') || a.broker.id.localeCompare(b.broker.id);
const GROUP_ORDER: Record<BrokerGroup, number> = { in_complex: 0, same_dong: 1, adjacent: 2 };

export function sortNearBrokers<B extends BrokerLike>(
  list: readonly NearBroker<B>[],
  sort: BrokerSort,
): NearBroker<B>[] {
  const out = [...list];
  if (sort === 'distance') {
    out.sort((a, b) => {
      if (a.dist_m === null && b.dist_m === null) return byName(a, b);
      if (a.dist_m === null) return 1;
      if (b.dist_m === null) return -1;
      return a.dist_m - b.dist_m || byName(a, b);
    });
  } else {
    out.sort((a, b) => GROUP_ORDER[a.group] - GROUP_ORDER[b.group] || byName(a, b));
  }
  return out;
}

export function brokersNear<B extends BrokerLike>(
  place: BrokerPlace,
  brokers: readonly B[],
  opts: {
    includeAdjacent?: boolean;
    adjacency?: Readonly<Record<string, readonly string[]>>;
    sort?: BrokerSort;
  } = {},
): BrokersNearResult<B> {
  const pnus = new Set(place.pnus);
  const adj = new Set(opts.includeAdjacent ? (opts.adjacency?.[place.bjd_code] ?? []) : []);
  const items: NearBroker<B>[] = [];
  for (const b of brokers) {
    let group: BrokerGroup | null = null;
    if (b.pnu && pnus.has(b.pnu)) group = 'in_complex';
    else if (b.bjd_code === place.bjd_code) group = 'same_dong';
    else if (adj.has(b.bjd_code)) group = 'adjacent';
    if (!group) continue;
    const dist_m =
      place.lon !== null && place.lat !== null && b.lon !== null && b.lat !== null
        ? distanceMInt(place.lon, place.lat, b.lon, b.lat)
        : null;
    items.push({ broker: b, group, dist_m });
  }
  const counts: Record<BrokerGroup, number> = { in_complex: 0, same_dong: 0, adjacent: 0 };
  for (const it of items) counts[it.group]++;
  return {
    items: sortNearBrokers(items, opts.sort ?? 'in_complex_first'),
    counts,
    distanceAvailable: items.some((i) => i.dist_m !== null),
  };
}
