/**
 * P57 D197 평면도 기록(data-src/manual/floorplans.yaml) 형식·검사·결과 파일(public/data/gangnam/complex-floorplans.json). 순수 — 파일 읽기는 scripts/media/io.ts.
 *
 * 검사(실패면 결과 파일을 쓰지 않는다): ① 형식 ② complex_id가 단지 자료에 있음 ③ exclusive_m2가 그 단지 평형 줄 중 하나와 ±0.5㎡ 안(아니면 가장 가까운 값 표시)
 *   ④ source_url이 https:// ⑤ 권리(link_only + image → 실패, kogl_1·permission → image·sha256 필수, permission → 허락 기록 by·on·scope 필수, 이미지 파일이 있어야 함)
 *   ⑥ complex_id + exclusive_m2 + source_url 중복 금지 ⑦ added_by: claude면 confirmed: true에 영현 확인 기록(confirmed_by·checked_on, P63-0 D242 — scripts/media/confirm.ts)이 함께(평면도는 Claude가 넣지 않지만 규칙은 같음, D200).
 */
import { z } from 'zod';
import { ADDED_BY, MEDIA_RIGHTS, isHttps, matchArea, type FloorplanOut, type FloorplansFile } from '../../src/domain/media';
import { confirmationErrors } from './confirm';
import { todaySeoul as todaySeoulIso } from '../future/io';

const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜는 YYYY-MM-DD');

export const FloorplanSchema = z.strictObject({
  complex_id: z.string().min(1),
  exclusive_m2: z.number().positive(),
  source_org: z.string().min(1),
  source_title: z.string().min(1),
  source_date: DateStr.nullable(),
  source_url: z.string().min(1),
  rights: z.enum(MEDIA_RIGHTS),
  /** public/floorplans/<파일> (kogl_1·permission만) */
  image: z.string().regex(/^public\/floorplans\/[^/]+$/, 'image는 public/floorplans/<파일>').nullable(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/, 'sha256은 소문자 16진수 64자').nullable(),
  permission: z.strictObject({ by: z.string().nullable(), on: DateStr.nullable(), scope: z.string().nullable() }).nullable(),
  added_by: z.enum(ADDED_BY),
  confirmed: z.boolean(),
  /** P63-0 D242 영현 확인 기록(confirmed: true일 때 claude 기록은 둘 다 필요) */
  confirmed_by: z.string().min(1).nullable().optional(),
  checked_on: DateStr.nullable().optional(),
  added_on: DateStr,
});
export type Floorplan = z.infer<typeof FloorplanSchema>;

export const FloorplansYamlSchema = z.strictObject({
  version: z.literal(1),
  floorplans: z.array(FloorplanSchema).nullable().transform((x) => x ?? []),
});

export interface FloorplanCheckInput {
  /** YAML을 읽은 값 */
  raw: unknown;
  /** 단지 id → 평형 줄 전용면적(㎡) 목록(complex-areas.json) */
  areasOf: (complexId: string) => readonly number[] | null;
  /** public/floorplans/ 안 파일 이름 */
  imageFiles: readonly string[];
  /** P63-0 D242 checked_on이 이 날보다 뒤면 실패(없으면 서울 오늘) */
  today?: string;
}

export function checkFloorplans(inp: FloorplanCheckInput): { errors: string[]; floorplans: Floorplan[] } {
  const p = FloorplansYamlSchema.safeParse(inp.raw);
  if (!p.success) return { errors: p.error.issues.map((i) => `floorplans.yaml 형식: ${i.path.join('.') || '(전체)'} — ${i.message}`), floorplans: [] };
  const errors: string[] = [];
  const seen = new Set<string>();
  const used = new Set<string>();
  p.data.floorplans.forEach((f, i) => {
    const l = `floorplans.yaml [${i}] ${f.complex_id} ${f.exclusive_m2}㎡`;
    const areas = inp.areasOf(f.complex_id);
    if (areas === null) errors.push(`${l}: complex_id가 단지 자료에 없어요`);
    else {
      const m = matchArea(f.exclusive_m2, areas);
      if (m.match === null) errors.push(`${l}: 전용면적이 평형 줄과 ±0.5㎡ 안에서 맞지 않아요(가장 가까운 값 ${m.nearest ?? '없음'}㎡)`);
    }
    if (!isHttps(f.source_url)) errors.push(`${l}: source_url은 https://로 시작해야 해요`);
    if (f.rights === 'link_only' && f.image) errors.push(`${l}: link_only인데 이미지(image)가 있어요`);
    if (f.rights !== 'link_only') {
      if (!f.image) errors.push(`${l}: ${f.rights}면 이미지 파일(image)이 있어야 해요`);
      if (!f.sha256) errors.push(`${l}: ${f.rights}면 sha256이 있어야 해요`);
    }
    if (f.rights === 'permission' && (!f.permission || !f.permission.by || !f.permission.on || !f.permission.scope))
      errors.push(`${l}: permission인데 허락 기록(누가·언제·범위)이 비었어요`);
    if (f.image) {
      const file = f.image.slice('public/floorplans/'.length);
      used.add(file);
      if (!inp.imageFiles.includes(file)) errors.push(`${l}: 이미지 파일 ${f.image}가 없어요`);
    }
    const key = `${f.complex_id}|${f.exclusive_m2}|${f.source_url}`;
    if (seen.has(key)) errors.push(`${l}: 같은 단지·전용면적·주소 기록이 이미 있어요`);
    seen.add(key);
    errors.push(...confirmationErrors(l, f, inp.today ?? todaySeoulIso()));
  });
  for (const f of inp.imageFiles) if (!used.has(f)) errors.push(`public/floorplans/${f}: floorplans.yaml에 없는 이미지 파일이에요`);
  return { errors, floorplans: p.data.floorplans };
}

/** 검사를 통과한 기록 → 결과 파일(단지별, 같은 입력이면 같은 글 — 실행 시각 없음) */
export function floorplansFile(list: readonly Floorplan[]): FloorplansFile {
  const complexes: Record<string, FloorplanOut[]> = {};
  for (const f of [...list].sort((a, b) => (a.complex_id < b.complex_id ? -1 : a.complex_id > b.complex_id ? 1 : a.exclusive_m2 - b.exclusive_m2))) {
    (complexes[f.complex_id] ??= []).push({
      exclusive_m2: f.exclusive_m2,
      source_org: f.source_org,
      source_title: f.source_title,
      source_date: f.source_date,
      source_url: f.source_url,
      rights: f.rights,
      image: f.rights === 'link_only' ? null : f.image,
      confirmed: f.confirmed,
    });
  }
  return { source: 'data-src/manual/floorplans.yaml', version: 1, complexes };
}

export const floorplansFileText = (f: FloorplansFile): string => `${JSON.stringify(f, null, 2)}\n`;
