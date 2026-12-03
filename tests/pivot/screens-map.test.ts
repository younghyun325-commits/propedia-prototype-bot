/**
 * A02 0-6 화면 검사 빠른 모드: 옵션 읽기, 바뀐 파일 → 주소, docs/pivot/screens-map.md = 표에서 만든 글, npm 스크립트.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FULL_REVIEW_TAG_PREFIX, pickLatestReviewTag, QUICK_DEFAULT_WIDTHS, parseQuickArgs, routesForChanged, screensMapMarkdown } from '../../scripts/review/quickRoutes';
import { parsePresetArg } from '../../scripts/review/intakePreset';

const ROOT = path.resolve(__dirname, '..', '..');

describe('A02 0-6 빠른 모드', () => {
  it('옵션: --routes·--widths·--changed, 없으면 빠른 모드 아님', () => {
    expect(parseQuickArgs([]).active).toBe(false);
    expect(parseQuickArgs(['--routes', '/,/start', '--widths', '390,1280'])).toEqual({ active: true, routes: ['/', '/start'], widths: [390, 1280], changed: false });
    // Git Bash가 바꾼 주소 되돌리기
    expect(parseQuickArgs(['--routes', 'C:/Program Files/Git/,C:/Program Files/Git/start,/import']).routes).toEqual(['/', '/start', '/import']);
    expect(parseQuickArgs(['--changed'])).toEqual({ active: true, routes: null, widths: QUICK_DEFAULT_WIDTHS, changed: true });
  });
  it('A07-0 A-5 npm 스크립트 기본값 뒤에 붙인 --widths·--routes·--preset이 이김(마지막 값)', () => {
    const npmBase = ['--changed', '--widths', '390,1280'];
    expect(parseQuickArgs([]).widths).toEqual([390, 1280]);
    expect(parseQuickArgs(npmBase).widths).toEqual([390, 1280]);
    expect(parseQuickArgs([...npmBase, '--widths', '360']).widths).toEqual([360]);
    expect(parseQuickArgs([...npmBase, '--widths', '360,390,1280']).widths).toEqual([360, 390, 1280]);
    expect(parseQuickArgs(['--routes', '/', '--routes', '/list']).routes).toEqual(['/list']);
    expect(parsePresetArg(['--preset', 'N1c', '--preset', 'N4c'])).toEqual(['N4c']);
  });
  it('바뀐 파일 → 주소, 셸 구조·라우팅·옛 화면은 전체 검사로', () => {
    const r = routesForChanged(['src/app/intake/QuestionsPage.tsx', 'src/app/intake/intakeCopy.ts', 'src/engine/maxPrice.ts', 'src/app/shell/conditionChipSummary.ts']);
    expect(r.routes.slice(0, 3)).toEqual(['/start', '/import', '/profile']);
    expect(r.routes).toContain('/');
    expect(r.full).toEqual([]);
    expect(routesForChanged(['src/app/shell/HomeShell.tsx', 'src/pages/dashboard/DashboardPage.tsx']).full).toHaveLength(2);
  });
  it('docs/pivot/screens-map.md = 표에서 만든 글(npm run review:screens-map)', () => {
    expect(fs.readFileSync(path.join(ROOT, 'docs', 'pivot', 'screens-map.md'), 'utf8')).toBe(screensMapMarkdown());
  });
  it('A06-0 A-5 마지막 전체 검사 = 가장 최근 review-full-* 태그(커밋에 해시를 적지 않음)', () => {
    expect(pickLatestReviewTag('review-full-a07 abc1234\nreview-full-a05 3a4813e4\n')).toEqual({ tag: 'review-full-a07', commit: 'abc1234' });
    expect(pickLatestReviewTag('other 1234567\n')).toBeNull();
    expect(pickLatestReviewTag('')).toBeNull();
    // 해시 상수를 읽는 곳이 없다
    for (const p of ['scripts/review/quickRoutes.ts', 'scripts/review/screens.ts']) expect(fs.readFileSync(path.join(ROOT, p), 'utf8')).not.toMatch(/export const LAST_FULL_REVIEW_COMMIT|'3a4813e4'/);
    expect(FULL_REVIEW_TAG_PREFIX).toBe('review-full-');
  });
  it('npm: review:screens = :full, :quick은 --changed --widths 390,1280, verify에 없음', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['review:screens:full']).toBe(pkg.scripts['review:screens']);
    expect(pkg.scripts['review:screens:quick']).toContain('--changed --widths 390,1280');
    expect(pkg.scripts.verify ?? '').not.toContain('review:screens');
    expect(pkg.scripts['verify:quick'] ?? '').not.toContain('review:screens');
  });
});
