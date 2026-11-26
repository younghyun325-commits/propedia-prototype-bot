/**
 * P49 C-1 "계획대로 되면"(D138). 순수 함수 — 앱 단지 카드와 MCP get_complex(facts_for_ai)가 같이 쓴다.
 *
 * 단지 대표점(지도 점과 같은 위치) → 관련 사업: 구역 안(거리 0)이면 그 사업, 밖이면 **지금 '주변 미래 사업' 섹션과 같은 거리 규칙**
 * (P37 features/map/future/model nearbyFutureProjects — 단지 중심에서 구역 경계까지 1km, 새 숫자 없음). 순서 = 구역 안 먼저, 그다음 가까운 순.
 * 숫자는 future-projects.json에 있는 것만(값마다 원문 쪽·출처 id). 단계는 P37 단계표(domain/projectStages) 그대로.
 * 자료 대기 사업은 구역 도형을 알 때만(지금 지도 사업 도형) "계획 숫자가 아직 정리되지 않았어요" 한 줄 — 숫자를 만들지 않는다.
 * 시점·가격·수익 문장을 만들지 않는다.
 */
import type { FutureNumber, FutureProjectOut, FutureProjectsFile } from '../data/future';
import { distanceToZoneM, drawableProjects, nearbyFutureProjects, pageLink, stageLine } from '../features/map/future/model';
import { NEARBY_M } from '../features/map/future/ids';
import { NUMBER_UNIT, fmtNum } from '../features/map/future/cardModel';

/** 화면에 쓰는 계획 숫자 넷(V5 2-6: 최고 층수·세대수·용적률·구역 면적) */
export const PLAN_NUMBER_KEYS = ['max_floors', 'households', 'far_percent', 'area_m2'] as const;
export type PlanNumberKey = (typeof PLAN_NUMBER_KEYS)[number];
const PLAN_NUMBER_LABEL: Record<PlanNumberKey, string> = { max_floors: '최고', households: '', far_percent: '용적률', area_m2: '구역 면적' };

export interface PlanNumber {
  key: PlanNumberKey;
  /** "최고 49층"·"5,893세대"·"용적률 331.94%"·"구역 면적 243,552.6㎡" */
  text: string;
  value: number;
  page: number;
  source: string;
  /** 원문 쪽 링크(주소가 없으면 null — 쪽 글만) */
  href: string | null;
  pageText: string;
  note?: string;
}
export interface PlanReady {
  kind: 'ready';
  id: string;
  name: string;
  projectKind: string;
  inside: boolean;
  /** m, 10m 단위(주변 미래 사업과 같은 표시값). 구역 안이면 0 */
  distanceM: number;
  stage: { current: number; total: number; name: string; left: number } | null;
  numbers: PlanNumber[];
  /** 출처 고시(제목·번호·날짜) */
  sources: { id: string; title: string; gosiNo: string | null; date: string }[];
  /** 구역 도형(3D·지도 이동) */
  zone: FutureProjectOut['zone'];
  review: FutureProjectOut['review']['status'];
}
export interface PlanPending {
  kind: 'pending';
  id: string;
  name: string;
  inside: boolean;
  distanceM: number;
}
export type PlanOutlookItem = PlanReady | PlanPending;

/** 자료 대기 사업 중 구역 도형을 아는 것(앱: 지금 지도 사업 도형) */
export interface PendingZone {
  id: string;
  name: string;
  zone: FutureProjectOut['zone'];
}

function numberOf(key: PlanNumberKey, n: FutureNumber): PlanNumber {
  const label = PLAN_NUMBER_LABEL[key];
  const v = fmtNum(n.value, NUMBER_UNIT[key]);
  const l = pageLink(n.url, n.page);
  return {
    key,
    text: label ? `${label} ${v}` : v,
    value: n.value,
    page: n.page,
    source: n.source,
    href: l.href,
    pageText: l.pageText,
    ...(n.note ? { note: n.note } : {}),
  };
}

export function planReadyOf(p: FutureProjectOut, distanceM: number, inside = distanceM === 0): PlanReady {
  const list = stageLine(p.kind, p.stage_index);
  const total = list.length;
  const current = p.stage_index + 1;
  return {
    kind: 'ready',
    id: p.id,
    name: p.name,
    projectKind: p.kind,
    inside,
    distanceM,
    stage: total > 0 && current >= 1 && current <= total ? { current, total, name: p.stage, left: total - current } : null,
    numbers: PLAN_NUMBER_KEYS.flatMap((k) => (p.numbers[k] ? [numberOf(k, p.numbers[k]!)] : [])),
    sources: p.sources.map((s) => ({ id: s.id, title: s.title, gosiNo: s.gosi_no, date: s.date })),
    zone: p.zone,
    review: p.review.status,
  };
}

/**
 * P54 단지가 구역 안에 있는 첫 사업(이름·단계 글). 없으면 null. "나에게 중요한 것" 정비사업 규칙(reg_redevelopment)과
 * P55 유형 칩 '정비사업 진행 단지'가 같은 함수를 쓴다.
 */
export function insideProjectOf(items: readonly PlanOutlookItem[]): { name: string; stage: string | null } | null {
  const x = items.find((i) => i.inside);
  if (!x) return null;
  const st = x.kind === 'ready' ? x.stage : null;
  return { name: x.name, stage: st ? `${st.current}/${st.total}단계 ${st.name}` : null };
}

/** 단지 대표점 → 관련 사업(구역 안 먼저, 그다음 가까운 순). 점·자료가 없으면 빈 목록 */
export function planOutlook(
  point: readonly [number, number] | null | undefined,
  file: Pick<FutureProjectsFile, 'projects'> | null | undefined,
  pendingZones: readonly PendingZone[] = [],
): PlanOutlookItem[] {
  if (!point) return [];
  // 구역 안 = 반올림 전 거리 0(경계 바로 밖 몇 m를 '안'으로 보지 않게). 목록·거리는 주변 미래 사업 함수 그대로
  const ready: PlanOutlookItem[] = nearbyFutureProjects(point, drawableProjects(file)).map((x) =>
    planReadyOf(x.project, x.distanceM, distanceToZoneM(point, x.project.zone) === 0),
  );
  const pending: PlanOutlookItem[] = pendingZones.flatMap((z) => {
    const d = distanceToZoneM(point, z.zone);
    return d !== null && d <= NEARBY_M ? [{ kind: 'pending' as const, id: z.id, name: z.name, inside: d === 0, distanceM: Math.round(d / 10) * 10 }] : [];
  });
  return [...ready, ...pending].sort((a, b) => a.distanceM - b.distanceM || (a.kind === b.kind ? 0 : a.kind === 'ready' ? -1 : 1) || (a.id < b.id ? -1 : 1));
}
