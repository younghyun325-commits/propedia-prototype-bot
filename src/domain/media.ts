/**
 * P57 조감도·평면도(D197~D201) 공용 규칙 — 앱 화면·검사 스크립트·등록 도우미·MCP가 같이 쓴다. 순수.
 *
 * - 권리 3단계: link_only(출처 카드만, 이미지 없음) | kogl_1(공공누리 1유형 이미지) | permission(허락 받은 이미지). 조감도·평면도 같은 규칙(D197).
 * - Claude가 찾아 넣는 조감도는 공식 기관 도메인만(D199, CLAUDE_RENDERING_DOMAINS), `added_by: claude`·`confirmed: false`.
 * - 포털·중개 사이트(PORTAL_DOMAINS)의 평면도·조감도는 권리가 없어 넣지 않는다(도우미가 거절).
 * - 평면도 전용면적은 그 단지 평형 줄(complex-areas.json)과 ±0.5㎡ 안이어야 한다(AREA_MATCH_M2).
 * - 단지 카드 "주변 사업 조감도"(D201): 구역 안 또는 경계에서 직선 1km 안(planOutlook과 같은 목록), 조감도 기록이 있는 사업만, 최대 3개, 거리 가까운 순(위치 정보 — 순위 아님).
 */
import type { FutureProjectOut, FutureRenderingOut } from '../data/future';
import type { PlanOutlookItem } from './planOutlook';

export const MEDIA_RIGHTS = ['link_only', 'kogl_1', 'permission'] as const;
export type MediaRights = (typeof MEDIA_RIGHTS)[number];
export const ADDED_BY = ['younghyun', 'claude'] as const;
export type AddedBy = (typeof ADDED_BY)[number];

/** D199 Claude가 찾아 넣는 조감도 출처 도메인(그 하위 도메인 포함) */
export const CLAUDE_RENDERING_DOMAINS = ['seoul.go.kr', 'news.seoul.go.kr', 'gangnam.go.kr', 'cleanup.seoul.go.kr', 'molit.go.kr', 'lh.or.kr', 'sh.co.kr'] as const;
/** 3-2 공식 기관으로 보는 도메인(이 밖이면 도우미가 경고만): 위 목록 + 정부(go.kr)·공공(or.kr 공사)·청약홈 */
export const OFFICIAL_SUFFIXES = ['go.kr', 'lh.or.kr', 'sh.co.kr', 'applyhome.co.kr', 'reb.or.kr'] as const;
/** 3-2 포털·중개 사이트(평면도·조감도 권리 없음 — 도우미가 넣지 않음) */
export const PORTAL_DOMAINS = ['land.naver.com', 'new.land.naver.com', 'hogangnono.com', 'zigbang.com', 'dabangapp.com', 'kbland.kr', 'r114.com'] as const;

/** 평형 줄과 맞춰 보는 허용 오차(㎡) */
export const AREA_MATCH_M2 = 0.5;
/** D201 단지 카드에 보이는 사업 상한 */
export const NEARBY_RENDERINGS_MAX = 3;

export function hostOf(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.hostname.toLowerCase() : null;
  } catch {
    return null;
  }
}
const under = (host: string, d: string) => host === d || host.endsWith(`.${d}`);
export const isHttps = (url: string): boolean => /^https:\/\//.test(url) && hostOf(url) !== null;
export function claudeDomainOk(url: string): boolean {
  const h = hostOf(url);
  return !!h && CLAUDE_RENDERING_DOMAINS.some((d) => under(h, d));
}
export function isPortal(url: string): boolean {
  const h = hostOf(url);
  return !!h && PORTAL_DOMAINS.some((d) => under(h, d));
}
export function isOfficial(url: string): boolean {
  const h = hostOf(url);
  return !!h && OFFICIAL_SUFFIXES.some((d) => under(h, d));
}

/** 그 단지 평형 줄(전용면적 ㎡) 중 ±0.5 안의 값. 없으면 null + 가장 가까운 값 */
export function matchArea(m2: number, areas: readonly number[]): { match: number | null; nearest: number | null } {
  if (!areas.length) return { match: null, nearest: null };
  const nearest = [...areas].sort((a, b) => Math.abs(a - m2) - Math.abs(b - m2) || a - b)[0]!;
  return { match: Math.abs(nearest - m2) <= AREA_MATCH_M2 + 1e-9 ? nearest : null, nearest };
}

