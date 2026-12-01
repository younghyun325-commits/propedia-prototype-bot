/**
 * A08(D342) H-62b 잠금 감시. H62B_APPROVED를 true로 바꾸는 것은 영현 님 지시로만(CLAUDE.md 0절·release-gates H-62).
 * 이 시험이 실패하면 그 변경을 되돌리거나, 영현 님 지시를 받은 커밋에서 이 시험과 함께 바꾼다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { H62B_APPROVED } from '../../src/server/config/gates';

describe('H-62b 잠금', () => {
  it('H62B_APPROVED는 false', () => {
    expect(H62B_APPROVED).toBe(false);
  });
  it('환경 변수로 풀리는 코드가 없다(파일에 process.env·import.meta.env 없음)', () => {
    const text = fs.readFileSync(path.join(__dirname, '../../src/server/config/gates.ts'), 'utf8');
    expect(text).not.toMatch(/process\.env|import\.meta\.env/);
    expect(text).toMatch(/export const H62B_APPROVED = false as const;/);
  });
});
