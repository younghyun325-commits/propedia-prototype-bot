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
    note: z.string(),
    affects: z.array(z.string()),
  })
  .superRefine((g, ctx) => {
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

/** 관문이 이 모드에서 통과인가. 정식: confirmed만. 미리보기: confirmed 또는 (waived_preview + preview_waivable) */
export function gatePasses(g: Gate, mode: ReleaseMode): boolean {
  if (g.status === 'confirmed') return true;
  return mode === 'preview' && g.status === 'waived_preview' && g.preview_waivable;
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
}

export function releaseReport(root = ROOT, mode: ReleaseMode = 'release'): ReleaseReport {
  const gates = readGates(path.join(root, 'data-src', 'release-gates.yaml'));
  const open = gates.filter((g) => !gatePasses(g, mode));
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
  return { mode, gates, open, problems, ok: open.length === 0 && problems.length === 0 };
}

const STATUS_TEXT: Record<Gate['status'], string> = { open: '열림', confirmed: '확인', waived_preview: '미리보기 보류' };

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
      console.log(`${g.id} | ${st} | ${g.preview_waivable ? '가능' : '불가'} | ${gatePasses(g, mode) ? '통과' : '막음'} | ${g.title}`);
    else console.log(`${g.id} | ${st} | ${g.title} | ${g.affects.join(', ')}`);
  }
  if (mode === 'preview') {
    const hard = r.open.filter((g) => !g.preview_waivable);
    const soft = r.open.filter((g) => g.preview_waivable);
    console.log(`\n미리보기에서 막는 관문 ${r.open.length}/${r.gates.length}`);
    if (hard.length) console.log(`- 보류 불가(confirmed 필요): ${hard.map((g) => g.id).join(', ')}`);
    if (soft.length) console.log(`- 보류 가능, 아직 확인·보류 안 함(docs/review/GATES.md 답 필요): ${soft.map((g) => g.id).join(', ')}`);
  } else console.log(`\n열린 관문 ${r.open.length}/${r.gates.length}`);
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
