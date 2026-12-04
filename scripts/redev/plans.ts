/**
 * DS12-C C1(D598) 개발 계획 패널 자료(순수 함수, 네트워크 없음) — 원자료 OA-22856 줄 + build:redev 사업 목록 + 미래 사업 고시 숫자 → plans.json.
 *  - 계획 숫자: 고시(미래 사업 자료, 출처·쪽 있음)가 있으면 그 값, 세대수는 고시가 없으면 원자료 '건립세대수 총합계'(0은 정해지지 않음 → 없음).
 *    지금 세대수는 원자료 '기존 가구수'. 동수는 어느 자료에도 없어 늘 없음. 숫자를 새로 계산하지 않는다.
 *  - 지금까지: 원자료 단계 날짜(최초·변경)와 고시 날짜. **원자료 기준일 뒤 날짜(예정일)는 넣지 않는다**(D598 — 앞날 말 금지).
 */
import { isOfficialUrl } from '../../src/domain/officialUrl';
import type { RedevProject } from '../../src/data/redev';
import type { RedevPlan, RedevPlansFile } from '../../src/data/redevPlans';
import { excelDate, type Row } from './compute';

/** 원자료 날짜 열 → 지금까지 줄 글(최초 날짜는 단계 이름, 변경·끝 날짜는 따로) */
export const HISTORY_COLS: readonly { col: string; text: string }[] = [
  { col: 'L', text: '구역 지정' },
  { col: 'M', text: '구역 지정 내용 바뀜' },
  { col: 'N', text: '추진위 승인' },
  { col: 'O', text: '조합 설립' },
  { col: 'P', text: '건축 심의' },
  { col: 'Q', text: '사업 허가' },
  { col: 'R', text: '사업 허가 내용 바뀜' },
  { col: 'S', text: '분양 계획 확정' },
  { col: 'T', text: '분양 계획 내용 바뀜' },
  { col: 'U', text: '이주 시작' },
  { col: 'V', text: '이주 끝' },
  { col: 'W', text: '공사 시작' },
];

/** 최초 날짜와 같은 변경 날짜는 한 줄로(같은 날 두 번 적지 않음) */
const SAME_AS: Record<string, string> = { M: 'L', R: 'Q', T: 'S' };

type FutureNum = { value: number; source: string; page?: number | null } | null | undefined;
export interface FutureIn {
  id: string;
  zone?: unknown;
  numbers?: { max_floors?: FutureNum; households?: FutureNum; far_percent?: FutureNum; bcr_percent?: FutureNum };
  sources?: readonly { id: string; title: string; date?: string | null; url?: string | null; gosi_no?: string | null }[];
}

/** 고시 번호·제목 → 알린 기관 짧은 이름 */
export const orgOf = (t: string): string => (t.startsWith('서울특별시') || t.startsWith('서울시') ? '서울시' : t.startsWith('강남구') ? '강남구' : '시·구');

const num = (v: string | undefined): number | null => (v && /^\d+(\.\d+)?$/.test(v) ? Number(v) : null);

/** 도형 → 상자 가운데(소수 6자리) */
export function boxCenter(g: unknown): [number, number] | null {
  const pts: number[][] = [];
  const walk = (c: unknown) => {
    if (Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'number') pts.push(c as number[]);
    else if (Array.isArray(c)) c.forEach(walk);
  };
  walk(g);
  if (!pts.length) return null;
  const r = (v: number) => Math.round(v * 1e6) / 1e6;
  const xs = pts.map((p) => p[0]!);
  const ys = pts.map((p) => p[1]!);
  return [r((Math.min(...xs) + Math.max(...xs)) / 2), r((Math.min(...ys) + Math.max(...ys)) / 2)];
}

