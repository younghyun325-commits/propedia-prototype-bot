/**
 * P20 E-2 `npm run check:release` — 배포 직전 마지막 확인(점검만, 배포하지 않음).
 *  1) data-src/release-gates.yaml의 관문(HUMAN_TODO 배포 전 필수 H-01~H-14·H-51)을 표로 출력. 열린 관문이 하나라도 있으면 실패.
 *  2) 관문과 상관없이 늘: dist에 /dev 화면·프리셋·vendor 코드가 없음(check:dist의 checkDist 재사용), dist·public/data에 키 값이 없음
 *     (check:secrets의 findSecretsInDir 재사용), H-03이 열려 있거나 결정이 '표시하지 않음'(P24)인데 dist의 brokers-detail.json에 대표자(rep_name) 값이 있으면 막힘.
 * 일반 npm test·CI에는 넣지 않는다(열린 관문이 있으면 늘 실패하므로). 먼저 npm run build.
 *
 * P25 D 미리보기 배포 기준 `npm run check:release -- --preview`:
 *  - 관문 통과 = confirmed 또는 (waived_preview 이고 preview_waivable true). 그 밖은 '미리보기에서 막는 관문'.
 *  - 추가 검사는 정식과 같고, 미리보기 필수 설정으로 루트 vercel.json에 `X-Robots-Tag: noindex`가 있어야 한다(파일은 고치지 않음).
 *    P26: 실제 응답 헤더에 실리는 것은 루트 파일뿐이라 docs/vercel.json.draft는 인정하지 않는다.
 *  - 정식(옵션 없음)은 지금과 같다: confirmed가 아니면(waived_preview 포함) 모두 열린 관문.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { z } from 'zod';
import { checkDist } from './check-dist';
import { collectSecrets, findSecretsInDir } from './check-dist-secrets';
import { PERSONA_RULES_FILE, TYPE_LENSES_FILE, lensesNeedReview, needsReview } from './personaRules/check';

const ROOT = process.cwd();
export const GATES_PATH = path.join(ROOT, 'data-src', 'release-gates.yaml');

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const GateSchema = z
  .strictObject({
    id: z.string().regex(/^H-\d{2}$/),
    title: z.string().min(1),
    /** P25 D 미리보기 배포에서 보류할 수 있는가(판단 근거 docs/review/GATES.md) */
    preview_waivable: z.boolean(),
    status: z.enum(['open', 'confirmed', 'waived_preview']),
    confirmed_on: Day.nullable(),
    confirmed_by: z.string().min(1).nullable(),
    /** P25 D status: waived_preview일 때 필수 */
    waived_on: Day.nullable().optional(),
    waived_by: z.string().min(1).nullable().optional(),
    reason: z.string().min(1).nullable().optional(),
    /**
     * P36 B-5 열려 있어도 이 조건을 기계로 확인하면 미리보기를 막지 않는다(정식 공개는 그대로 막음). preview_waivable true인 관문만.
     *  - no_rendering_images: public/renderings/에 이미지 파일이 0개(H-55 조감도·이미지 권리)
     *  - future_review_marked: future-projects.json의 모든 사업과 future-buildings.geojson의 모든 도형에 검토 상태가 들어 있음(H-56 미래 건물 검토 — 화면이 "검토 전"을 붙일 수 있게)
     *  - persona_rules_no_unverified_text: P53 data/rules/persona-rules.yaml에 문장(my_case)이 있는데 확인 전(verified false)인 규칙이 0개(H-57)
     *  - land_price_source_verified: P58 data-src/land-price/SOURCE.json verified true + checked_on(H-60 공시지가 데이터 확인)
     *  - massing_confirmed: P60 public/data/massing/index.json의 모든 계획 모형이 confirmed true(H-61, 모형이 0개면 통과)
     */
    preview_condition: z.enum(['no_rendering_images', 'future_review_marked', 'persona_rules_no_unverified_text', 'land_price_source_verified', 'massing_confirmed']).optional(),
    note: z.string(),
    affects: z.array(z.string()),
  })
  .superRefine((g, ctx) => {
    if (g.preview_condition && !g.preview_waivable)
      ctx.addIssue({ code: 'custom', message: `${g.id}: preview_condition은 preview_waivable true인 관문만 쓸 수 있어요` });
    if (g.status === 'confirmed' && (!g.confirmed_on || !g.confirmed_by))
      ctx.addIssue({ code: 'custom', message: `${g.id}: confirmed면 confirmed_on·confirmed_by가 필요해요` });
    if (g.status === 'waived_preview') {
      if (!g.waived_on || !g.waived_by || !g.reason)
        ctx.addIssue({ code: 'custom', message: `${g.id}: waived_preview면 waived_on·waived_by·reason이 필요해요` });
      if (!g.preview_waivable)
        ctx.addIssue({ code: 'custom', message: `${g.id}: preview_waivable이 false라 미리보기에서도 보류할 수 없어요(waived_preview 불가)` });
    }
  });
