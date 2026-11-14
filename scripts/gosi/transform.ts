/**
 * P8 B 계획·사업 고시 가져오기 — 순수 함수(파일·DB를 읽지 않는다). scripts/import-gosi.ts가 읽은 값을 넘긴다.
 *
 * 프로토타입이 이미 추출·검증한 결과를 옮기기만 한다:
 *   - 항목(items): extractions/D*.json + 검증 결과(evidence_ok, 프로토타입 DB applicability_rules)
 *   - 사업(projects): extractions/D*.json(이름·기한·이력) + 프로토타입 DB projects(단계·트랙·법정동)·project_facts·project_parcels
 * 가져오지 않는 것: 좌표(lat·lon·coord_source, 브이월드 지오코더 결과), 쪽 이미지(경로 문자열만 남긴다).
 * evidence_ok가 거짓인 항목, reference_rank가 없는 background 항목은 건수만 센다.
 * P9 A-3: needs_review가 참인 항목은 pending_review[]로 둔다(review_queue의 사유·제안 값을 붙임). 사람이 검수 양식
 * (data-src/manual/gosi-review.yaml)에 accept하면 items[]로 올리고(review.state manual_accepted, fix가 있으면 범위를 바꿈),
 * reject하면 excluded.manual_rejected로 센다. skip이거나 양식에 없으면 pending_review에 남긴다.
 */
import { forbiddenIn } from '../../src/lib/wording';
import { gosiCoverage } from '../../src/data/gosi';
import type {
  ComplexLink,
  GosiDeadline,
  PendingReview,
  GosiDocument,
  GosiFile,
  GosiItem,
  GosiProject,
  LinkBasis,
  ScopeBasis,
  ScopeType,
} from '../../src/data/gosi';

// ── 입력 형식(프로토타입 원본) ─────────────────────────────────

export interface ExtractionItem {
  item_key: string;
  item_type: string;
  title: string;
  summary: string | null;
  scope_type: ScopeType;
  scope_ref: string[];
  scope_note: string | null;
  pdf_page: number;
  evidence: string;
  effective_from: string | null;
  effective_to: string | null;
  target_note: string | null;
  needs_review: boolean;
  tier: 'applies' | 'background';
  tier_class: 'a' | 'b' | 'c' | null;
  reference_rank: number | null;
}

export interface ExtractionProject {
  project_key: string;
  name: string;
  aliases?: string[];
  project_type: string;
  location_text?: string | null;
  representative_jibun?: { dong: string; main: number; sub: number; san: boolean } | null;
  area_m2?: { value: number | null } | null;
  land_use?: { value: string | null } | null;
  deadlines?: {
    kind: string;
    title: string;
    starts_on?: string | null;
    due_on: string;
    how_to_submit?: string | null;
    places?: string[] | null;
    evidence?: string | null;
    pdf_page?: number | null;
  }[];
  related_history?: {
    label: string;
    date?: string | null;
    gosi_no?: string | null;
    evidence?: string | null;
    pdf_page?: number | null;
  }[];
  [k: string]: unknown;
}

export interface Extraction {
  doc_id: string;
  extracted_at: string;
  document: {
    title: string;
    issuer?: string | null;
    gosi_no?: string | null;
    published_at?: string | null;
    doc_kind?: string | null;
  };
  items: ExtractionItem[];
  projects: ExtractionProject[];
}

