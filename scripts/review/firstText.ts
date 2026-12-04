/**
 * DS10 S11(D540) 새 화면 처음 보이는 글자 수 전·후 표. 화면 검사 `REVIEW_ONLY=ds10-s11`이 장면마다 잰 값을
 * docs/review/ds10-first-text.json에 단계(FIRST_TEXT_PHASE=before | after, 기본 after)별로 넣고, 둘 다 있으면 비율 표를 보고서에 붙인다.
 * 목표: 화면마다 후 ≤ 전 ÷ 2(절반 이하).
 */
import fs from 'node:fs';
import path from 'node:path';

export interface FirstTextFile {
  note: string;
  before?: Record<string, number>;
  after?: Record<string, number>;
}
export const FIRST_TEXT_FILE = path.join('docs', 'review', 'ds10-first-text.json');
const keyOf = (scene: string, width: number) => `${scene}@${width}`;

/** 잰 값을 파일에 넣고(같은 단계는 덮음) 보고서 줄을 돌려준다 */
export function firstTextTable(
  rows: readonly { scene: string; width: number; firstChars?: number }[],
  root = process.cwd(),
  phase: 'before' | 'after' = process.env.FIRST_TEXT_PHASE === 'before' ? 'before' : 'after',
): string[] {
  const file = path.join(root, FIRST_TEXT_FILE);
  const cur: FirstTextFile = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as FirstTextFile) : { note: '' };
  cur.note = 'DS10 S11 처음 보이는 글자 수(공백 뺀 글자, 첫 화면 안) — npm run build:review 뒤 FIRST_TEXT_PHASE=before|after REVIEW_ONLY=ds10-s11 npm run review:screens';
  cur[phase] = Object.fromEntries(rows.filter((r) => typeof r.firstChars === 'number').map((r) => [keyOf(r.scene, r.width), r.firstChars!]));
  fs.writeFileSync(file, `${JSON.stringify(cur, null, 2)}\n`);
  return firstTextMarkdown(cur);
}

export function firstTextMarkdown(f: FirstTextFile): string[] {
  const keys = Object.keys(f.after ?? f.before ?? {});
  if (!keys.length) return [];
  const lines = ['## 처음 보이는 글자 수(전 → 후)', '', '| 장면 | 전 | 후 | 후 ÷ 전 | 절반 이하 |', '|---|---:|---:|---:|---|'];
  for (const k of keys) {
    const b = f.before?.[k];
    const a = f.after?.[k];
    const ratio = b && a !== undefined ? a / b : null;
    lines.push(`| ${k} | ${b ?? '-'} | ${a ?? '-'} | ${ratio === null ? '-' : ratio.toFixed(2)} | ${ratio === null ? '-' : ratio <= 0.5 ? '예' : '아니요'} |`);
  }
  return [...lines, ''];
}
