/** A08-3 서버 로그 규칙: src/server는 console을 log.ts에서만 부른다, 가림 함수 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { redact, redactText } from '../../src/server/log';

const DIR = path.join(__dirname, '..', '..', 'src', 'server');
const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]));

describe('서버 로그', () => {
  it('console 호출은 log.ts 한 곳', () => {
    const bad = files(DIR).filter((f) => !f.endsWith(`${path.sep}log.ts`) && /\bconsole\./.test(fs.readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('민감한 키는 깊이와 상관없이 가림', () => {
    expect(redact({ a: { budget_band: '7', nested: [{ phone: 'x' }] }, status: 201 })).toEqual({ a: { budget_band: '[redacted]', nested: [{ phone: '[redacted]' }] }, status: 201 });
    expect(redact({ payload: { cx_ids: ['a'] } })).toEqual({ payload: '[redacted]' });
  });
  it('글 안의 이메일·전화·토큰·키 모양을 가림', () => {
    const t = redactText('a@b.co 010-1234-5678 Bearer abc.def eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig sb_secret_xyz');
    expect(t).not.toMatch(/a@b\.co|1234-5678|abc\.def|eyJhbGci|sb_secret_xyz/);
  });
});
