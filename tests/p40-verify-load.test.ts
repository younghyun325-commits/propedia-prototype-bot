/**
 * P40 A-1 verify 기기 부하 한 줄: CPU 시간 차이 계산, "부하 있음" 기준(재는 동안 평균 코어 1개분 초과), 줄 글자, 시간표 맨 위에 찍힘(코드).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOAD_WINDOW_SEC, busyCoreSec, cpuSnapshot, isLoaded, loadLine } from '../scripts/verify';

describe('P40 A-1 부하 계산', () => {
  it('코어별 (전체 − 쉼) 차이의 합(ms → 초)', () => {
    const a = cpuSnapshot([{ times: { user: 1000, sys: 0, idle: 9000 } }, { times: { user: 0, sys: 0, idle: 10000 } }]);
    const b = cpuSnapshot([{ times: { user: 6000, sys: 1000, idle: 13000 } }, { times: { user: 500, sys: 0, idle: 19500 } }]);
    // 코어 1: 전체 +10000, 쉼 +4000 → 6초 / 코어 2: 전체 +10000, 쉼 +9500 → 0.5초
    expect(busyCoreSec(a, b)).toBeCloseTo(6.5, 5);
  });
  it('부하 있음 = 평균 코어 1개분 초과(10초 동안 10코어·초 초과)', () => {
    expect(LOAD_WINDOW_SEC).toBe(10);
    expect(isLoaded({ busyCoreSec: 10, windowSec: 10 })).toBe(false);
    expect(isLoaded({ busyCoreSec: 10.1, windowSec: 10 })).toBe(true);
  });
  it('한 줄: 코어·초, 평균, 논리 코어, node·vite 수, 판정', () => {
    const line = loadLine({ busyCoreSec: 21.4, windowSec: 10, cores: 16, nodeCount: 5, viteCount: 2 });
    expect(line).toBe('기기 부하: 시작 전 10초 동안 CPU 21.4코어·초(평균 2.14코어, 전체의 13.4%) · 논리 코어 16개 · node 프로세스 5개(이 verify 포함, 그중 vite 2개) · 부하 있음');
    expect(loadLine({ busyCoreSec: 1, windowSec: 10, cores: 16, nodeCount: null, viteCount: null })).toContain('node 프로세스 수 모름 · 부하 없음');
  });
  it('시간표 앞에 부하 줄(통과·실패 모두)', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify.ts'), 'utf8');
    expect(src).toMatch(/모두 통과\\n\$\{load\}\\n\$\{timingTable\(rows\)\}/);
    expect(src).toMatch(/\$\{load\}\\n\$\{timingTable\(rows\)\}`\);\s*console\.error/);
  });
});
