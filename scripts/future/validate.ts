/**
 * P36 B-1·B-3·B-4 미래 사업·등록함·조감도 기록 검사(순수 함수, 파일을 읽지 않는다 — 읽기는 io.ts).
 * 실패(errors)가 하나라도 있으면 future:build·future:check가 0이 아닌 값으로 끝난다. 경고(warnings)는 보고만.
 * 자료 대기(pending): A 수준인데 구역 도형(geometry.file)이나 최고 층수(envelope.max_floors)가 아직 없음 — 화면에 세울 최소 자료가 없다는 뜻.
 *   실패가 아니고 결과 파일에서 빼며 보고에만 적는다.
 * 검사 목록과 이유는 docs/plan/P36-future.md 2절.
 */
import YAML from 'yaml';
import { PROJECT_STAGES, canonicalStage } from '../../src/domain/projectStages';
import { areaM2, bbox, centroid, inPolys, polygonsOf, ringProblems, type Poly } from './geo';
import { claudeDomainOk } from '../../src/domain/media';
import { confirmationErrors, confirmationWarnings } from '../media/confirm';
import {
  ENVELOPE_FIELDS,
  FutureProjectSchema,
  InboxSchema,
  RenderingsSchema,
  SOURCE_TYPES_NEED_INBOX,
  issuesOf,
  type FutureProject,
  type InboxEntry,
  type Rendering,
  type SourcedNumber,
} from './schema';

/**
 * P57 D199 Claude가 넣은 조감도 기록 검사: 주소가 허용 도메인(CLAUDE_RENDERING_DOMAINS) 안.
 * P63-0 D242: `confirmed: true`는 영현 확인 기록(confirmed_by: 영현 + checked_on, 오늘 이후 실패)이 함께 있어야 한다(scripts/media/confirm.ts 한 곳).
 * 옛 기록은 칸이 없어 younghyun·true(스키마 기본값). 기존 권리 검사(link_only·permission·이미지 파일)는 그대로.
 */
export function claudeRenderingErrors(
  label: string,
  r: Pick<Rendering, 'added_by' | 'confirmed' | 'url'> & { confirmed_by?: string | null; checked_on?: string | null },
  today: string,
): string[] {
  const out: string[] = [...confirmationErrors(label, r, today)];
  if (r.added_by === 'claude' && !claudeDomainOk(r.url)) out.push(`${label}: Claude가 넣은 기록의 주소가 공식 기관 허용 도메인 밖이에요(${r.url})`);
  return out;
}

/** 도형 면적과 고시 area_m2가 이만큼 넘게 다르면 경고 */
export const AREA_WARN_RATIO = 0.1;
/** 출처 날짜가 이 해 수보다 오래되면 경고(단계가 바뀌었을 수 있음) */
export const STALE_SOURCE_YEARS = 3;
/** 구역 꼭짓점이 강남구 상자 밖으로 이만큼(도)까지는 허용(경계 위 구역) */
export const GANGNAM_BBOX_MARGIN_DEG = 0.005;

export interface ProjectFileText {
  /** data-src/future/ 안 파일 이름(<id>.yaml) */
  file: string;
  text: string;
}

export interface ValidateInput {
  projects: readonly ProjectFileText[];
  inboxText: string | null;
  renderingsText: string | null;
  /** data-src/future/ 기준 상대 경로 → GeoJSON(파일이 없으면 undefined, 읽기 실패면 null) */
  readGeometry: (rel: string) => unknown;
  /** 강남구 경계(public/data/map/base/gangnam.geojson) */
  gangnam: readonly Poly[];
  /** 지금 건물 id(동별 건물 파일). 파일이 없는 환경이면 null → 철거 id 검사는 경고만 */
  buildingIds: ReadonlySet<string> | null;
  /** public/renderings/ 안 파일 이름 */
  renderingFiles: readonly string[];
  /** 오늘(YYYY-MM-DD) */
  today: string;
}

export interface PendingProject {
  id: string;
  missing: string[];
}

