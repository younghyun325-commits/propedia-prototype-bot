/**
 * DS10 S11(D540) 새 화면 처음 보이는 글자 수 전·후 표. 화면 검사 `REVIEW_ONLY=ds10-s11`이 장면마다 잰 값을
 * docs/review/ds10-first-text.json에 단계(FIRST_TEXT_PHASE=before | after | s12, 기본 after)별로 넣고, 비율 표를 보고서에 붙인다.
 * 목표: 화면마다 후 ≤ 전 ÷ 2(절반 이하). 보충 3 #7: S12 끝에 다시 잰 값은 `s12` 단계로 따로 두어 S11 표(전 → 후)를 덮지 않고 표를 하나 더 붙인다.
 * 전(before)에 없는 장면(시험용 장면 — list-colorlg 등)은 표·파일에 넣지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';

export type FirstTextPhase = 'before' | 'after' | 's12' | 'ds12b' | 'c0';
export interface FirstTextFile {
  note: string;
  before?: Record<string, number>;
  after?: Record<string, number>;
  s12?: Record<string, number>;
  /** DS12-B(D591) 목록 묶음·평수·상세 비교 줄 뒤 다시 잰 값 */
  ds12b?: Record<string, number>;
  /** DS12-C C0-1(D596) 카드 평수에서 "전용"을 뺀 뒤 */
  c0?: Record<string, number>;
}
export const FIRST_TEXT_FILE = path.join('docs', 'review', 'ds10-first-text.json');
const keyOf = (scene: string, width: number) => `${scene}@${width}`;
const phaseOfEnv = (): FirstTextPhase => {
  const p = process.env.FIRST_TEXT_PHASE;
  return p === 'before' || p === 's12' || p === 'ds12b' || p === 'c0' ? p : 'after';
};

/** 잰 값을 파일에 넣고(같은 단계는 덮음) 보고서 줄을 돌려준다 */
export function firstTextTable(rows: readonly { scene: string; width: number; firstChars?: number }[], root = process.cwd(), phase: FirstTextPhase = phaseOfEnv()): string[] {
  const file = path.join(root, FIRST_TEXT_FILE);
  const cur: FirstTextFile = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as FirstTextFile) : { note: '' };
  cur.note = 'DS10 S11 처음 보이는 글자 수(공백 뺀 글자, 첫 화면 안) — npm run build:review 뒤 FIRST_TEXT_PHASE=before|after|s12 REVIEW_ONLY=ds10-s11 npm run review:screens';
  const known = phase === 'before' || !cur.before ? null : new Set(Object.keys(cur.before));
  cur[phase] = Object.fromEntries(
    rows.filter((r) => typeof r.firstChars === 'number' && (!known || known.has(keyOf(r.scene, r.width)))).map((r) => [keyOf(r.scene, r.width), r.firstChars!]),
  );
  fs.writeFileSync(file, `${JSON.stringify(cur, null, 2)}\n`);
  return firstTextMarkdown(cur);
}

function table(title: string, before: Record<string, number> | undefined, now: Record<string, number> | undefined): string[] {
  const keys = Object.keys(now ?? before ?? {});
  if (!keys.length) return [];
  const lines = [title, '', '| 장면 | 전 | 후 | 후 ÷ 전 | 절반 이하 |', '|---|---:|---:|---:|---|'];
  for (const k of keys) {
    const b = before?.[k];
    const a = now?.[k];
    const ratio = b && a !== undefined ? a / b : null;
    lines.push(`| ${k} | ${b ?? '-'} | ${a ?? '-'} | ${ratio === null ? '-' : ratio.toFixed(2)} | ${ratio === null ? '-' : ratio <= 0.5 ? '예' : '아니요'} |`);
  }
  return [...lines, ''];
}

export function firstTextMarkdown(f: FirstTextFile): string[] {
  return [
    ...table('## 처음 보이는 글자 수(전 → 후)', f.before, f.after),
    ...(f.s12 ? table('## S12 끝에 다시 잰 값(전 → S12 뒤) — 보충 3 #7', f.before, f.s12) : []),
    ...(f.ds12b ? table('## DS12-B 뒤 다시 잰 값(전 → DS12-B 뒤) — 목록 묶음·평수·상세 비교 줄', f.before, f.ds12b) : []),
    ...(f.c0 ? table('## DS12-C C0 뒤 다시 잰 값(전 → C0 뒤) — 카드 평수 "전용" 뺌 · 목록 위 한 줄', f.before, f.c0) : []),
  ];
}
