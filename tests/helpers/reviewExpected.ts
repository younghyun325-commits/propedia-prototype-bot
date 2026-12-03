/**
 * P19 G-2·G-3 검토 기대값 파일 형식과 REVIEW_CHECKLIST.md 표 블록 쓰기(테스트·scripts/review/expected.ts 공용).
 */
import path from 'node:path';

export const ROOT = path.resolve(__dirname, '../..');
export const EXPECTED_JSON = path.join(ROOT, 'docs', 'review', 'expected.json');
export const REVIEW_CHECKLIST = path.join(ROOT, 'REVIEW_CHECKLIST.md');
export const EXPECTED_START = '<!-- expected:start -->';
export const EXPECTED_END = '<!-- expected:end -->';

export interface ExpectedRow {
  screen: string;
  key: string;
  label: string;
  value: string;
}
export interface ExpectedFile {
  scenario: string;
  scenario_name: string;
  note: string;
  rows: ExpectedRow[];
}

export function expectedTableMarkdown(f: ExpectedFile): string {
  const L = [
    `> 아래 숫자는 **정답이 아니라 현재 앱이 내는 값**이에요(시나리오 "${f.scenario_name}", \`npm run review:expected\`가 화면을 렌더해 뽑음, 손으로 넣지 않음).`,
    '> 검토할 일: 이 숫자가 상식과 맞는지, 화면에 보이는 숫자와 같은지 확인해 주세요.',
    '',
    '| 화면 | 항목 | 현재 앱 값 | 상식과 맞음 | 화면과 같음 |',
    '| --- | --- | --- | --- | --- |',
    ...f.rows.map((r) => `| ${r.screen} | ${r.label} | ${r.value.replace(/\|/g, '/')} | ☐ | ☐ |`),
  ];
  return L.join('\n');
}

/** 표 블록만 바꾼다(표지가 없으면 그대로) */
export function replaceExpectedBlock(md: string, table: string): string {
  const a = md.indexOf(EXPECTED_START);
  const b = md.indexOf(EXPECTED_END);
  if (a < 0 || b < a) return md;
  return `${md.slice(0, a + EXPECTED_START.length)}\n${table}\n${md.slice(b)}`;
}

/** 체크리스트 표에서 (화면, 값) 목록을 읽는다 */
export function parseExpectedBlock(md: string): { screen: string; label: string; value: string }[] {
  const a = md.indexOf(EXPECTED_START);
  const b = md.indexOf(EXPECTED_END);
  if (a < 0 || b < a) return [];
  return md
    .slice(a, b)
    .split('\n')
    .filter((l) => /^\| S\d{2} \|/.test(l))
    .map((l) => l.split('|').map((c) => c.trim()))
    .map((c) => ({ screen: c[1]!, label: c[2]!, value: c[3]! }));
}