export interface ValidateResult {
  errors: string[];
  warnings: string[];
  pending: PendingProject[];
  /** 형식이 맞는 모든 사업(자료 대기 포함) */
  parsed: FutureProject[];
  /** 결과 파일에 넣을 사업(실패·자료 대기 제외) */
  ready: FutureProject[];
  inbox: InboxEntry[];
  renderings: Rendering[];
  /** 사업 id → 구역 도형, 동 배치 id → 바닥 도형 */
  zones: Map<string, Poly[]>;
  footprints: Map<string, Poly[]>;
}

const yearsBefore = (d: string, years: number) => `${Number(d.slice(0, 4)) - years}${d.slice(4)}`;

function parseYaml(text: string, label: string, errors: string[]): unknown {
  try {
    return YAML.parse(text) as unknown;
  } catch (e) {
    errors.push(`${label}: YAML을 읽지 못했어요(${e instanceof Error ? e.message.split('\n')[0] : String(e)})`);
    return undefined;
  }
}

/** 도형 하나 검사 → 다각형(문제가 있으면 null, 문제는 errors에) */
export function checkGeometry(geo: unknown, label: string, gangnam: readonly Poly[], errors: string[]): Poly[] | null {
  if (geo === undefined) {
    errors.push(`${label}: 도형 파일이 없어요`);
    return null;
  }
  const polys = polygonsOf(geo);
  if (!polys) {
    errors.push(`${label}: 면(Polygon·MultiPolygon) 도형이 아니에요`);
    return null;
  }
  const probs = polys.flatMap((p) => p.flatMap((r) => ringProblems(r)));
  if (probs.length) {
    errors.push(`${label}: 유효하지 않은 도형 — ${[...new Set(probs)].join(', ')}`);
    return null;
  }
  const [gx0, gy0, gx1, gy1] = bbox(gangnam);
  const m = GANGNAM_BBOX_MARGIN_DEG;
  const out = polys.some((p) => p.some((r) => r.some(([x, y]) => x < gx0 - m || x > gx1 + m || y < gy0 - m || y > gy1 + m)));
  if (out || !inPolys(centroid(polys), gangnam)) {
    errors.push(`${label}: 강남구 경계 밖이에요`);
    return null;
  }
  return polys;
}

