/**
 * P42 A-6 서버 함수 묶음 일치 검사는 묶음을 다시 만들지 않고 머리의 원본 해시만 비교한다(빠름). 원본 하나만 바꿔도 해시가 달라진다.
 * 실제로 다시 묶어 같은지는 verify의 build:mcp --check 단계가 본다(단계표에 시간이 따로 보임).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HASH_PREFIX, INPUTS_PREFIX, MCP_BUNDLE_OUT, inputsHash, readBundleStamp, readRepoFile } from '../scripts/mcp/bundle';
import { VERIFY_STEPS } from '../scripts/verify';

const ROOT = process.cwd();
const code = fs.readFileSync(path.join(ROOT, MCP_BUNDLE_OUT), 'utf8');
const stamp = readBundleStamp(code)!;

describe('P42 A-6 묶음 해시', () => {
  it('머리 넷째 줄 안에 해시·원본 목록이 있고, 원본은 저장소 파일이다', () => {
    const head = code.split('\n', 5);
    expect(head.some((l) => l.startsWith(HASH_PREFIX))).toBe(true);
    expect(head.some((l) => l.startsWith(INPUTS_PREFIX))).toBe(true);
    expect(stamp.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(stamp.inputs).toContain('src/mcp/entry.ts');
    expect(stamp.inputs.every((f) => !f.includes('node_modules'))).toBe(true);
    for (const f of stamp.inputs) expect(fs.existsSync(path.join(ROOT, ...f.split('/'))), f).toBe(true);
  });

  it('해시 = 지금 원본 해시(묶음을 다시 만들지 않음)', () => {
    expect(inputsHash(stamp.inputs, readRepoFile(ROOT))).toBe(stamp.hash);
  });

  it('원본 하나만 바꿔도(한 글자) 해시가 달라진다 · 줄바꿈 CRLF/LF는 같은 해시', () => {
    const read = readRepoFile(ROOT);
    const target = 'src/mcp/tools.ts';
    expect(stamp.inputs).toContain(target);
    const changed = inputsHash(stamp.inputs, (f) => (f === target ? read(f) + ' ' : read(f)));
    expect(changed).not.toBe(stamp.hash);
    const crlf = inputsHash(stamp.inputs, (f) => read(f).replace(/\n/g, '\r\n'));
    expect(crlf).toBe(stamp.hash);
  });

  it('verify에 build:mcp --check 단계가 있다(P63-0 §6부터 맨 앞 — 묶음이 오래됐으면 테스트 전에 멈춤)', () => {
    const names = VERIFY_STEPS.map((s) => s.name);
    expect(names.indexOf('build:mcp --check')).toBe(0);
  });
});
