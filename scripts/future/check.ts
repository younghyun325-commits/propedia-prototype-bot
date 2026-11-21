/**
 * P36 C-3 npm run future:check — 영현님 할 일 표(읽기만). verify에도 들어 있다(사업·고시 0개면 바로 통과).
 *  - 사업별: 근거 수준, 검토 상태, 빈 필드, 도형 여부, 철거 후보 수(확인 전/확인), 경고 수
 *  - 등록함별: PDF 있음/없음, 해시, 추출 여부, 연결된 사업
 * 검사 실패(validate.ts errors)나 PDF 해시가 등록함과 다르면 0이 아닌 값으로 끝난다.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { futurePaths, readValidateInput, todaySeoul } from './io';
import { ENVELOPE_FIELDS } from './schema';
import { validateFuture } from './validate';

export interface CheckReport {
  ok: boolean;
  lines: string[];
}

export function futureCheck(root: string, today = todaySeoul()): CheckReport {
  const p = futurePaths(root);
  const v = validateFuture(readValidateInput(p, today));
  const lines: string[] = [];
  const errors = [...v.errors];
  if (!v.parsed.length && !v.inbox.length && !v.renderings.length && !errors.length) {
    return { ok: true, lines: ['future:check: 등록된 미래 사업·고시·조감도가 없어요(빈 결과로 통과). 절차는 docs/data/FUTURE_PIPELINE.md'] };
  }
  lines.push(`미래 사업 ${v.parsed.length}곳(결과 파일에 들어갈 사업 ${v.ready.length} · 자료 대기 ${v.pending.length}) · 등록 고시 ${v.inbox.length}건 · 조감도 기록 ${v.renderings.length}건`);
  if (v.parsed.length) {
    lines.push('', '사업 | 근거 수준 | 검토 | 빈 필드 | 도형 | 철거 후보(확인 전/확인) | 경고');
    for (const x of v.parsed) {
      const empty = ENVELOPE_FIELDS.filter((f) => !x.envelope[f]);
      const candFile = path.join(p.futureDir, `${x.id}.demolish-candidates.json`);
      const cands = fs.existsSync(candFile) ? (JSON.parse(fs.readFileSync(candFile, 'utf8')) as { candidates: { id: string }[] }).candidates : null;
      const unconfirmed = cands ? cands.filter((c) => !x.demolish.includes(c.id)).length : null;
      const warns = v.warnings.filter((w) => w.includes(`future/${x.id}.yaml`)).length;
      const pend = v.pending.find((q) => q.id === x.id);
      lines.push(
        `${x.id} | ${x.precision}${pend ? '(자료 대기)' : ''} | ${x.review.status} | ${empty.join(', ') || '-'} | ${x.geometry.file ? (v.zones.has(x.id) ? '있음' : '문제') : '없음'} | ${unconfirmed === null ? '계산 전' : `${unconfirmed}/${x.demolish.length}`} | ${warns}`,
      );
    }
  }
  if (v.inbox.length) {
    lines.push('', '고시 | PDF | 해시 | 추출 | 연결 사업');
    for (const g of v.inbox) {
      const pdf = path.join(root, ...g.pdf_file.split('/'));
      const has = fs.existsSync(pdf);
      let hash = g.pdf_sha256 ? '기록됨' : '없음';
      if (has && g.pdf_sha256) {
        const sha = crypto.createHash('sha256').update(fs.readFileSync(pdf)).digest('hex');
        if (sha !== g.pdf_sha256) {
          hash = '다름(원본이 바뀜)';
          errors.push(`gosi-inbox.yaml ${g.id}: PDF 해시가 등록함 값과 달라요(원본이 바뀜)`);
        }
      }
      const extracted = fs.existsSync(path.join(p.futureDir, `${g.id}.extract.json`));
      lines.push(`${g.id} | ${has ? '있음' : '없음(자료 대기)'} | ${hash} | ${extracted ? '함' : '안 함'} | ${g.projects.join(', ') || '-'}`);
    }
  }
  if (v.pending.length) lines.push('', '자료 대기(결과 파일에서 뺌):', ...v.pending.map((q) => `- ${q.id}: ${q.missing.join(', ')}`));
  if (v.warnings.length) lines.push('', `경고 ${v.warnings.length}건:`, ...v.warnings.map((w) => `- ${w}`));
  if (errors.length) lines.push('', `실패 ${errors.length}건:`, ...errors.map((e) => `- ${e}`));
  return { ok: errors.length === 0, lines };
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const r = futureCheck(process.cwd());
  console.log(r.lines.join('\n'));
  if (!r.ok) {
    console.error('\nfuture:check 실패');
    process.exit(1);
  }
}