/** D201 거리 표시: 구역 안이면 "구역 안", 밖이면 100m 단위 반올림 "약 400m(직선)" */
export const roundTo100m = (m: number): number => Math.max(100, Math.round(m / 100) * 100);
export const distanceText = (inside: boolean, m: number): string => (inside ? '구역 안' : `약 ${roundTo100m(m).toLocaleString('ko-KR')}m(직선)`);

/** 앱·MCP 공통 출처 줄 모양(이미지 없음) */
export interface MediaSource {
  title: string;
  org: string;
  date: string | null;
  url: string;
  rights: MediaRights;
  confirmed: boolean;
}
export const renderingSource = (r: FutureRenderingOut): MediaSource => ({
  title: r.title,
  org: r.publisher,
  date: r.date,
  url: r.url,
  rights: r.rights,
  confirmed: r.confirmed ?? true,
});

export interface NearbyRendering {
  projectId: string;
  projectName: string;
  inside: boolean;
  distanceM: number;
  renderings: FutureRenderingOut[];
}

/** D201 "계획대로 되면" 목록(구역 안 또는 1km 안, ready만) 중 조감도 기록이 있는 사업, 거리 순, 최대 3개 */
export function nearbyRenderingsOf(items: readonly PlanOutlookItem[], projects: readonly FutureProjectOut[]): NearbyRendering[] {
  const byId = new Map(projects.map((p) => [p.id, p]));
  return items
    .flatMap((i) => {
      if (i.kind !== 'ready') return [];
      const p = byId.get(i.id);
      return p && p.renderings.length ? [{ projectId: p.id, projectName: p.name, inside: i.inside, distanceM: i.inside ? 0 : i.distanceM, renderings: p.renderings }] : [];
    })
    .sort((a, b) => a.distanceM - b.distanceM || (a.projectId < b.projectId ? -1 : 1))
    .slice(0, NEARBY_RENDERINGS_MAX);
}

// ── 평면도 결과 파일(public/data/gangnam/complex-floorplans.json) ──────────

export interface FloorplanOut {
  exclusive_m2: number;
  source_org: string;
  source_title: string;
  source_date: string | null;
  source_url: string;
  rights: MediaRights;
  /** kogl_1·permission만(근거 창 방식으로 보일 경로), link_only면 null */
  image: string | null;
  confirmed: boolean;
}
export interface FloorplansFile {
  source: 'data-src/manual/floorplans.yaml';
  version: 1;
  /** 단지 id → 기록 */
  complexes: Record<string, FloorplanOut[]>;
}

export const floorplanSource = (f: FloorplanOut): MediaSource => ({
  title: f.source_title,
  org: f.source_org,
  date: f.source_date,
  url: f.source_url,
  rights: f.rights,
  confirmed: f.confirmed,
});

/** 평형 줄 하나(전용면적)에 맞는 평면도 기록(±0.5㎡) */
export const floorplansForArea = (file: FloorplansFile | null | undefined, complexId: string, m2: number): FloorplanOut[] =>
  (file?.complexes[complexId] ?? []).filter((f) => Math.abs(f.exclusive_m2 - m2) <= AREA_MATCH_M2 + 1e-9);

/** 화면 문구(출처 카드) */
export const MEDIA_COPY = {
  open: '원문에서 보기 ↗',
  imageNote: '이미지는 원문에서 보세요. 권리 때문에 여기에 싣지 않아요.',
  draftNote: '용역사가 그린 초안이라 실제와 다를 수 있어요',
  noDate: '날짜 미상',
  unconfirmed: '확인 전',
  nearbyTitle: '주변 사업 조감도',
  moreSource: (n: number) => `다른 출처 ${n}개 더 보기`,
  floorplan: '평면도',
} as const;

/** MCP 도구 설명 한 문장(5-5, 지시 그대로) */
export const MEDIA_TOOL_LINE = '조감도는 계획 초안이라 실제와 다를 수 있다고 사용자에게 알려 주세요.';
