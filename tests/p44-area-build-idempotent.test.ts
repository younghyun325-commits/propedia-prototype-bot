/**
 * P44 멱등: 같은 표본 입력으로 두 번 만들면 바이트가 같다(실행 시각 없음·키 순서 고정). 입력 순서를 섞어도 같다. 네트워크 없음.
 */
import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import { buildComplexAreas, type BuildAreasInput } from '../src/engine/areaInfo';
import { P44_SAMPLE as SAMPLE } from './helpers/p44Sample';

const bytes = (inp: BuildAreasInput) => JSON.stringify(buildComplexAreas(inp)) + '\n';
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

describe('P44 build:areas 멱등', () => {
  it('두 번 만들어 sha256이 같다', () => {
    expect(sha(bytes(SAMPLE))).toBe(sha(bytes(SAMPLE)));
  });
  it('거래·단지 입력 순서를 바꿔도 같은 바이트', () => {
    const shuffled: BuildAreasInput = {
      ...SAMPLE,
      complexIds: [...SAMPLE.complexIds].reverse(),
      sales: [...SAMPLE.sales].reverse(),
      rents: [...SAMPLE.rents].reverse(),
      kapt: new Map([...SAMPLE.kapt.entries()].reverse()),
    };
    expect(bytes(shuffled)).toBe(bytes(SAMPLE));
  });
});
