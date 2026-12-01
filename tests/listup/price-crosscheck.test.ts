/** A04 표본 50곳: 리스트업 가격 기준(추정 범위)이 /pro가 읽는 estimates.json·officetel-estimates.json 값과 같다(화면 간 숫자 일치) */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadListupData } from '../../scripts/listup/loadData';
import { priceBasis } from '../../src/engine/listup/priceBasis';
import { ROOT, TODAY } from './helpers';

type Row = { complex_id: string; area_band: string; low_man: number | null; mid_man: number | null; high_man: number | null; grade: string | null };
const read = (f: string) => (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', f), 'utf8')) as { rows: Row[] }).rows;

describe('A04 price-crosscheck', () => {
  const data = loadListupData(ROOT);
  const rows = [...read('estimates.json'), ...read('officetel-estimates.json')].filter((r) => r.mid_man !== null && r.low_man !== null && r.high_man !== null);
  const ids = [...new Set(rows.map((r) => r.complex_id))].sort();
  const sample = ids.filter((_, i) => i % Math.floor(ids.length / 50) === 0).slice(0, 50);
  it('표본 50곳 × 평형대마다 같은 값', () => {
    expect(sample.length).toBe(50);
    let n = 0;
    for (const id of sample) {
      const cx = data.master.complexes.find((c) => c.cx_id === id)!;
      for (const r of rows.filter((x) => x.complex_id === id)) {
        const b = priceBasis(cx, r.area_band.replace('+', 'p'), TODAY);
        expect(b).toMatchObject({ kind: 'estimate', p50: r.mid_man, low80: r.low_man, high80: r.high_man, grade: r.grade });
        n++;
      }
    }
    expect(n).toBeGreaterThanOrEqual(50);
  });
});