/** 프로토타입 DB에서 읽은 검증 결과(좌표 열은 읽지 않는다) */
export interface PrototypeDb {
  build_at: string | null;
  documents: {
    doc_id: string;
    short_title: string | null;
    source_name: string | null;
    source_url: string | null;
  }[];
  /** item_key → evidence_ok(본문·추가 근거 모두 원문에서 찾았는지) */
  evidence_ok: Record<string, boolean>;
  projects: {
    project_key: string;
    track: string;
    bjd_code: string;
    sub_stage_code: string;
    stage_as_of: string;
    stage_doc_id: string | null;
    sub_status: string | null;
    stage_note: string | null;
  }[];
  facts: {
    project_key: string;
    seq: number;
    label: string;
    /** JSON 문자열(프로토타입 저장 형식) */
    value: string | null;
    unit: string | null;
    evidence: string;
    evidence_ok: boolean;
    pdf_page: number | null;
  }[];
  parcels: { project_key: string; pnu: string; basis: string; verified: boolean }[];
  /** P9 A-3 review_queue 중 applicability_rules 행(쪽 이미지·좌표 없음) */
  review_queue: {
    ref_key: string;
    item_type: string;
    title: string;
    reason: string;
    /** JSON 문자열 */
    proposed: string | null;
  }[];
  /** '{doc_id}:{pdf_page}' → 프로토타입 쪽 이미지 경로 문자열(pages.image_url). 이미지는 읽지 않는다 */
  page_paths: Record<string, string>;
}

// ── 검수 양식(gosi-review.yaml) ──────────────────────────────

export type ReviewDecision = 'accept' | 'reject' | 'skip';
export interface ReviewEntry {
  key: string;
  decision: ReviewDecision;
  checked_on: string;
  note: string;
  fix: { scope_type?: ScopeType; scope_ref?: string[]; tier?: 'applies' | 'background' } | null;
}

const SCOPE_TYPES: readonly ScopeType[] = ['SIDO', 'SGG', 'SAENGHWAL', 'BJD', 'PARCEL'];

/**
 * 양식(YAML을 읽은 값)을 key별 항목으로. 같은 key가 여러 번이면 마지막 항목을 쓴다(경고).
 * 형식이 틀린 항목은 경고하고 건너뛴다.
 */
export function normalizeReview(raw: unknown): {
  entries: Map<string, ReviewEntry>;
  warnings: string[];
} {
  const entries = new Map<string, ReviewEntry>();
  const warnings: string[] = [];
  if (raw === null || raw === undefined) return { entries, warnings };
  if (!Array.isArray(raw))
    return { entries, warnings: ['검수 양식이 목록(- key: …) 형식이 아니에요'] };
  raw.forEach((v: unknown, i) => {
    const o = (v ?? {}) as Record<string, unknown>;
    const key = typeof o.key === 'string' ? o.key.trim() : '';
    const decision = o.decision;
    if (!key || (decision !== 'accept' && decision !== 'reject' && decision !== 'skip')) {
      warnings.push(`검수 양식 ${i + 1}번째 항목: key와 decision(accept·reject·skip)이 필요해요`);
      return;
    }
    const checked =
      o.checked_on instanceof Date
        ? o.checked_on.toISOString().slice(0, 10)
        : String(o.checked_on ?? '');
    if (decision !== 'skip' && !/^\d{4}-\d{2}-\d{2}$/.test(checked)) {
      warnings.push(`${key}: checked_on(YYYY-MM-DD)이 없어 건너뛰어요`);
      return;
    }
    let fix: ReviewEntry['fix'] = null;
    if (o.fix && typeof o.fix === 'object') {
      const fx = o.fix as Record<string, unknown>;
      const out: NonNullable<ReviewEntry['fix']> = {};
      if (typeof fx.scope_type === 'string') {
        if ((SCOPE_TYPES as readonly string[]).includes(fx.scope_type))
          out.scope_type = fx.scope_type as ScopeType;
        else warnings.push(`${key}: fix.scope_type ${fx.scope_type}은 쓸 수 없어 무시해요`);
      }
      if (Array.isArray(fx.scope_ref)) out.scope_ref = fx.scope_ref.map(String);
      if (fx.tier === 'applies' || fx.tier === 'background') out.tier = fx.tier;
      fix = Object.keys(out).length ? out : null;
    }
    if (entries.has(key)) warnings.push(`${key}: 양식에 여러 번 있어 마지막 항목을 써요`);
    entries.set(key, {
      key,
      decision,
      checked_on: checked,
      note: typeof o.note === 'string' ? o.note : '',
      fix,
    });
  });
  return { entries, warnings };
}

