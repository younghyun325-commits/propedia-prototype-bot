/**
 * DS5-5 A(D502) `/pro` 기능 비교표 0절 — 150줄 모두 결정(옮김·뺌·다음으로·이미 있음)이 한 번씩, 맨 위 요약 수와 같음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const doc = fs.readFileSync(path.resolve(__dirname, '../../docs/review/PRO_FEATURE_GAP.md'), 'utf8');
const sec = doc.slice(doc.indexOf('## 0. DS5-5 결정'), doc.indexOf('\n## 1.'));

describe('비교표 0절', () => {
  const rows = [...sec.matchAll(/^\| (\d+) \| [^|]+ \| \*\*(옮김|뺌|다음으로)\*\* \|/gm)].map((m) => [Number(m[1]), m[2]] as const);
  const already = sec.slice(sec.indexOf('### 이미 있음')).split('\n').slice(2).join(' ');
  const alreadyNums = [...already.matchAll(/(?:^|·)\s*(\d+) /g)].map((m) => Number(m[1]));
  it('1~150이 빠짐·겹침 없이 한 번씩', () => {
    const all = [...rows.map((r) => r[0]), ...alreadyNums].sort((a, b) => a - b);
    expect(all).toEqual(Array.from({ length: 150 }, (_, i) => i + 1));
  });
  it('요약 수 = 표 수', () => {
    const n = (k: string) => rows.filter((r) => r[1] === k).length;
    const m = /전체 150줄 = 옮김 (\d+) \/ 뺌 (\d+) \/ 다음으로 (\d+) \/ 이미 있음 (\d+)/.exec(sec)!;
    expect([n('옮김'), n('뺌'), n('다음으로'), alreadyNums.length]).toEqual([Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])]);
  });
});
