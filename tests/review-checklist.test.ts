/**
 * P19 G-3 REVIEW_CHECKLIST.md 구조: S01~S17이 모두 있고(화면별 형식 4가지), 시나리오 이름이 프리셋과 같고,
 * 기대값 표의 숫자가 review:expected 출력(docs/review/expected.json)과 같다. 화면 값이 바뀌었는지는 tests/review-expected.test.tsx가 본다.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCREENS } from '../src/screens';
import { PRESETS } from '../src/dev/presets';
import { EXPECTED_JSON, REVIEW_CHECKLIST, parseExpectedBlock, type ExpectedFile } from './helpers/reviewExpected';

const md = fs.readFileSync(REVIEW_CHECKLIST, 'utf8');

describe('P19 G-3 REVIEW_CHECKLIST.md', () => {
  it('S01~S17 절이 모두 있고 각 절에 보여야 하는 것·직접 해 볼 것·틀리기 쉬운 곳·기록 칸', () => {
    const parts = md.split(/\n### (?=S\d{2} )/).slice(1);
    const ids = parts.map((p) => p.slice(0, 3));
    expect(ids).toEqual(SCREENS.map((s) => s.id));
    for (const p of parts) {
      const id = p.slice(0, 3);
      expect(p, id).toContain('보여야 하는 것');
      expect(p, id).toContain('직접 해 볼 것');
      expect(p, id).toContain('틀리기 쉬운 곳');
      expect(p, id).toContain('☐ 통과  ☐ 문제 있음 → 메모:');
      expect(p, id).toContain(SCREENS.find((s) => s.id === id)!.path);
    }
  });
  it('시나리오 표 이름·시작 화면이 프리셋과 같다', () => {
    const rows = md.split('\n').filter((l) => l.startsWith('| '));
    for (const p of PRESETS) {
      const row = rows.find((l) => l.startsWith(`| ${p.name} |`));
      expect(row, `시나리오 표에 "${p.name}" 행이 없어요`).toBeDefined();
      expect(row!.trim().endsWith(`| ${p.start} |`), row).toBe(true);
    }
  });
  it('기대값 표 = docs/review/expected.json(다르면 npm run review:expected)', () => {
    const saved = JSON.parse(fs.readFileSync(EXPECTED_JSON, 'utf8')) as ExpectedFile;
    const table = parseExpectedBlock(md);
    expect(table.length, 'REVIEW_CHECKLIST.md에 기대값 표가 없어요. npm run review:expected').toBe(saved.rows.length);
    const diff = saved.rows
      .map((r, i) => ({ r, t: table[i] }))
      .filter(({ r, t }) => !t || t.screen !== r.screen || t.label !== r.label || t.value !== r.value.replace(/\|/g, '/'))
      .map(({ r, t }) => `${r.screen} ${r.label}: 표 ${t?.value ?? '(없음)'} / review:expected ${r.value}`);
    expect(diff, `기대값 표가 review:expected 출력과 달라요. npm run review:expected로 갱신하세요.\n${diff.join('\n')}`).toEqual([]);
    expect(saved.scenario_name).toBe(PRESETS[0]!.name);
  });
  it('문제 양식 열과 ISSUES.md 빈 표가 같다', () => {
    const head = '| 화면 | 시나리오 | 한 일 | 기대 | 실제 | 스크린샷 파일명 | 심각도(막힘/거슬림/사소) |';
    expect(md).toContain(head);
    expect(fs.readFileSync('docs/review/ISSUES.md', 'utf8')).toContain(head);
    expect(md).toContain('docs/DEPLOY_PREP.md');
  });
  it('P24 D: 맨 위 START_HERE 링크, START_HERE.md는 600줄 이하, 시나리오 1 단지·S15 문구가 P22·P23과 맞다', () => {
    const head = md.split('\n').slice(0, 6).join('\n');
    expect(head).toContain('docs/review/START_HERE.md');
    const start = fs.readFileSync('docs/review/START_HERE.md', 'utf8');
    expect(start.split('\n').length).toBeLessThanOrEqual(600);
    expect(start).toContain('/dev/preset');
    expect(start).toContain(PRESETS[0]!.name);
    const scen = md.split('\n').find((l) => l.startsWith(`| ${PRESETS[0]!.name} |`))!;
    expect(scen).toContain('강남자곡힐스테이트아파트');
    expect(scen).not.toContain('조이너스도곡');
    const s15 = md.slice(md.indexOf('### S15 '), md.indexOf('### S16 '));
    expect(s15).toContain('대표자 줄 없음');
    expect(s15).toContain('단지 안 3');
    expect(s15).not.toMatch(/확인 전\(H-03\)|H-03 확인 전/);
  });
});
