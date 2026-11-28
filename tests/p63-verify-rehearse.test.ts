/**
 * P63-0 §6: verify 맨 앞 단계 = MCP 묶음 확인(오래됐으면 "npm run build:mcp를 먼저" 글로 바로 멈춤, 자동으로 다시 묶지 않음),
 * release:rehearse는 verify에 없고 출력 읽기 함수가 관문 요약·verify 표를 뽑는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { VERIFY_STEPS } from '../scripts/verify';
import { MCP_STALE_MESSAGE } from '../scripts/mcp/bundle';
import { blockingOf, maskKeyText, verifyOf } from '../scripts/review/rehearse';

describe('P63-0 verify 묶음 확인·공개 리허설', () => {
  it('verify 첫 단계는 build:mcp --check, rehearse는 verify에 없음', () => {
    expect(VERIFY_STEPS[0]!.name).toBe('build:mcp --check');
    expect(VERIFY_STEPS.some((s) => s.args.join(' ').includes('release:rehearse'))).toBe(false);
  });
  it('묶음이 오래됐을 때 글: "MCP 묶음이 오래됐어요 … npm run build:mcp를 먼저"(--check가 쓰고, 파일은 쓰지 않는 경로)', () => {
    expect(MCP_STALE_MESSAGE).toBe('MCP 묶음이 오래됐어요. npm run build:mcp를 먼저 돌려 주세요.');
    const src = fs.readFileSync(path.join(process.cwd(), 'scripts', 'mcp', 'bundle.ts'), 'utf8');
    const checkBlock = src.slice(src.indexOf('if (check) {'), src.indexOf('if (cur !== code) fs.writeFileSync'));
    expect(checkBlock).toContain('MCP_STALE_MESSAGE');
    expect(checkBlock).toContain('process.exit(1)');
    expect(checkBlock).not.toContain('writeFileSync');
  });
  it('rehearse 읽기: 관문 요약·막는 관문, verify 부하·표', () => {
    const rel = 'H-07 | 열림 | 불가 | 막음 | 브이월드\nH-08 | 확인 2026-11-16 | 불가 | 통과 | x\nH-55 | 열림 | 가능 | 통과(조건 a 확인) | y\n미리보기에서 막는 관문 7/23\n';
    expect(blockingOf(rel)).toEqual({ summary: '미리보기에서 막는 관문 7/23', blocking: ['H-07'] });
    expect(blockingOf('번호 | 상태 | 제목 | 영향 파일\nH-07 | 열림 | 브이월드 | api/x.ts\nH-08 | 확인 2026-11-16 | y | z\n열린 관문 18/23').blocking).toEqual(['H-07']);
    expect(maskKeyText('| /api/map-config | 통과 | HTTP 200 · 키 있음(AB12…, 36자) |')).toBe('| /api/map-config | 통과 | HTTP 200 · 키 있음(가림…, 36자) |');
    const v = verifyOf('기기 부하: 1.0코어 · 부하 없음\n| 단계 | 시간(초) | 결과 |\n|---|---:|---|\n| lint | 2.0 | 통과 |\n| 합계 | 2.0 | |\n');
    expect(v.load).toContain('기기 부하');
    expect(v.table).toHaveLength(4);
  });
});
