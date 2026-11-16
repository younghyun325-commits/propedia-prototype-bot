/**
 * P20 E-2 `npm run check:release` — 배포 직전 마지막 확인(점검만, 배포하지 않음).
 *  1) data-src/release-gates.yaml의 관문(HUMAN_TODO 배포 전 필수 H-01~H-14·H-51)을 표로 출력. 열린 관문이 하나라도 있으면 실패.
 *  2) 관문과 상관없이 늘: dist에 /dev 화면·프리셋·vendor 코드가 없음(check:dist의 checkDist 재사용), dist·public/data에 키 값이 없음
 *     (check:secrets의 findSecretsInDir 재사용), H-03이 열려 있거나 결정이 '표시하지 않음'(P24)인데 dist의 brokers-detail.json에 대표자(rep_name) 값이 있으면 막힘.
 * 일반 npm test·CI에는 넣지 않는다(열린 관문이 있으면 늘 실패하므로). 먼저 npm run build.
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
    status: z.enum(['open', 'confirmed']),
    confirmed_on: Day.nullable(),
    confirmed_by: z.string().min(1).nullable(),
    note: z.string(),
    affects: z.array(z.string()),
  })
  .superRefine((g, ctx) => {
    if (g.status === 'confirmed' && (!g.confirmed_on || !g.confirmed_by))
      ctx.addIssue({ code: 'custom', message: `${g.id}: confirmed면 confirmed_on·confirmed_by가 필요해요` });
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

export interface ReleaseReport {
  gates: Gate[];
  open: Gate[];
  problems: string[];
  ok: boolean;
}

export function releaseReport(root = ROOT): ReleaseReport {
  const gates = readGates(path.join(root, 'data-src', 'release-gates.yaml'));
  const open = gates.filter((g) => g.status === 'open');
  const problems: string[] = [];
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
  return { gates, open, problems, ok: open.length === 0 && problems.length === 0 };
}

function main(): void {
  const r = releaseReport();
  const pad = (s: string, n: number) => s + ' '.repeat(Math.max(0, n - [...s].length * 2));
  console.log('배포 관문(data-src/release-gates.yaml)');
  console.log('번호  | 상태      | 제목 | 영향 파일');
  for (const g of r.gates)
    console.log(`${g.id} | ${g.status === 'open' ? '열림     ' : `확인 ${g.confirmed_on}`} | ${pad(g.title, 0)} | ${g.affects.join(', ')}`);
  console.log(`\n열린 관문 ${r.open.length}/${r.gates.length}`);
  console.log(r.problems.length ? `\n추가 검사 문제 ${r.problems.length}건:\n- ${r.problems.join('\n- ')}` : '\n추가 검사(dist /dev·프리셋·vendor, 키 값, H-03 대표자): 문제 없음');
  if (!r.ok) {
    console.log('\ncheck:release 실패(배포하지 마세요)');
    process.exit(1);
  }
  console.log('\ncheck:release 통과');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
