import { describe, expect, it } from 'vitest';
import { toggleMulti } from './utils';

const opts = [
  { value: 'mortgage', label: '주택담보대출' },
  { value: 'credit', label: '신용대출' },
  { value: 'unknown', label: '아직 모르겠어요', exclusive: true },
] as const;

describe('toggleMulti (multi + exclusive)', () => {
  it('일반 항목은 추가·해제', () => {
    expect(toggleMulti(opts, [], 'mortgage')).toEqual(['mortgage']);
    expect(toggleMulti(opts, ['mortgage'], 'credit')).toEqual(['mortgage', 'credit']);
    expect(toggleMulti(opts, ['mortgage', 'credit'], 'mortgage')).toEqual(['credit']);
  });
  it("'아직 모르겠어요'를 고르면 나머지를 해제하고, 다른 항목을 고르면 그것이 풀린다", () => {
    expect(toggleMulti(opts, ['mortgage', 'credit'], 'unknown')).toEqual(['unknown']);
    expect(toggleMulti(opts, ['unknown'], 'credit')).toEqual(['credit']);
  });
});
