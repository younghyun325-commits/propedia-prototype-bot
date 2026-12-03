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
      // P55 D185: fit.ts는 유형 칩 3개를 P47 칩과 같은 자리에서 판정하려고 바뀌었다(칩을 고르지 않으면 같은 결과 — tests/p55-lens-judge·FIT_BASELINE이 본다)
      // P63-1 결정 F: three/layers.ts는 동 필터만 "동을 고르지 않음(구 전체 3D)"을 받게 바뀌었다(색 식·판정 그대로 — 색 값은 위 테스트, 색 식은 p35-buildings-layers가 본다)
      out = execSync('git diff --name-only 3c52fb3 -- src/engine/fit.ts src/engine/loanFit.ts src/engine/fitCoverage.ts src/config/colors.ts src/features/map/three/layers.ts ":(exclude)src/engine/fit.ts" ":(exclude)src/features/map/three/layers.ts"', { cwd: ROOT, encoding: 'utf8' });
    } catch {
      return; // git 없는 환경(묶음 검사 등)
    }
    expect(out.trim()).toBe('');
  });
  it('vercel.json은 그대로(파일 크기만 보고)', () => {
    // P60-2 D233: includeFiles에 massing/index.json을 더함(그 밖 그대로)
    // DS10 S4(D531): 단지별 사실 파일 패턴을 더함
    expect(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).toContain('public/data/{*.json,products/*.json,gangnam/*.json,gangnam/complex-facts/*.json,massing/index.json}');
  });
});
