/**
 * P56 1-5 운영 화면 캡처: review:screens `--base-url`·`--scene` 인자(또는 REVIEW_BASE_URL·REVIEW_SCENE), 저장 위치 docs/screens/prod/(고른 장면만),
 * 운영 캡처면 보고서를 쓰지 않음, .gitignore에 docs/screens/prod/, capture:prod 장면 이름 → 화면 검사 절, package.json 명령.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { captureTargetOf, reportAllowed, setReportsOff, shotPathFor, PROD_SHOT_DIR } from '../scripts/review/runner';
import { modeOfScene, sceneFile } from '../scripts/review/captureProd';

const ROOT = path.resolve(__dirname, '..');
afterEach(() => setReportsOff(false));

describe('P56 운영 캡처 도구', () => {
  it('--base-url·--scene 인자(= 형식·환경 변수도), 주소 끝 / 뗌, http(s)만', () => {
    expect(captureTargetOf(['--base-url', 'https://x.test/', '--scene', 'p55-panel-remote-1280'], {})).toEqual({ baseUrl: 'https://x.test', scene: 'p55-panel-remote-1280' });
    expect(captureTargetOf(['--base-url=https://y.test'], {})).toEqual({ baseUrl: 'https://y.test', scene: null });
    expect(captureTargetOf([], { REVIEW_BASE_URL: 'https://z.test', REVIEW_SCENE: 'a.png' })).toEqual({ baseUrl: 'https://z.test', scene: 'a' });
    expect(captureTargetOf([], {})).toEqual({ baseUrl: null, scene: null });
    expect(() => captureTargetOf(['--base-url', 'ftp://x'], {})).toThrow();
  });
  it('저장 위치: 로컬은 docs/screens, 운영은 docs/screens/prod/ 고른 장면만', () => {
    expect(shotPathFor(ROOT, 'p55-panel-remote-1280.png', { baseUrl: null, scene: null })).toBe(path.join(ROOT, 'docs', 'screens', 'p55-panel-remote-1280.png'));
    expect(shotPathFor(ROOT, 'p55-panel-remote-1280.png', { baseUrl: 'https://x', scene: 'p55-panel-remote-1280' })).toBe(path.join(ROOT, ...PROD_SHOT_DIR, 'p55-panel-remote-1280.png'));
    expect(shotPathFor(ROOT, 'p55-panel-move-up-1280.png', { baseUrl: 'https://x', scene: 'p55-panel-remote-1280' })).toBeNull();
  });
  it('운영 캡처면 보고서를 쓰지 않음', () => {
    expect(reportAllowed('TYPES_P55.md', 'p55')).toBe(true);
    setReportsOff(true);
    expect(reportAllowed('TYPES_P55.md', 'p55')).toBe(false);
    expect(reportAllowed('TYPES_P55.md', 'all')).toBe(false);
  });
  it('장면 이름 → 화면 검사 절, 폭 붙이기', () => {
    expect(modeOfScene('p55-panel-remote-1280')).toBe('p55');
    expect(modeOfScene('p56-card-top-summary-remote-eunma-25eok-1280')).toBe('p56');
    expect(() => modeOfScene('hello')).toThrow();
    expect(sceneFile('p55-panel-remote')).toBe('p55-panel-remote-1280');
    expect(sceneFile('p56-card-top-summary-remote-eunma-25eok')).toBe('p56-card-top-summary-remote-eunma-25eok-1280');
    expect(sceneFile('p55-panel-remote-1280.png')).toBe('p55-panel-remote-1280');
  });
  it('.gitignore·package.json', () => {
    expect(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')).toMatch(/^docs\/screens\/prod\/$/m);
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['capture:prod']).toBe('tsx scripts/review/captureProd.ts');
  });
});
