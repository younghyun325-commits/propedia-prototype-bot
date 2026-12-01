/**
 * A09a-1 E 확인 요청 통화 대상 중개사무소 고르기(단지당 최대 4곳). 순수 함수 — 서버(A08 뒤)가 같은 함수로 다시 고른다.
 * 단계·거리는 기존 engine/brokersNear와 같은 함수(단지 안 → 같은 법정동 → 인접 동(bjd-adjacency.json), 직선거리 distanceMInt) —
 * 상세 화면 '주변 중개사무소'와 같은 묶음·같은 거리. 고른 순서 = 단계 순, 같은 단계 안에서는 단지 대표점까지 직선거리 가까운 순
 * (거리 모르는 곳은 뒤, 같으면 이름 가나다 — 기존 sortNearBrokers 'distance'와 같은 비교).
 * 빼는 곳: 영업 중이 아님 · 업무정지(자료에 상태 칸이 있을 때) · 수신 거부(optOut) · 오늘 1회 이상 또는 이번 주 3회 이상(전체 사용자 합산, callCounts).
 * 결과에 대표자명 칸이 없다(D7). 사용자가 사무소를 고르지 않는다 — 화면은 이름·법정동만 보여 준다.
 */
import { brokersNear, sortNearBrokers, type BrokerGroup, type NearBroker } from '../brokersNear';

/** 기존 brokers.json 행(+ 상세 파일을 합쳤다면 상태). 대표자 칸은 받더라도 결과에 옮기지 않는다 */
export interface BrokerRow {
  id: string;
  name: string;
  bjd_code: string;
  pnu: string | null;
  lon: number | null;
  lat: number | null;
  /** brokers-detail.json 상태(없으면 빌드에서 이미 영업 중만 남긴 것으로 본다) */
  status?: string;
}

export interface CheckComplexPlace {
  bjd_code: string;
  pnu_list: readonly string[];
  center: { lat: number; lng: number } | null;
}

export type AdjacencyMap = Readonly<Record<string, readonly string[]>>;
export type SkipReason = 'not_open' | 'suspended' | 'opt_out' | 'called_today' | 'called_week';

export interface SelectedBroker {
  reg_no: string;
  name: string;
  bjd_code: string;
  stage: BrokerGroup;
  dist_m: number | null;
}

/** 하루·주 상한(CLAUDE.md 새 원칙 5 — 중개사무소당 하루 1회·주 3회, 전체 사용자 합산) */
export const CALL_LIMIT = { perDay: 1, perWeek: 3 } as const;
export const SELECT_MAX = 4;

const STAGE_ORDER: Record<BrokerGroup, number> = { in_complex: 0, same_dong: 1, adjacent: 2 };

export function skipReasonOf(
  b: BrokerRow,
  optOut: ReadonlySet<string>,
  callCounts: ReadonlyMap<string, { today: number; week: number }>,
): SkipReason | null {
  const st = (b.status ?? '영업중').trim();
  if (/정지/.test(st)) return 'suspended';
  if (st !== '영업중') return 'not_open';
  if (optOut.has(b.id)) return 'opt_out';
  const c = callCounts.get(b.id);
  if (c && c.today >= CALL_LIMIT.perDay) return 'called_today';
  if (c && c.week >= CALL_LIMIT.perWeek) return 'called_week';
  return null;
}

export function selectForCheck(input: {
  cx: CheckComplexPlace;
  brokers: readonly BrokerRow[];
  adjacency: AdjacencyMap;
  optOut: ReadonlySet<string>;
  callCounts: ReadonlyMap<string, { today: number; week: number }>;
  max?: number;
}): { selected: SelectedBroker[]; skipped: { reg_no: string; reason: SkipReason }[] } {
  const max = input.max ?? SELECT_MAX;
  const near = brokersNear(
    { bjd_code: input.cx.bjd_code, pnus: input.cx.pnu_list, lon: input.cx.center?.lng ?? null, lat: input.cx.center?.lat ?? null },
    input.brokers,
    { includeAdjacent: true, adjacency: input.adjacency, sort: 'distance' },
  );
  // 'distance' 정렬(기존 비교) 위에 단계 순서만 얹는다(안정 정렬 — 같은 단계 안의 거리 순서는 그대로)
  const ordered: NearBroker<BrokerRow>[] = sortNearBrokers(near.items, 'distance')
    .map((it, i) => ({ it, i }))
    .sort((a, b) => STAGE_ORDER[a.it.group] - STAGE_ORDER[b.it.group] || a.i - b.i)
    .map((x) => x.it);
  const selected: SelectedBroker[] = [];
  const skipped: { reg_no: string; reason: SkipReason }[] = [];
  for (const it of ordered) {
    if (selected.length >= max) break;
    const why = skipReasonOf(it.broker, input.optOut, input.callCounts);
    if (why) {
      skipped.push({ reg_no: it.broker.id, reason: why });
      continue;
    }
    selected.push({ reg_no: it.broker.id, name: it.broker.name, bjd_code: it.broker.bjd_code, stage: it.group, dist_m: it.dist_m });
  }
  return { selected, skipped };
}
