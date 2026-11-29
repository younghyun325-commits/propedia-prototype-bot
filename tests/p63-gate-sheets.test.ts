/**
 * P63-0 §2 관문 확인표(npm run list:gate-sheets): 네트워크 없이 자료 파일에서 만들고, 커밋된 docs/review/gates/*.md = 지금 입력으로 만든 글.
 * 표마다 "자동으로 만들었습니다" 줄과 "풀면 달라지는 것" 줄, H-57은 check:persona-rules와 같은 39문장, H-61은 사업별 줄(은마·도곡), YOUNGHYUN_TODO가 각 표로 연결.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AUTO_LINE, GATE_SHEET_DIR, gateSheets, h57Rows } from '../scripts/review/gateSheets';
import { GATE_SHEET } from '../scripts/review/myTodo';

const ROOT = path.resolve(__dirname, '..');
const sheets = gateSheets(ROOT);
/** 모형 기록 폴더(작은 YAML — GIS 원본 아님) */
const MASSING_DIR = path.join(ROOT, 'data-src', 'manual', 'massing');

describe('P63-0 관문 확인표', () => {
  it('커밋된 파일 = 지금 입력으로 만든 글, 표마다 자동 줄·풀면 달라지는 것', () => {
    for (const [f, text] of Object.entries(sheets)) {
      expect(fs.readFileSync(path.join(ROOT, ...GATE_SHEET_DIR, f), 'utf8')).toBe(text);
      expect(text).toContain(AUTO_LINE);
      if (f !== 'README.md') expect(text).toContain('**풀면 달라지는 것**');
    }
  });
  it('H-57: 확인 대상 문장 수 = 기본 24 + 답 조건 11 + 유형 칩 4(check:persona-rules와 같은 셈)', () => {
    const pr = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'persona-rules.json'), 'utf8'));
    const tl = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'type-lenses.json'), 'utf8'));
    const rows = h57Rows(pr.rules, tl.lenses);
    const base = pr.rules.reduce((n: number, r: { my_case: Record<string, string> }) => n + Object.values(r.my_case).filter(Boolean).length, 0);
    const vars = pr.rules.reduce((n: number, r: { my_case_variants?: Record<string, unknown[]> }) => n + Object.values(r.my_case_variants ?? {}).reduce((m, v) => m + v.length, 0), 0);
    expect(rows.length).toBe(base + vars + tl.lenses.length);
    expect(sheets['H-57.md']).toContain('| 판단(통과 / 고침 / 보류) |');
  });
  it('H-61: 모형 기록마다 한 줄 + 겹쳐 보기 명령, 도곡은 ⑥ 구역 도형과 고시 비교표', () => {
    const ids = fs.readdirSync(MASSING_DIR).filter((f) => f.endsWith('.yaml')).map((f) => f.replace(/\.yaml$/, ''));
    for (const id of ids) expect(sheets['H-61.md']).toContain(`npm run massing:overlay -- ${id}`);
    expect(sheets['H-61.md']).toContain('⑥ 구역 도형');
    expect(sheets['H-61.md']).toMatch(/\| 최고층 \| 35층 \| 49층 이하 \| 6 \|/);
  });
  it('H-07 표에 키 값이 없다(환경 변수 이름만)', () => {
    expect(sheets['H-07.md']).toContain('VWORLD_WMTS_KEY');
    expect(sheets['H-07.md']).not.toMatch(/[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}/i);
  });
  it('YOUNGHYUN_TODO가 각 관문 표로 연결', () => {
    const todo = fs.readFileSync(path.join(ROOT, 'docs', 'review', 'YOUNGHYUN_TODO.md'), 'utf8');
    // P63-2d: 닫힌 관문 7개는 할 일에서 빠짐 — 남은 H-59만 표로 연결, 확인표 파일은 모두 남음
    expect(todo).toContain(GATE_SHEET['H-59']!);
    for (const id of ['H-07', 'H-12', 'H-52', 'H-53', 'H-57', 'H-60', 'H-61', 'H-59']) expect(fs.existsSync(path.join(ROOT, GATE_SHEET[id]!)), id).toBe(true);
  });
});