export const GatesSchema = z.array(GateSchema);
export type Gate = z.infer<typeof GateSchema>;

export function readGates(file = GATES_PATH): Gate[] {
  return GatesSchema.parse(YAML.parse(fs.readFileSync(file, 'utf8')));
}

/** dist의 brokers-detail.json에 대표자 값이 있는지 */
export function distHasRepName(distDir: string): boolean {
  const f = path.join(distDir, 'data', 'gangnam', 'brokers-detail.json');
  if (!fs.existsSync(f)) return false;
  const j = JSON.parse(fs.readFileSync(f, 'utf8')) as { fields: string[]; details: Record<string, unknown[]> };
  const i = j.fields.indexOf('rep_name');
  return i >= 0 && Object.values(j.details).some((d) => typeof d[i] === 'string' && d[i] !== '');
}

export type ReleaseMode = 'release' | 'preview';

export type PreviewCondition = NonNullable<Gate['preview_condition']>;

/**
 * 관문이 이 모드에서 통과인가. 정식: confirmed만. 미리보기: confirmed 또는 (waived_preview + preview_waivable)
 * 또는 (P36 B-5) preview_condition이 있고 그 조건을 기계로 확인함(conditionsMet).
 */
export function gatePasses(g: Gate, mode: ReleaseMode, conditionsMet: ReadonlySet<PreviewCondition> = new Set()): boolean {
  if (g.status === 'confirmed') return true;
  if (mode !== 'preview' || !g.preview_waivable) return false;
  if (g.status === 'waived_preview') return true;
  return !!g.preview_condition && conditionsMet.has(g.preview_condition);
}

/** P36 B-5 미리보기 조건 확인(파일만 읽음) */
export function previewConditions(root = ROOT): { met: Set<PreviewCondition>; notes: string[] } {
  const met = new Set<PreviewCondition>();
  const notes: string[] = [];
  const rdir = path.join(root, 'public', 'renderings');
  const images = fs.existsSync(rdir) ? fs.readdirSync(rdir).filter((f) => !f.startsWith('.')) : [];
  if (images.length === 0) met.add('no_rendering_images');
  else notes.push(`조감도·이미지 파일 ${images.length}개(H-55가 열려 있으면 미리보기도 막음)`);
  const pj = path.join(root, 'public', 'data', 'gangnam', 'future-projects.json');
  const bj = path.join(root, 'public', 'data', 'gangnam', 'future-buildings.geojson');
  const STATUSES = ['검토 전', '검토 끝'];
  if (!fs.existsSync(pj) || !fs.existsSync(bj)) notes.push('미래 자료 결과 파일이 없어요(npm run future:build)');
  else {
    const p = JSON.parse(fs.readFileSync(pj, 'utf8')) as { projects: { review?: { status?: string } }[] };
    const b = JSON.parse(fs.readFileSync(bj, 'utf8')) as { features: { properties: { review_status?: string } }[] };
    const ok =
      p.projects.every((x) => STATUSES.includes(x.review?.status ?? '')) && b.features.every((f) => STATUSES.includes(f.properties.review_status ?? ''));
    if (ok) met.add('future_review_marked');
    else notes.push('미래 자료 결과 파일에 검토 상태가 빠진 사업·도형이 있어요');
  }
  // P53 4-4 H-57: 목적별 규칙 문장(my_case)이 있는데 확인 전이면 미리보기를 막는다(문장이 비어 있으면 막지 않음)
  const pr = path.join(root, ...PERSONA_RULES_FILE);
  if (!fs.existsSync(pr)) notes.push('목적별 규칙 파일이 없어요(data/rules/persona-rules.yaml)');
  else {
    let review: string[];
    try {
      review = needsReview(YAML.parse(fs.readFileSync(pr, 'utf8')));
    } catch {
      review = ['(읽지 못함)'];
    }
    // P55 D189: 유형 칩 설명(type-lenses.yaml)도 같은 관문(파일이 있을 때만)
    const lf = path.join(root, ...TYPE_LENSES_FILE);
    if (fs.existsSync(lf)) {
      try {
        review = [...review, ...lensesNeedReview(YAML.parse(fs.readFileSync(lf, 'utf8')))];
      } catch {
        review = [...review, '(type-lenses 읽지 못함)'];
      }
    }
    if (review.length === 0) met.add('persona_rules_no_unverified_text');
    else notes.push(`목적별 규칙 중 문장이 있는데 확인 전인 규칙 ${review.length}개(H-57): ${review.join(', ')}`);
  }
  // P58 3-7 H-60: 공시지가 받은 기록(SOURCE.json)에 영현 확인이 적혀 있어야 미리보기도 통과
  const lp = path.join(root, 'data-src', 'land-price', 'SOURCE.json');
  if (!fs.existsSync(lp)) notes.push('공시지가 받은 기록이 없어요(data-src/land-price/SOURCE.json — npm run fetch:land-price)');
  else {
    let s: { verified?: unknown; checked_on?: unknown } = {};
    try {
      s = JSON.parse(fs.readFileSync(lp, 'utf8')) as typeof s;
    } catch {
      /* 읽지 못하면 확인 전 */
    }
    if (s.verified === true && typeof s.checked_on === 'string' && s.checked_on) met.add('land_price_source_verified');
    else notes.push('공시지가 자료 확인 전(H-60): data-src/land-price/SOURCE.json verified false');
  }
  // P60 H-61: 계획 모형 목록의 모든 모형이 영현 확인(confirmed true)이어야 미리보기도 통과(모형 0개면 통과)
  const mi = path.join(root, 'public', 'data', 'massing', 'index.json');
  let models: { project: string; confirmed: boolean }[] = [];
  try {
    models = fs.existsSync(mi) ? ((JSON.parse(fs.readFileSync(mi, 'utf8')) as { projects?: typeof models }).projects ?? []) : [];
  } catch {
    models = [{ project: '(index.json 읽지 못함)', confirmed: false }];
  }
  const unconfirmed = models.filter((m) => m.confirmed !== true).map((m) => m.project);
  if (unconfirmed.length === 0) met.add('massing_confirmed');
  else notes.push(`계획 모형 확인 전(H-61): ${unconfirmed.join(', ')}`);
  return { met, notes };
}

