/**
 * DS5-4 A 정비사업 원자료(OA-22856 xlsx) → 강남구 사업 목록 · 단지와 잇기(순수 함수, 네트워크 없음).
 * 잇기 규칙(D495):
 *  - 이 단지의 사업: 사업에 구역 경계(미래 사업 고시 도형)가 있으면 단지 점이 경계 **안**일 때만. 경계가 없으면 사업 지번(PNU)과 단지 PNU가 같을 때만.
 *    이름이 비슷한 것만으로는 잇지 않는다. 한 단지에 사업이 둘 이상 걸리면 잇지 않고 ambiguous에 적는다.
 *  - 근처 사업: 단지 점 → 구역 경계(없으면 사업 대표점)까지 직선거리 1km 안, 가까운 순 최대 3개(같으면 이름 가나다). 이 단지의 사업은 뺀다.
 */
import { strFromU8, unzipSync } from 'fflate';
import type { MultiPolygon, Polygon } from 'geojson';
import { haversineM } from '../../src/engine/geoDistance';
import { redevKindOf, stageBySource } from '../../src/domain/redevelopmentStages';
import type { RedevFile, RedevProject } from '../../src/data/redev';
import { distToAreaM, inPolygon, parcelCenter, polysOf } from '../points/fill';

export const REDEV_RULE = { nearM: 1000, nearMax: 3 } as const;

export type Row = Record<string, string>;

/** xlsx(시트 하나) → 줄 목록(열 글자 → 글). 첫 시트 이름도 돌려준다 */
export function readXlsx(buf: Uint8Array): { sheet: string; rows: Row[] } {
  const z = unzipSync(buf);
  const ssXml = z['xl/sharedStrings.xml'] ? strFromU8(z['xl/sharedStrings.xml']) : '';
  const ss = [...ssXml.matchAll(/<si>(.*?)<\/si>/gs)].map((m) => [...m[1]!.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((x) => x[1]).join(''));
  const wb = strFromU8(z['xl/workbook.xml']!);
  const sheet = /<sheet [^>]*name="([^"]*)"/.exec(wb)?.[1] ?? '';
  const x = strFromU8(z['xl/worksheets/sheet1.xml']!);
  const rows = [...x.matchAll(/<row[^>]*>(.*?)<\/row>/gs)].map((r) =>
    Object.fromEntries(
      [...r[1]!.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)].map((c) => {
        const v = /<v>(.*?)<\/v>/s.exec(c[3] ?? '');
        const is = /<t[^>]*>(.*?)<\/t>/s.exec(c[3] ?? '');
        let val = v ? v[1]! : is ? is[1]! : '';
        if (/t="s"/.test(c[2] ?? '')) val = ss[Number(val)] ?? '';
        return [c[1]!, decodeXml(val).trim()];
      }),
    ),
  );
  return { sheet: decodeXml(sheet), rows };
}
const decodeXml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** 엑셀 날짜 일련번호 → YYYY-MM-DD(숫자가 아니면 null) */
export function excelDate(v: string | undefined): string | null {
  if (!v || !/^\d+(\.\d+)?$/.test(v)) return null;
  const n = Math.floor(Number(v));
  if (n < 1000) return null;
  const d = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
  return d.toISOString().slice(0, 10);
}