export function plansOf(args: {
  rows: readonly Row[];
  projects: readonly RedevProject[];
  future: readonly FutureIn[];
  asOf: string | null;
  dataset: { title: string; page_url: string };
  /** 사업 → 조감도·배치도 공식 페이지(상세 박스와 같은 함수 — 빌드가 넘김) */
  media?: (p: { name: string; url: string | null }) => { rendering: string | null; layout: string | null };
}): RedevPlansFile {
  const rowById = new Map(args.rows.filter((r) => r['C'] === '강남구' && r['D']).map((r) => [`oa22856-${r['A'] || r['B']}`, r]));
  const futureById = new Map(args.future.map((f) => [f.id, f]));
  const plans: RedevPlan[] = args.projects.map((p) => {
    const r = rowById.get(p.id) ?? {};
    const f = p.zone_id ? futureById.get(p.zone_id) : undefined;
    const fNum = (n: FutureNum) => (n && Number.isFinite(n.value) && f?.sources?.some((s) => s.id === n.source) ? { value: n.value, source: `f-${n.source}`, page: n.page ?? null } : null);
    const plannedHh = num(r['X']);
    const nowHh = num(r['K']);
    const sources: RedevPlan['sources'] = [{ id: 'oa', title: args.dataset.title, date: args.asOf, url: isOfficialUrl(args.dataset.page_url) ? args.dataset.page_url : null }];
    for (const s of f?.sources ?? []) sources.push({ id: `f-${s.id}`, title: s.gosi_no ? `${s.gosi_no} ${s.title}` : s.title, date: s.date ?? null, url: isOfficialUrl(s.url) ? s.url! : null });
    if (isOfficialUrl(p.official_url)) sources.push({ id: 'official', title: '정비사업 정보몽땅', date: null, url: p.official_url });
    const history: RedevPlan['history'] = [];
    for (const h of HISTORY_COLS) {
      const d = excelDate(r[h.col]);
      if (!d) continue;
      const first = SAME_AS[h.col];
      if (first && excelDate(r[first]) === d) continue;
      history.push({ date: d, text: h.text, source: 'oa' });
    }
    // 고시는 '고시' 글자 없이 "누가 계획을 알렸는지"만(전체 이름·번호는 근거 줄)
    for (const s of f?.sources ?? []) if (s.date) history.push({ date: s.date, text: `${orgOf(s.gosi_no ?? s.title)} 계획 알림`, source: `f-${s.id}` });
    const media = args.media?.({ name: p.name, url: p.official_url }) ?? { rendering: null, layout: null };
    const order = (t: RedevPlan['history'][number]) => HISTORY_COLS.findIndex((h) => h.text === t.text);
    const kept = history.filter((h) => !args.asOf || h.date <= args.asOf).sort((a, b) => b.date.localeCompare(a.date) || order(b) - order(a));
    return {
      id: p.id,
      name: p.name,
      kind: p.kind,
      stage_code: p.stage_known ? p.stage_code : null,
      stage_date: p.stage_known ? p.stage_date : null,
      center: (f?.zone ? boxCenter(f.zone) : null) ?? (p.point ? [p.point.lng, p.point.lat] : null),
      future_id: f && f.zone ? f.id : null,
      official_url: isOfficialUrl(p.official_url) ? p.official_url : null,
      rendering_url: isOfficialUrl(media.rendering) ? media.rendering : null,
      layout_url: isOfficialUrl(media.layout) && media.layout !== media.rendering ? media.layout : null,
      numbers: {
        floors: fNum(f?.numbers?.max_floors),
        households: fNum(f?.numbers?.households) ?? (plannedHh && plannedHh > 0 ? { value: plannedHh, source: 'oa', page: null } : null),
        households_now: nowHh && nowHh > 0 ? { value: nowHh, source: 'oa', page: null } : null,
        buildings: null,
        far: fNum(f?.numbers?.far_percent),
        bcr: fNum(f?.numbers?.bcr_percent),
      },
      history: kept,
      sources,
    };
  });
  return {
    _note: 'npm run build:redev가 만든 파일(손으로 고치지 않음). 개발 계획 패널(DS12-C C1)이 열 때만 받는다.',
    as_of: args.asOf,
    plans: plans.sort((a, b) => a.id.localeCompare(b.id)),
  };
}