export interface BjdRow {
  bjd_code: string;
  dong_name: string;
  saenghwal: string | null;
}

export interface StageLabel {
  project_type: string;
  code: string;
  title: string;
}

export interface TransformInput {
  extractions: Extraction[];
  db: PrototypeDb;
  bjd: BjdRow[];
  stageLabels: StageLabel[] | null;
  stageLabelsFrom: string | null;
  complexes: { complex_id: string; pnu: string | null }[];
  /** 가져온 날짜 YYYY-MM-DD(기한 상태는 화면에서 계산) */
  builtOn: string;
  /** P9 A-3 검수 양식(없으면 null) */
  review?: { file: string; raw: unknown } | null;
  generatedAt: string;
  repo: string;
  commit: string | null;
}

export interface TransformResult {
  file: GosiFile;
  warnings: string[];
  /** summary를 null로 바꾼 항목 */
  summaryNulled: { item_key: string; words: string[] }[];
}

/** 강남구 시군구 코드(scope_ref SGG 대조) */
export const GANGNAM_SGG = '11680';

// ── 범위 펼치기 ────────────────────────────────────────────

export function expandScope(
  scopeType: ScopeType,
  scopeRef: readonly string[],
  bjd: readonly BjdRow[],
): { basis: ScopeBasis; bjd_codes: string[] } {
  const all = bjd.map((b) => b.bjd_code);
  switch (scopeType) {
    case 'SIDO':
      return { basis: 'city_wide', bjd_codes: [] };
    case 'SGG':
      return {
        basis: 'sgg_all',
        bjd_codes: scopeRef.some((r) => r === GANGNAM_SGG) ? [...all] : [],
      };
    case 'SAENGHWAL':
      return {
        basis: 'saenghwal',
        bjd_codes: bjd
          .filter((b) => b.saenghwal && scopeRef.includes(b.saenghwal))
          .map((b) => b.bjd_code),
      };
    case 'BJD':
      return { basis: 'bjd', bjd_codes: [...new Set(scopeRef.filter((r) => all.includes(r)))] };
    case 'PARCEL':
      return {
        basis: 'parcel_prefix',
        bjd_codes: [...new Set(scopeRef.map((p) => p.slice(0, 10)).filter((c) => all.includes(c)))],
      };
  }
}

/** 지번 → PNU(법정동 10 + 산(일반 1·산 2) + 본번 4 + 부번 4). 법정동은 bjd 코드표 이름으로 찾는다 */
export function jibunToPnu(
  j: { dong: string; main: number; sub: number; san: boolean },
  bjd: readonly BjdRow[],
): string | null {
  const b = bjd.find((x) => x.dong_name === j.dong);
  if (!b || !Number.isInteger(j.main) || j.main <= 0 || j.main > 9999) return null;
  const sub = Number.isInteger(j.sub) && j.sub >= 0 ? j.sub : 0;
  return `${b.bjd_code}${j.san ? '2' : '1'}${String(j.main).padStart(4, '0')}${String(sub).padStart(4, '0')}`;
}

/** 프로토타입 필지 근거 → 우리 link_basis. 모르는 근거는 null(연결하지 않음) */
export function linkBasisOf(protoBasis: string): LinkBasis | null {
  if (protoBasis === 'jibun_table' || protoBasis === 'manual_review') return 'parcel_table';
  if (protoBasis === 'map_reading') return 'map_reading';
  if (protoBasis === 'representative_only') return 'representative_only';
  return null;
}

const LINK_ORDER: LinkBasis[] = ['parcel_table', 'map_reading', 'representative_only'];

/**
 * 단지 ↔ 사업 연결. 사업의 필지 목록(project_parcels)이 있으면 그 PNU로, 없으면 대표 지번을 PNU로 바꿔 같은 PNU 단지를 잇는다.
 * 한 단지·사업에 근거가 여럿이면 가장 강한 것(필지 표 > 도면 읽기 > 대표 지번) 하나만 남긴다.
 */
