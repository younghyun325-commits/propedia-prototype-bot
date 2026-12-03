/**
 * P60(뒷처리) 공시지가 섹션의 "불러오는 중" 글도 쉬운 설명 첫 등장 규칙(P29 E)을 따른다 — TermText로 감싼다.
 * 느린 기기에서 펼친 직후 이 상태로 검사되면 tests/p39-term-expanded가 '공시지가'를 잡던 흔들림(P60 verify 2회차, 부하 1.5코어).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LAND_PRICE_COPY } from '../src/lib/landPriceCopy';

describe('P60 공시지가 불러오는 중 글', () => {
  it('글에 사전 용어(공시지가)가 있고, 화면은 TermText로 감싼다', () => {
    expect(LAND_PRICE_COPY.loading).toContain('공시지가');
    const src = fs.readFileSync(path.resolve(__dirname, '..', 'src', 'components', 'landPrice', 'LandPriceBody.tsx'), 'utf8');
    expect(src).toContain('<TermText text={C.loading} />');
    // 맨 글자로 넣는 자리(>{C.loading}<)가 없다
    expect(src).not.toMatch(/>\s*\{C\.loading\}\s*</);
  });
});