/** 시트 이름 "`26.6월말 기준_…" → "2026-06-30"(못 읽으면 null) */
export function sheetAsOf(sheet: string): string | null {
  const m = /(\d{2})\.(\d{1,2})월말/.exec(sheet);
  if (!m) return null;
  const y = 2000 + Number(m[1]);
  const mo = Number(m[2]);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return `${y}-${String(mo).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
}

/** "청담동65,삼성동53-2" · "도곡동934-10" · "반포동591-1외5" → PNU 목록(강남구 동 이름만, '외n'은 적힌 지번만) */
export function pnusOf(jibunText: string, dongCode: (name: string) => string | null): string[] {
  const out: string[] = [];
  let lastDong: string | null = null;
  for (const raw of jibunText.split(/[,，]/)) {
    const part = raw.replace(/외\s*\d+.*$/, '').replace(/\s+/g, '');
    const m = /^(?:([가-힣0-9]+?동))?(산)?(\d+)(?:-(\d+))?/.exec(part);
    if (!m) continue;
    const dong: string | null = m[1] ?? lastDong;
    if (!dong) continue;
    lastDong = dong;
    const code = dongCode(dong);
    if (!code) continue;
    out.push(`${code}${m[2] ? '2' : '1'}${m[3]!.padStart(4, '0')}${(m[4] ?? '0').padStart(4, '0')}`);
  }
  return [...new Set(out)];
}

export interface ZoneIn {
  id: string;
  geometry: Polygon | MultiPolygon;
  official_url: string | null;
}

/** 원자료 줄 → 강남구 사업 목록(단계 표에 없는 단계 이름은 unknownStages로) */
export function projectsOf(
  rows: readonly Row[],
  args: { dongCode: (name: string) => string | null; gis: (pnu: string) => { lng: number; lat: number } | null; zones: readonly ZoneIn[] },
): { projects: RedevProject[]; unknownStages: string[] } {
  const unknown = new Set<string>();
  const projects: RedevProject[] = [];
  for (const r of rows) {
    if (r['C'] !== '강남구' || !r['D']) continue;
    const stageSource = r['J'] ?? '';
    const st = stageSource ? stageBySource(stageSource) : null;
    if (stageSource && !st) unknown.add(stageSource);
    const date = st?.dateCol ? excelDate(r[st.dateCol]) : null;
    const pnus = pnusOf(r['E'] ?? '', args.dongCode);
    // 대표점: 지번의 GIS 건물 중심점(첫 번째로 있는 것) → 그 점이 든 구역 경계가 있으면 그 구역
    let point: { lng: number; lat: number } | null = null;
    let basis: RedevProject['point_basis'] = null;
    for (const p of pnus) {
      const g = args.gis(p);
      if (g) {
        point = g;
        basis = 'gis_center';
        break;
      }
    }
    const zone = point ? args.zones.find((z) => polysOf(z.geometry).some((pl) => inPolygon([point!.lng, point!.lat], pl))) : undefined;
    if (zone) {
      const c = parcelCenter(zone.geometry);
      if (c) {
        point = { lng: c.lng, lat: c.lat };
        basis = 'zone';
      }
    }
    projects.push({
      id: `oa22856-${r['A'] || r['B']}`,
      name: r['D']!,
      kind: redevKindOf(r['I'] ?? ''),
      type_source: r['I'] ?? '',
      stage_source: stageSource,
      stage_code: st?.code ?? null,
      stage_date: date,
      stage_known: !!st && (!!date || st.dateCol === null),
      jibun_text: r['E'] ?? '',
      pnus,
      point,
      point_basis: basis,
      zone_id: zone?.id ?? null,
      official_url: zone?.official_url ?? null,
    });
  }
  return { projects: projects.sort((a, b) => a.id.localeCompare(b.id)), unknownStages: [...unknown].sort() };
}

export interface ComplexIn {
  id: string;
  pnus: readonly string[];
  point: { lng: number; lat: number } | null;
  /** 대표 사용승인일(YYYY-MM-DD) — 사업의 지금 단계 날짜보다 늦으면 그 사업으로 새로 지은 단지라 '이 단지의 사업'으로 잇지 않는다(D495) */
  approved?: string | null;
}

/** 단지 ↔ 사업 잇기(위 규칙). 사업이 대표점을 못 얻었으면 PNU로 이어진 단지 점을 대표점으로 쓴다(complex_point) */
export function linkProjects(input: RedevProject[], complexes: readonly ComplexIn[], zones: readonly ZoneIn[]): Pick<RedevFile, 'self' | 'near' | 'ambiguous'> & { projects: RedevProject[] } {
  const zoneById = new Map(zones.map((z) => [z.id, z]));
  // ① 대표점이 없는 사업: 지번(PNU)이 같은 단지 점의 가운데(단지들이 서로 300m 안일 때만)
  // ② 대표점이 고시 구역 경계 안이면 그 구역(거리·잇기 모두 경계 기준)
  const projects = input.map((p) => {
    let q = p;
    if (!q.point) {
      const pts = complexes.filter((c) => c.point && p.pnus.some((x) => c.pnus.includes(x))).map((c) => c.point!);
      const spread = pts.every((a) => pts.every((b) => haversineM(a.lng, a.lat, b.lng, b.lat) <= 300));
      if (pts.length && spread) {
        const round = (v: number) => Math.round(v * 1e6) / 1e6;
        q = { ...q, point: { lng: round(pts.reduce((s, x) => s + x.lng, 0) / pts.length), lat: round(pts.reduce((s, x) => s + x.lat, 0) / pts.length) }, point_basis: 'complex_point' };
      }
    }
    if (q.point && !q.zone_id) {
      const z = zones.find((zz) => polysOf(zz.geometry).some((pl) => inPolygon([q.point!.lng, q.point!.lat], pl)));
      const c = z ? parcelCenter(z.geometry) : null;
      if (z && c) q = { ...q, zone_id: z.id, point: { lng: c.lng, lat: c.lat }, point_basis: 'zone', official_url: z.official_url };
    }
    return q;
  });
  const selfCand = new Map<string, string[]>();
  for (const c of complexes)
    for (const p of projects) {
      const z = p.zone_id ? zoneById.get(p.zone_id) : undefined;
      const hit = z ? !!c.point && polysOf(z.geometry).some((pl) => inPolygon([c.point!.lng, c.point!.lat], pl)) : p.pnus.some((x) => c.pnus.includes(x));
      const builtAfter = !!c.approved && !!p.stage_date && c.approved > p.stage_date;
      if (hit && !builtAfter) (selfCand.get(c.id) ?? selfCand.set(c.id, []).get(c.id)!).push(p.id);
    }
  const self: Record<string, string> = {};
  const ambiguous: RedevFile['ambiguous'] = [];
  for (const [cx, ps] of [...selfCand].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (ps.length === 1) self[cx] = ps[0]!;
    else ambiguous.push({ cx_id: cx, projects: [...ps].sort() });
  }
  const out = projects;
  const near: RedevFile['near'] = {};
  for (const c of [...complexes].sort((a, b) => a.id.localeCompare(b.id))) {
    if (!c.point) continue;
    const list: { id: string; m: number; name: string }[] = [];
    for (const p of out) {
      if (self[c.id] === p.id) continue;
      const z = p.zone_id ? zoneById.get(p.zone_id) : undefined;
      const m = z ? distToAreaM([c.point.lng, c.point.lat], [z.geometry]) : p.point ? haversineM(c.point.lng, c.point.lat, p.point.lng, p.point.lat) : null;
      if (m === null || m > REDEV_RULE.nearM) continue;
      list.push({ id: p.id, m: Math.round(m), name: p.name });
    }
    list.sort((a, b) => a.m - b.m || a.name.localeCompare(b.name, 'ko'));
    if (list.length) near[c.id] = list.slice(0, REDEV_RULE.nearMax).map(({ id, m }) => ({ id, m }));
  }
  return { projects: out, self, near, ambiguous };
}