export function linkComplexes(
  projects: readonly { project_key: string; representative_pnu: string | null }[],
  parcels: readonly { project_key: string; pnu: string; basis: string; verified?: boolean }[],
  complexes: readonly { complex_id: string; pnu: string | null }[],
): ComplexLink[] {
  const byPnu = new Map<string, string[]>();
  for (const c of complexes)
    if (c.pnu) byPnu.set(c.pnu, [...(byPnu.get(c.pnu) ?? []), c.complex_id]);
  const best = new Map<string, ComplexLink>();
  const put = (l: ComplexLink) => {
    const k = `${l.complex_id}|${l.project_key}`;
    const prev = best.get(k);
    if (!prev || LINK_ORDER.indexOf(l.link_basis) < LINK_ORDER.indexOf(prev.link_basis))
      best.set(k, l);
  };
  for (const p of projects) {
    const own = parcels.filter((x) => x.project_key === p.project_key);
    const list: { pnu: string; basis: LinkBasis; verified: boolean }[] = own.length
      ? own.flatMap((x) => {
          const b = linkBasisOf(x.basis);
          return b ? [{ pnu: x.pnu, basis: b, verified: x.verified === true }] : [];
        })
      : p.representative_pnu
        ? [{ pnu: p.representative_pnu, basis: 'representative_only' as const, verified: false }]
        : [];
    for (const { pnu, basis, verified } of list)
      for (const cid of byPnu.get(pnu) ?? [])
        put({ complex_id: cid, project_key: p.project_key, link_basis: basis, pnu, verified });
  }
  return [...best.values()].sort(
    (a, b) =>
      a.project_key.localeCompare(b.project_key) || a.complex_id.localeCompare(b.complex_id),
  );
}

/** 파일 어디에든 좌표 키가 있는지(있으면 경로 목록) */
export const COORD_KEYS = ['lat', 'lon', 'coord_source'] as const;
export function findCoordKeys(v: unknown, p = ''): string[] {
  if (Array.isArray(v)) return v.flatMap((x, i) => findCoordKeys(x, `${p}[${i}]`));
  if (v && typeof v === 'object')
    return Object.entries(v).flatMap(([k, x]) => [
      ...((COORD_KEYS as readonly string[]).includes(k) ? [`${p}.${k}`] : []),
      ...findCoordKeys(x, `${p}.${k}`),
    ]);
  return [];
}

const parseFactValue = (v: string | null): string | number | null => {
  if (v === null) return null;
  try {
    const x: unknown = JSON.parse(v);
    return typeof x === 'string' || typeof x === 'number' ? x : v;
  } catch {
    return v;
  }
};

