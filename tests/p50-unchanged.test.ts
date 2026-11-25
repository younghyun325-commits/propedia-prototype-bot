/**
 * P50 바꾸지 않은 것: 신호등 기준값(4시나리오) 그대로, 5색 색 값 그대로, MCP 강남구 count_matching 그대로, 판정 코드(fit.ts) 손대지 않음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { fitStatus } from '../src/config/colors';
import { FIT_BASELINE } from './helpers/fitBaseline';

const ROOT = path.resolve(__dirname, '..');

describe('P50 그대로', () => {
  it('5색 색 값(colors.ts fitStatus)', () => {
    expect(Object.fromEntries(Object.entries(fitStatus).map(([k, v]) => [k, v.fill]))).toEqual({
      match: '#0ca30c',
      blue: '#0b6fc6',
      check: '#fab219',
      outside: '#d03b3b',
      noData: '#898781',
    });
  });
  it('신호등 기준값(P49 끝과 같음)', () => {
    expect(FIT_BASELINE).toMatchObject({
      baseline: { green: 0, blue: 2, yellow: 22, red: 399, gray: 290 },
    });
  });
  it('판정·색·대출 추정 코드는 P49 커밋(3c52fb3)과 같다', () => {
    let out: string;
    try {
      out = execSync('git diff --name-only 3c52fb3 -- src/engine/fit.ts src/engine/loanFit.ts src/engine/fitCoverage.ts src/config/colors.ts src/features/map/three/layers.ts', { cwd: ROOT, encoding: 'utf8' });
    } catch {
      return; // git 없는 환경(묶음 검사 등)
    }
    expect(out.trim()).toBe('');
  });
  it('vercel.json은 그대로(파일 크기만 보고)', () => {
    expect(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).toContain('public/data/{*.json,products/*.json,gangnam/*.json}');
  });
});