/** 미리보기 필수 설정: 응답 헤더에 X-Robots-Tag noindex. P26부터 루트 vercel.json만 본다(초안은 배포에 쓰이지 않음) */
export const NOINDEX_FILES = ['vercel.json'] as const;
export function hasNoindexHeader(file: string): boolean {
  if (!fs.existsSync(file)) return false;
  let j: unknown;
  try {
    j = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return false;
  }
  const headers = (j as { headers?: { headers?: { key?: string; value?: string }[] }[] }).headers ?? [];
  return headers.some((h) =>
    (h.headers ?? []).some((x) => (x.key ?? '').toLowerCase() === 'x-robots-tag' && /noindex/i.test(x.value ?? '')),
  );
}

export interface ReleaseReport {
  mode: ReleaseMode;
  gates: Gate[];
  /** 이 모드에서 통과하지 못한 관문 */
  open: Gate[];
  problems: string[];
  ok: boolean;
  /** P36 B-5 미리보기 조건 확인 결과 */
  conditions: { met: Set<PreviewCondition>; notes: string[] };
}

export function releaseReport(root = ROOT, mode: ReleaseMode = 'release'): ReleaseReport {
  const gates = readGates(path.join(root, 'data-src', 'release-gates.yaml'));
  const conds = previewConditions(root);
  const open = gates.filter((g) => !gatePasses(g, mode, conds.met));
  const problems: string[] = [];
  if (mode === 'preview' && !NOINDEX_FILES.some((f) => hasNoindexHeader(path.join(root, f))))
    problems.push('미리보기 필수 설정: 루트 vercel.json에 X-Robots-Tag noindex 헤더가 없어요(docs/vercel.json.draft는 배포에 쓰이지 않아 인정하지 않아요, 파일은 고치지 않았어요)');
  const dist = path.join(root, 'dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) problems.push('dist가 없어요(먼저 npm run build)');
  else {
    for (const h of checkDist(dist)) problems.push(`dist: ${h.file} — ${h.why}${h.needle ? ` (${h.needle})` : ''}`);
    // P24 C: H-03이 열려 있거나 결정이 '표시하지 않음'(D7-a)이면 dist에 대표자 이름이 있으면 안 된다
    const h03 = gates.find((g) => g.id === 'H-03');
    const repHidden = !h03 || h03.status === 'open' || h03.note.includes('표시하지 않음');
    if (repHidden && distHasRepName(dist))
      problems.push('막힘: H-03(대표자 성명 표시 범위)이 열려 있거나 "표시하지 않음"인데 dist/data/gangnam/brokers-detail.json에 대표자 이름이 있어요 → npm run build:brokers(기본으로 뺌) 후 다시 빌드');
  }
  const secrets = collectSecrets();
  for (const dir of [dist, path.join(root, 'public', 'data')])
    for (const h of findSecretsInDir(dir, secrets)) problems.push(`키 값 발견: ${path.relative(root, dir)}/${h.file} (${h.key})`);
  if (fs.existsSync(path.join(dist, 'vendor'))) problems.push('dist에 vendor 폴더가 있어요');
  return { mode, gates, open, problems, ok: open.length === 0 && problems.length === 0, conditions: conds };
}

const STATUS_TEXT: Record<Gate['status'], string> = { open: '열림', confirmed: '확인', waived_preview: '미리보기 보류' };

/** P63-2d 확인 방법(note)에 '일괄 승인'이 들어간 confirmed 관문 — 나중에 실제로 대조하면 바꿀 수 있게 수만 보여 준다(막지 않음, P64-4) */
export const BULK_APPROVAL_MARK = '일괄 승인';
export function bulkApprovedGates(gates: readonly Gate[]): Gate[] {
  return gates.filter((g) => g.status === 'confirmed' && g.note.includes(BULK_APPROVAL_MARK));
}

function main(): void {
  const mode: ReleaseMode = process.argv.includes('--preview') ? 'preview' : 'release';
  const r = releaseReport(ROOT, mode);
  const name = mode === 'preview' ? 'check:release --preview(미리보기 배포)' : 'check:release(정식 공개)';
  console.log(`${name} — 배포 관문(data-src/release-gates.yaml)`);
  console.log(mode === 'preview' ? '번호 | 상태 | 미리보기 보류 | 판정 | 제목' : '번호 | 상태 | 제목 | 영향 파일');
  for (const g of r.gates) {
    const st =
      g.status === 'confirmed'
        ? `확인 ${g.confirmed_on}`
        : g.status === 'waived_preview'
          ? `미리보기 보류 ${g.waived_on}`
          : STATUS_TEXT[g.status];
    if (mode === 'preview')
      console.log(
        `${g.id} | ${st} | ${g.preview_waivable ? '가능' : '불가'} | ${r.open.includes(g) ? '막음' : g.status === 'open' ? `통과(조건 ${g.preview_condition} 확인)` : '통과'} | ${g.title}`,
      );
    else console.log(`${g.id} | ${st} | ${g.title} | ${g.affects.join(', ')}`);
  }
  if (mode === 'preview') {
    const hard = r.open.filter((g) => !g.preview_waivable);
    const soft = r.open.filter((g) => g.preview_waivable);
    console.log(`\n미리보기에서 막는 관문 ${r.open.length}/${r.gates.length}`);
    for (const n of r.conditions.notes) console.log(`- 미리보기 조건: ${n}`);
    if (hard.length) console.log(`- 보류 불가(confirmed 필요): ${hard.map((g) => g.id).join(', ')}`);
    if (soft.length) console.log(`- 보류 가능, 아직 확인·보류 안 함(docs/review/GATES.md 답 필요): ${soft.map((g) => g.id).join(', ')}`);
  } else console.log(`\n열린 관문 ${r.open.length}/${r.gates.length}`);
  const bulk = bulkApprovedGates(r.gates);
  console.log(`일괄 승인으로 닫힌 관문 ${bulk.length}개${bulk.length ? `(${bulk.map((g) => g.id).join(', ')} — 실제 대조는 P64-4)` : ''}`);
  const extra =
    mode === 'preview' ? 'dist /dev·프리셋·vendor, 키 값, H-03 대표자, noindex 헤더' : 'dist /dev·프리셋·vendor, 키 값, H-03 대표자';
  console.log(
    r.problems.length
      ? `\n추가 검사 문제 ${r.problems.length}건:\n- ${r.problems.join('\n- ')}`
      : `\n추가 검사(${extra}): 문제 없음`,
  );
  if (!r.ok) {
    console.log(`\n${name} 실패(배포하지 마세요)`);
    process.exit(1);
  }
  console.log(`\n${name} 통과`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
