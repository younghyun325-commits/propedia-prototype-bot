/**
 * DS5-5 A(D503) 새 상세 "근처 중개사무소" 순수 규칙.
 *  - 고르는 범위는 기존 그대로(engine/brokersNear — 단지 안 · 같은 법정동 · 맞닿은 동, bjd-adjacency.json).
 *  - 정렬은 **가까운 순 하나**(직선거리, 같으면 이름 가나다). 거리를 모르는 사무소는 넣지 않는다(순서를 정할 수 없어서).
 *  - 줄에 담는 값 = 사무소 이름 · 직선거리 · 전화(원문) · tel 링크뿐. 대표자명은 자료(brokers.json)에도 없고 여기서도 만들지 않는다(D7).
 *  - 특정 사무소를 앞세우는 표시·추천 문구 없음.
 */
import { brokersNear, type BrokerLike } from '../../../engine/brokersNear';
import { telHref } from '../../../data/brokerPhone';

/** 펼친 뒤 보이는 최대 줄 수(처음 4줄, 나머지는 `자세히 ⌄`) */
export const BROKER_BOX_MAX = 10;
export const BROKER_BOX_FIRST = 4;

export interface BrokerBoxRow {
  id: string;
  name: string;
  /** 단지 점 → 사무소 점 직선거리(m, 반올림) */
  m: number;
  phone: string | null;
  tel: string | null;
}

export interface BrokerBoxPlace {
  bjd_code: string;
  pnu_list: readonly string[];
  center: { lat: number; lng: number } | null | undefined;
}

export function brokerBoxRows(
  row: BrokerBoxPlace,
  brokers: readonly (BrokerLike & { id: string; name: string; phone: string | null })[],
  adjacency: Readonly<Record<string, readonly string[]>>,
): BrokerBoxRow[] {
  if (!row.center) return [];
  const r = brokersNear(
    { bjd_code: row.bjd_code, pnus: [...row.pnu_list], lon: row.center.lng, lat: row.center.lat },
    brokers,
    { includeAdjacent: true, adjacency, sort: 'distance' },
  );
  return r.items
    .filter((x) => x.dist_m !== null)
    .slice(0, BROKER_BOX_MAX)
    .map(({ broker: b, dist_m }) => ({ id: b.id, name: b.name, m: dist_m!, phone: b.phone, tel: telHref(b.phone) }));
}
