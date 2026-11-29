/**
 * P63-2 §5-1(D259): verify는 남은 화면 검사 프로세스(헤드리스 Chrome·미리보기 서버)를 알리기만 하고 끄지 않는다.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leftoverLine } from '../scripts/verify';

describe('P63-2 verify 남은 프로세스 경고', () => {
  it('없거나 못 세면 줄 없음', () => {
    expect(leftoverLine(null)).toBeNull();
    expect(leftoverLine({ headlessChrome: 0, previews: 0 })).toBeNull();
  });
  it('있으면 수를 적은 경고 한 줄', () => {
    const l = leftoverLine({ headlessChrome: 2, previews: 1 })!;
    expect(l).toContain('헤드리스 Chrome 2개');
    expect(l).toContain('미리보기 서버 1개');
    expect(l).toContain('자동으로 끄지 않음');
  });
  it('verify는 프로세스를 끄지 않는다(taskkill·Stop-Process·kill 없음)', () => {
    const src = readFileSync('scripts/verify.ts', 'utf8');
    expect(src).not.toMatch(/taskkill|Stop-Process|process\.kill\(/);
  });
});