export function validateFuture(inp: ValidateInput): ValidateResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const pending: PendingProject[] = [];

  // 등록함
  const inboxRaw = inp.inboxText === null ? [] : parseYaml(inp.inboxText, 'gosi-inbox.yaml', errors);
  const inboxP = InboxSchema.safeParse(inboxRaw ?? []);
  const inbox = inboxP.success ? inboxP.data : [];
  if (!inboxP.success) errors.push(...issuesOf(inboxP.error, 'gosi-inbox.yaml'));
  const inboxIds = new Set<string>();
  const gosiNos = new Map<string, string>();
  for (const g of inbox) {
    if (inboxIds.has(g.id)) errors.push(`gosi-inbox.yaml: id ${g.id}가 겹쳐요`);
    inboxIds.add(g.id);
    if (g.url === null) warnings.push(`gosi-inbox.yaml ${g.id}: 원문 게시 페이지 주소(url)가 없어요(저장소 기록에 없음 — 지어내지 않음)`);
    const k = g.gosi_no.replace(/\s+/g, '');
    if (gosiNos.has(k)) warnings.push(`gosi-inbox.yaml: ${g.id}의 고시 번호가 ${gosiNos.get(k)}와 같아요(고시 피드에는 한 번만)`);
    else gosiNos.set(k, g.id);
  }

  // 사업 파일
  const parsed: FutureProject[] = [];
  const ids = new Set<string>();
  for (const f of inp.projects) {
    const label = `future/${f.file}`;
    const raw = parseYaml(f.text, label, errors);
    if (raw === undefined) continue;
    const p = FutureProjectSchema.safeParse(raw);
    if (!p.success) {
      const rawObj = raw as { review?: unknown } | null;
      if (rawObj && typeof rawObj === 'object' && !('review' in rawObj)) errors.push(`${label}: review(검토 상태)가 없어요`);
      errors.push(...issuesOf(p.error, label).filter((m) => !m.endsWith(' review: Invalid input: expected object, received undefined')));
      continue;
    }
    const x = p.data;
    if (`${x.id}.yaml` !== f.file) errors.push(`${label}: id(${x.id})와 파일 이름이 달라요`);
    if (ids.has(x.id)) errors.push(`${label}: id ${x.id}가 겹쳐요`);
    ids.add(x.id);
    parsed.push(x);
  }

  // 조감도 기록
  const rendRaw = inp.renderingsText === null ? [] : parseYaml(inp.renderingsText, 'renderings.yaml', errors);
  const rendP = RenderingsSchema.safeParse(rendRaw ?? []);
  const renderings = rendP.success ? rendP.data : [];
  if (!rendP.success) errors.push(...issuesOf(rendP.error, 'renderings.yaml'));
  const rendIds = new Set<string>();
  const usedImages = new Set<string>();
  for (const r of renderings) {
    const l = `renderings.yaml ${r.id}`;
    if (rendIds.has(r.id)) errors.push(`${l}: id가 겹쳐요`);
    rendIds.add(r.id);
    if (!ids.has(r.project)) errors.push(`${l}: project ${r.project}가 미래 사업 파일에 없어요`);
    if (r.rights === 'link_only' && r.image) errors.push(`${l}: link_only인데 이미지(image)가 있어요`);
    // P57 D199 Claude가 넣은 기록: 확인 전이어야 하고, 공식 기관 도메인(허용 목록)만
    errors.push(...claudeRenderingErrors(l, r, inp.today));
    // P63-1 결정 I: 옛 표기 confirmed_by: younghyun은 받되 경고
    warnings.push(...confirmationWarnings(l, r as { confirmed_by?: string | null }));
    if (r.rights === 'permission') {
      const pm = r.permission;
      if (!pm || !pm.by || !pm.on || !pm.scope || !pm.proof_file) errors.push(`${l}: permission인데 허락 기록(누가·언제·범위·증빙 파일 경로)이 비었어요`);
    }
    if (r.image) {
      const file = r.image.slice('public/renderings/'.length);
      usedImages.add(file);
      if (!inp.renderingFiles.includes(file)) errors.push(`${l}: 이미지 파일 ${r.image}가 없어요`);
    }
  }
  for (const f of inp.renderingFiles) if (!usedImages.has(f)) errors.push(`public/renderings/${f}: renderings.yaml에 없는 이미지 파일이에요`);

  // 사업마다 서로 맞는지
  const zones = new Map<string, Poly[]>();
  const footprints = new Map<string, Poly[]>();
  const ready: FutureProject[] = [];
  if (inp.buildingIds === null && parsed.some((p) => p.demolish.length))
    warnings.push('동별 건물 파일이 없어 철거 목록(demolish)의 건물 id를 확인하지 못했어요');
  for (const x of parsed) {
    const l = `future/${x.id}.yaml`;
    const before = errors.length;
    const srcIds = new Set(x.sources.map((s) => s.id));
    if (srcIds.size !== x.sources.length) errors.push(`${l}: sources id가 겹쳐요`);
    for (const s of x.sources) {
      if (s.url === null) warnings.push(`${l}: 출처 ${s.id}에 원문 주소(url)가 없어요(카드에는 쪽 번호만 글로 보여요)`);
      if ((SOURCE_TYPES_NEED_INBOX as readonly string[]).includes(s.type)) {
        if (!s.gosi_ref) errors.push(`${l}: 출처 ${s.id}(${s.type})에 gosi_ref가 없어요`);
        else if (!inboxIds.has(s.gosi_ref)) errors.push(`${l}: 출처 ${s.id}의 gosi_ref ${s.gosi_ref}가 등록함(gosi-inbox.yaml)에 없어요`);
      }
    }
    const nums: [string, SourcedNumber][] = [];
    for (const k of ENVELOPE_FIELDS) {
      const v = x.envelope[k];
      if (v) nums.push([`envelope.${k}`, v]);
    }
    for (const b of x.buildings) {
      nums.push([`buildings.${b.id}.floors`, b.floors]);
      if (b.height_m) nums.push([`buildings.${b.id}.height_m`, b.height_m]);
    }
    for (const [k, v] of nums) if (!srcIds.has(v.source)) errors.push(`${l}: ${k}의 출처 ${v.source}가 sources에 없어요`);
    if (!x.geometry.source.startsWith('existing-layer:') && !srcIds.has(x.geometry.source))
      errors.push(`${l}: geometry.source ${x.geometry.source}가 sources에도 existing-layer:<이름>도 아니에요`);
    if (x.geometry.rights === '직접 작성' && !x.geometry.traced_by) errors.push(`${l}: 직접 그린 도형인데 traced_by(누가·언제)가 비었어요`);
    if (!canonicalStage(x.kind, x.stage))
      errors.push(`${l}: 단계 '${x.stage}'가 ${x.kind} 단계 목록(${PROJECT_STAGES[x.kind].map((s) => s.name).join(' → ')})에 없어요`);
    if (x.precision === 'C') errors.push(`${l}: 근거 수준 C(대표 모델)는 이번 범위 밖이에요(P43)`);
    if (x.precision === 'B' && !x.buildings.length) errors.push(`${l}: 근거 수준 B인데 동 배치(buildings)가 비었어요`);
    for (const r of x.renderings) if (!rendIds.has(r)) errors.push(`${l}: 조감도 ${r}가 renderings.yaml에 없어요`);
    if (inp.buildingIds) for (const d of x.demolish) if (!inp.buildingIds.has(d)) errors.push(`${l}: 철거 목록의 건물 ${d}가 건물 파일에 없어요`);
    if (new Set(x.demolish).size !== x.demolish.length) errors.push(`${l}: 철거 목록에 같은 건물이 두 번 있어요`);
    if (x.demolish_basis && !srcIds.has(x.demolish_basis.source)) errors.push(`${l}: demolish_basis의 출처 ${x.demolish_basis.source}가 sources에 없어요`);
    if (x.demolish.length && !x.demolish_basis) warnings.push(`${l}: 철거 목록의 근거(demolish_basis: 출처·쪽)가 없어요`);
    const latest = x.sources.map((s) => s.date).sort().at(-1)!;
    if (latest < yearsBefore(inp.today, STALE_SOURCE_YEARS))
      warnings.push(`${l}: 가장 최근 출처 날짜(${latest})가 ${STALE_SOURCE_YEARS}년 넘게 지났어요(단계가 바뀌었을 수 있음)`);

    // 자료 대기(A 수준 최소 자료)
    const missing: string[] = [];
    if (x.precision === 'A') {
      if (!x.geometry.file) missing.push('구역 도형(geometry.file)');
      if (!x.envelope.max_floors) missing.push('최고 층수(envelope.max_floors)');
    }
    if (x.geometry.file) {
      const z = checkGeometry(inp.readGeometry(x.geometry.file), `${l} ${x.geometry.file}`, inp.gangnam, errors);
      if (z) {
        zones.set(x.id, z);
        const doc = x.envelope.area_m2?.value;
        const a = areaM2(z);
        if (doc && Math.abs(a - doc) / doc > AREA_WARN_RATIO)
          warnings.push(`${l}: 도형 면적 ${Math.round(a).toLocaleString()}㎡가 고시 구역 면적 ${doc.toLocaleString()}㎡와 ${Math.round((Math.abs(a - doc) / doc) * 100)}% 달라요`);
      }
    }
    for (const b of x.buildings) {
      const fp = checkGeometry(inp.readGeometry(b.footprint_file), `${l} ${b.footprint_file}`, inp.gangnam, errors);
      if (fp) footprints.set(`${x.id}/${b.id}`, fp);
    }
    if (x.review.status === '검토 전') warnings.push(`${l}: 검토 전이에요`);
    if (missing.length) {
      pending.push({ id: x.id, missing });
      continue;
    }
    if (errors.length === before) ready.push(x);
  }
  for (const g of inbox) for (const pid of g.projects) if (!ids.has(pid)) warnings.push(`gosi-inbox.yaml ${g.id}: 연결한 사업 ${pid}의 파일이 아직 없어요`);
  return { errors, warnings, pending, parsed, ready, inbox, renderings, zones, footprints };
}