/** review_queue.proposed(JSON 문자열) → 객체. 읽을 수 없으면 null */
function parseProposed(text: string | null): Record<string, unknown> | null {
  if (!text) return null;
  try {
    const v: unknown = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const dateOrNull = (s: string | null | undefined) =>
  s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;

export function transformGosi(input: TransformInput): TransformResult {
  const { db, bjd } = input;
  const warnings: string[] = [];
  const summaryNulled: TransformResult['summaryNulled'] = [];
  const excluded = {
    evidence_fail: 0,
    needs_review: 0,
    background_unranked: 0,
    manual_rejected: 0,
  };
  const rv = normalizeReview(input.review?.raw ?? null);
  warnings.push(...rv.warnings);
  const used = new Set<string>();
  const reviewCount = { accepted: 0, rejected: 0, skipped: 0 };
  const pending_review: PendingReview[] = [];
  const queue = new Map((db.review_queue ?? []).map((q) => [q.ref_key, q]));
  const extractions = [...input.extractions].sort(
    (a, b) => Number(a.doc_id.slice(1)) - Number(b.doc_id.slice(1)),
  );

  // 문서
  const dbDoc = new Map(db.documents.map((d) => [d.doc_id, d]));
  const documents: GosiDocument[] = extractions.map((x) => {
    const d = dbDoc.get(x.doc_id);
    return {
      doc_id: x.doc_id,
      title: x.document.title,
      short_title: d?.short_title ?? null,
      doc_kind: x.document.doc_kind ?? null,
      issuer: x.document.issuer ?? null,
      gosi_no: x.document.gosi_no ?? null,
      published_at: dateOrNull(x.document.published_at),
      source_name: d?.source_name ?? null,
      source_url: d?.source_url && /^https?:\/\//.test(d.source_url) ? d.source_url : null,
      extracted_at: x.extracted_at,
    };
  });

  // 항목
  const items: GosiItem[] = [];
  for (const x of extractions)
    for (const it of x.items) {
      if (db.evidence_ok[it.item_key] !== true) {
        excluded.evidence_fail++;
        continue;
      }
      let review: GosiItem['review'] = null;
      let scopeType = it.scope_type;
      let scopeRef = [...it.scope_ref];
      let tier = it.tier;
      if (it.needs_review) {
        const d = rv.entries.get(it.item_key);
        if (d) used.add(it.item_key);
        if (d?.decision === 'reject') {
          excluded.manual_rejected++;
          reviewCount.rejected++;
          continue;
        }
        if (!d || d.decision === 'skip') {
          if (d) reviewCount.skipped++;
          excluded.needs_review++;
          const q = queue.get(it.item_key);
          const proposed = parseProposed(q?.proposed ?? null);
          pending_review.push({
            key: it.item_key,
            item_type: it.item_type,
            review_kind: q?.item_type ?? null,
            title: it.title,
            reason: q?.reason ?? '검수 필요로 표시된 항목',
            evidence: it.evidence,
            doc_id: x.doc_id,
            doc_title: x.document.title ?? null,
            gosi_no: x.document.gosi_no ?? null,
            published_at: dateOrNull(x.document.published_at),
            pdf_page: it.pdf_page,
            page_path: db.page_paths?.[`${x.doc_id}:${it.pdf_page}`] ?? null,
            proposed,
            tier: it.tier,
            scope_type: it.scope_type,
            scope_ref: [...it.scope_ref],
          });
          continue;
        }
        reviewCount.accepted++;
        if (d.fix?.scope_type) scopeType = d.fix.scope_type;
        if (d.fix?.scope_ref) scopeRef = d.fix.scope_ref;
        if (d.fix?.tier) tier = d.fix.tier;
        review = {
          state: 'manual_accepted',
          checked_on: d.checked_on,
          note: d.note,
          fixed: d.fix !== null,
        };
      }
      if (
        !review &&
        it.tier === 'background' &&
        (it.reference_rank === null || it.reference_rank === undefined)
      ) {
        excluded.background_unranked++;
        continue;
      }
      const sc = expandScope(scopeType, scopeRef, bjd);
      if (sc.basis !== 'city_wide' && sc.bjd_codes.length === 0)
        warnings.push(
          `${it.item_key}: 범위(${scopeType} ${scopeRef.join(',')})를 강남구 법정동에 붙이지 못했어요`,
        );
      let summary = it.summary ?? null;
      if (summary) {
        const words = forbiddenIn(summary);
        if (words.length) {
          summaryNulled.push({ item_key: it.item_key, words });
          warnings.push(
            `${it.item_key}: summary에 쓰면 안 되는 말(${words.join(', ')})이 있어 null로 바꿨어요`,
          );
          summary = null;
        }
      }
      items.push({
        item_key: it.item_key,
        doc_id: x.doc_id,
        item_type: it.item_type,
        title: it.title,
        summary,
        tier,
        tier_class: tier === 'applies' ? it.tier_class : null,
        effective_from: dateOrNull(it.effective_from),
        effective_to: dateOrNull(it.effective_to),
        target_note: it.target_note ?? null,
        pdf_page: it.pdf_page,
        evidence: it.evidence,
        scope_type: scopeType,
        scope_ref: scopeRef,
        scope_note: it.scope_note ?? null,
        scope_basis: sc.basis,
        bjd_codes: sc.bjd_codes,
        review,
      });
    }

  // 사업
  const dbProj = new Map(db.projects.map((p) => [p.project_key, p]));
  const labelOf = (type: string, code: string) =>
    input.stageLabels?.find((s) => s.project_type === type && s.code === code)?.title ?? null;
  const projects: GosiProject[] = [];
  const repPnu: { project_key: string; representative_pnu: string | null }[] = [];
  for (const x of extractions)
    for (const p of x.projects) {
      const d = dbProj.get(p.project_key);
      if (!d) {
        warnings.push(`${p.project_key}: 프로토타입 DB에 단계 정보가 없어 가져오지 않았어요`);
        continue;
      }
      repPnu.push({
        project_key: p.project_key,
        representative_pnu: p.representative_jibun ? jibunToPnu(p.representative_jibun, bjd) : null,
      });
      const facts = db.facts
        .filter((f) => f.project_key === p.project_key && f.evidence_ok)
        .sort((a, b) => a.seq - b.seq)
        .map((f) => ({
          label: f.label,
          value: parseFactValue(f.value),
          unit: f.unit,
          evidence: f.evidence,
          pdf_page: f.pdf_page,
        }));
      const deadlines: GosiDeadline[] = (p.deadlines ?? []).map((dl) => ({
        kind: dl.kind,
        title: dl.title,
        starts_on: dateOrNull(dl.starts_on),
        due_on: dl.due_on,
        how_to_submit: dl.how_to_submit ?? null,
        places: dl.places ?? [],
        evidence: dl.evidence ?? null,
        pdf_page: dl.pdf_page ?? null,
      }));
      projects.push({
        project_key: p.project_key,
        name: p.name,
        aliases: p.aliases ?? [],
        project_type: p.project_type,
        track: d.track,
        bjd_code: d.bjd_code,
        sub_stage_code: d.sub_stage_code,
        stage_label: labelOf(p.project_type, d.sub_stage_code),
        stage_as_of: d.stage_as_of,
        sub_status: d.sub_status,
        stage_note: d.stage_note,
        area_m2: p.area_m2?.value ?? null,
        location_text: p.location_text ?? null,
        land_use: p.land_use?.value ?? null,
        deadlines,
        related_history: (p.related_history ?? []).map((h) => ({
          label: h.label,
          date: dateOrNull(h.date),
          gosi_no: h.gosi_no ?? null,
          evidence: h.evidence ?? null,
          pdf_page: h.pdf_page ?? null,
        })),
        facts,
        doc_id: d.stage_doc_id ?? x.doc_id,
      });
    }

  // 법정동별 묶음
  const by_bjd: GosiFile['by_bjd'] = {};
  for (const b of bjd) by_bjd[b.bjd_code] = { item_keys: [], project_keys: [] };
  for (const it of items) for (const c of it.bjd_codes) by_bjd[c]?.item_keys.push(it.item_key);
  for (const p of projects) by_bjd[p.bjd_code]?.project_keys.push(p.project_key);
  const city_wide = items.filter((i) => i.scope_basis === 'city_wide').map((i) => i.item_key);

  const complex_links = linkComplexes(
    repPnu,
    db.parcels.filter((x) => projects.some((p) => p.project_key === x.project_key)),
    input.complexes,
  );

  for (const k of rv.entries.keys())
    if (!used.has(k)) warnings.push(`검수 양식의 ${k}는 검수 대기 목록에 없어 무시했어요`);

  const ex = extractions.map((x) => x.extracted_at).sort();
  return {
    file: {
      generated_at: input.generatedAt,
      built_on: input.builtOn,
      source: {
        repo: input.repo,
        commit: input.commit,
        extracted_at: { from: ex[0] ?? '', to: ex.at(-1) ?? '' },
        db_build_at: db.build_at,
        stage_labels_from: input.stageLabels ? input.stageLabelsFrom : null,
      },
      documents,
      items,
      projects,
      by_bjd,
      city_wide,
      complex_links,
      pending_review,
      coverage: gosiCoverage({ documents, items, projects, by_bjd, pending_review }, bjd.length),
      excluded,
      review: { file: input.review?.file ?? null, ...reviewCount },
    },
    warnings,
    summaryNulled,
  };
}
