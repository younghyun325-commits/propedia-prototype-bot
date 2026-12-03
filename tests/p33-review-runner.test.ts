/**
 * P33 A-2 `review:screens` 실행 도구: 화면 시간 제한, 끝날 때 정리, 부분 실행이 남의 보고서를 덮지 않음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CDP_TIMEOUT_MS,
  CHROME_PROFILE_PREFIX,
  REPORT_OWNERS,
  REVIEW_MODES,
  SCREEN_TIMEOUT_MS,
  StepTimeout,
  parseProcLines,
  pickLeftovers,
  reportAllowed,
  reviewMode,
  withTimeout,
  writeReport,
} from '../scripts/review/runner';

const SRC = fs.readFileSync(path.resolve(__dirname, '../scripts/review/screens.ts'), 'utf8');

describe('P33 A-2 시간 제한', () => {
  it('화면 60초·명령 30초', () => {
    expect(SCREEN_TIMEOUT_MS).toBe(60_000);
    expect(CDP_TIMEOUT_MS).toBe(30_000);
  });
  it('끝나지 않는 약속은 StepTimeout으로 거절하고, 끝나는 약속은 값을 돌려준다', async () => {
    await expect(withTimeout(new Promise(() => undefined), 20, 'S16-1280')).rejects.toBeInstanceOf(StepTimeout);
    await expect(withTimeout(new Promise(() => undefined), 20, 'S16-1280')).rejects.toThrow(/S16-1280/);
    await expect(withTimeout(Promise.resolve(7), 1000, 'x')).resolves.toBe(7);
    await expect(withTimeout(Promise.reject(new Error('원래 오류')), 1000, 'x')).rejects.toThrow('원래 오류');
  });
  it('화면 반복은 모두 step(시간 제한·실패 기록·탭 다시 열기)으로 감싼다', () => {
    // DS8: 남은 절(빠른 모드·a01·a07·a13·ds1-ui·ds 절 표)의 반복
    expect((SRC.match(/await step\(|if \(!\(await step\(/g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect(SRC).toMatch(/withTimeout\(als\.run\(\{ gen \}, fn\), SCREEN_TIMEOUT_MS, label\)/);
    expect(SRC).toMatch(/failures\.push\(\{ label, reason \}\)/);
    expect(SRC).toMatch(/Target\.closeTarget/);
    // DevTools 명령 하나도 시간 제한
    expect(SRC).toMatch(/withTimeout\(p, CDP_TIMEOUT_MS/);
  });
});

describe('P33 A-2 정리', () => {
  it('finally에서 프로세스 트리째 끈다(killTree), 시작할 때 남은 것을 정리한다', () => {
    const fin = SRC.slice(SRC.indexOf('} finally {'));
    expect(fin).toMatch(/killTree\(p\.pid\)/);
    expect(SRC).toMatch(/cleanupLeftovers\(ROOT\)/);
    expect(SRC).toMatch(/cleanupTempProfiles\(os\.tmpdir\(\)\)/);
    expect(SRC).toMatch(/mkdtempSync\(path\.join\(os\.tmpdir\(\), CHROME_PROFILE_PREFIX\)\)/);
  });
  // A01 D270: 이 저장소 미리보기 범위는 4200~4209(원본 4180~4189와 겹치지 않음, 4190은 브라우저가 막는 포트)
  it('남은 프로세스 고르기: 임시 프로필 Chrome·이 저장소 4200~4209 미리보기만', () => {
    const root = 'C:\\work\\propedia';
    const rows = parseProcLines(
      [
        `101\t"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --headless=new --user-data-dir=C:\\Temp\\${CHROME_PROFILE_PREFIX}abc`,
        '102\t"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --user-data-dir=C:\\Users\\me\\Profile',
        `103\t"C:\\node.exe" C:\\work\\propedia\\node_modules\\vite\\bin\\vite.js preview --port 4203 --strictPort`,
        `104\t"C:\\node.exe" C:\\work\\propedia\\node_modules\\vite\\bin\\vite.js preview --port 5173`,
        `105\t"C:\\node.exe" C:\\other\\node_modules\\vite\\bin\\vite.js preview --port 4180`,
        'garbage line',
        '',
      ].join('\r\n'),
    );
    expect(rows.map((r) => r.pid)).toEqual([101, 102, 103, 104, 105]);
    expect(pickLeftovers(rows, root, 1).map((r) => r.pid)).toEqual([101, 103]);
    expect(pickLeftovers(rows, root, 101).map((r) => r.pid)).toEqual([103]);
  });
});

describe('P33 A-2 부분 실행(REVIEW_ONLY)은 남의 보고서를 덮지 않는다', () => {
  it('모드 읽기: 빈 값 = 전체, 모르는 값은 오류', () => {
    expect(reviewMode(undefined)).toBe('all');
    expect(reviewMode('')).toBe('all');
    expect(reviewMode('ds5-1')).toBe('ds5-1');
    expect(() => reviewMode('p31')).toThrow(/REVIEW_ONLY/);
  });
  it('INDEX·LAYOUT은 전체 실행만, 나머지는 자기 모드만', () => {
    for (const m of REVIEW_MODES) {
      expect(reportAllowed('INDEX.md', m)).toBe(false);
      expect(reportAllowed('docs/review/LAYOUT.md', m)).toBe(false);
      for (const [file, owners] of Object.entries(REPORT_OWNERS)) expect(reportAllowed(file, m)).toBe(owners.includes(m));
      expect(reportAllowed('UNKNOWN.md', m)).toBe(false);
    }
    for (const file of Object.keys(REPORT_OWNERS)) expect(reportAllowed(file, 'all')).toBe(true);
    expect(reportAllowed('DS5_1.md', 'ds5-2')).toBe(false);
    expect(reportAllowed('CSP_P63_1.md', 'a01')).toBe(false);
    expect(reportAllowed('SHELL_A01.md', 'a01')).toBe(true);
  });
  it('writeReport는 허용된 것만 쓴다', () => {
    const written: string[] = [];
    const w = (f: string) => void written.push(path.basename(f));
    expect(writeReport('docs/review/DS5_1.md', 'x', 'ds5-2', w)).toBe(false);
    expect(writeReport('docs/review/CSP_P63_1.md', 'x', 'a01', w)).toBe(false);
    expect(writeReport('docs/review/DS5_1.md', 'x', 'ds5-1', w)).toBe(true);
    expect(written).toEqual(['DS5_1.md']);
  });
  it('screens.ts의 docs/review 보고서 쓰기는 모두 writeReport를 거친다(DS8: 옛 P28·LAYOUT 직접 쓰기는 지움)', () => {
    const direct = [...SRC.matchAll(/fs\.writeFileSync\(path\.join\(ROOT, 'docs', 'review'[^\n]*/g)].map((m) => m[0]);
    expect(direct).toEqual([]);
  });
});
