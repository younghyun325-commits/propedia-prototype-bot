/**
 * DS5-5 P0 — "3년 넘게 매매 없음" 201곳 분류(DS5-3 184 + 17, D502)·지도 점 없는 9곳 목록·카드 문장(D500)·관문 번호 기록 표(D501).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { plainList as L } from '../../src/copy/plainList';
import { forbiddenIn } from '../../src/lib/wording';

const ROOT = path.resolve(__dirname, '../..');
interface Row {
  cx_id: string;
  name: string;
  type: 'apt' | 'officetel';
  approved_ym: string | null;
  center: unknown;
  summary: { price_gap?: string };
}
const master = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/complex-master.json'), 'utf8')) as { data_as_of: { trades: string }; complexes: Row[] };

describe('P0-1 아파트 3년 넘게 매매 없음 201곳 = DS5-3 분류 184 + 17', () => {
  const r = master.complexes.filter((x) => x.type === 'apt' && x.summary.price_gap === 'no_sale_3y');
  it('지금 201곳', () => {
    expect(r.length).toBe(201); // 고정 의도: DS5-4·DS5-5 보고서와 같은 수(자료가 바뀌면 보고서와 함께 고침)
  });
  it('17곳 중 준공 36~41개월 2곳(새 단지 문장 규칙 36개월 밖)', () => {
    const [y, m] = master.data_as_of.trades.split('-').map(Number) as [number, number];
    const months = (ym: string) => {
      const [a, b] = ym.split('-').map(Number) as [number, number];
      return (y - a) * 12 + (m - b);
    };
    const near = r.filter((x) => x.approved_ym && months(x.approved_ym) >= 36 && months(x.approved_ym) < 42);
    expect(near.map((x) => x.name).sort()).toEqual(['디아크리온강남 아파트', '삼성동 마에스트로']);
  });
  it('17곳 중 같은 지번 후보가 여럿이라 잇지 않은 3곳도 같은 문장', () => {
    for (const id of ['kapt:A13593802', 'aptseq:11680-3716', 'aptseq:11680-475']) expect(r.some((x) => x.cx_id === id), id).toBe(true);
  });
});

describe('P0-2 지도 점 없는 9곳 · 카드 문장', () => {
  it('마스터 점 없음 = docs/data/POINTS_MISSING.md 표 9줄(같은 id)', () => {
    const none = master.complexes.filter((x) => !x.center).map((x) => x.cx_id).sort();
    const doc = fs.readFileSync(path.join(ROOT, 'docs/data/POINTS_MISSING.md'), 'utf8');
    const ids = [...doc.matchAll(/^\| (kapt:\S+|aptseq:\S+|OF-\S+) \|/gm)].map((m) => m[1]).sort();
    expect(none.length).toBe(9);
    expect(ids).toEqual(none);
  });
  it('카드 작은 글씨 = "지도 위치를 확인하고 있어요"(해요체·금지어 없음)', () => {
    expect(L.noLocation).toBe('지도 위치를 확인하고 있어요');
    expect(forbiddenIn(L.noLocation)).toEqual([]);
  });
});

describe('P0-3 관문 번호 바뀐 기록 표', () => {
  it('GATES.md 맨 위에 표가 있고 H-80 = 지시서 82번', () => {
    const g = fs.readFileSync(path.join(ROOT, 'docs/review/GATES.md'), 'utf8');
    const top = g.slice(0, g.indexOf('## 요약'));
    expect(top).toContain('## 번호 바뀐 기록');
    expect(top).toMatch(/지시서의 82번 \| H-80/);
    expect(top).toContain('앞으로 지시서는 이 저장소 번호');
  });
});
