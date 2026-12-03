/**
 * DS5-2 P0 — ① 새 화면 코드·문구에 걷는 시간·도보 표현이 없다(D465) ② 세대당 주차 계산 규칙을 고정(D468)
 * ③ 새 사실 id(trade.{band}.points_36m · rent.{band}.jeonse_n)가 목록에 있고 실제 사실 파일에 나온다.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parkingPerHousehold, tradePointsOf } from '../../src/engine/facts/build';

const ROOT = path.resolve(__dirname, '../..');
const walkFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? walkFiles(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });

describe('P0-1 걷는 시간·도보 표현 없음(새 화면)', () => {
  // 금지어 목록 자체(glossary.ts)와 문구 검사기의 함수 이름(walk)은 화면 글이 아니라 뺀다
  const files = [...walkFiles(path.join(ROOT, 'src/app/v2')), ...walkFiles(path.join(ROOT, 'src/copy')), ...walkFiles(path.join(ROOT, 'src/ui'))].filter(
    (f) => !/[\\/]copy[\\/](glossary|check|sentence)\.ts$/.test(f),
  );
  it.each(files.map((f) => [path.relative(ROOT, f), f]))('%s', (_n, f) => {
    const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(src).not.toMatch(/걷는|도보|걸어서|walk_min|walkMinutes|WALK_M_PER_MIN/);
  });
});

describe('P0-2 세대당 주차(D461·D468)', () => {
  it('주차 대수 ÷ 세대수, 소수 첫째 자리 반올림', () => {
    expect(parkingPerHousehold(3010, 4424)).toBe(0.7);
    expect(parkingPerHousehold(500, 400)).toBe(1.3);
    expect(parkingPerHousehold(125, 100)).toBe(1.3);
    expect(parkingPerHousehold(124, 100)).toBe(1.2);
  });
  it('없거나 0이면 값 없음(0대로 보이지 않게)', () => {
    expect(parkingPerHousehold(null, 100)).toBeNull();
    expect(parkingPerHousehold(0, 100)).toBeNull();
    expect(parkingPerHousehold(100, 0)).toBeNull();
    expect(parkingPerHousehold(100, null)).toBeNull();
    expect(parkingPerHousehold(Number.NaN, 100)).toBeNull();
  });
  it('실제 사실 파일 값 = 같은 파일의 주차 대수 ÷ 세대수(출처 하나: K-apt 상세 정보)', () => {
    const dir = path.join(ROOT, 'public/data/gangnam/complex-facts');
    let n = 0;
    for (const name of readdirSync(dir).filter((x) => x.startsWith('kapt-'))) {
      const f = JSON.parse(readFileSync(path.join(dir, name), 'utf8')) as { facts: { id: string; value: unknown; source: string }[] };
      const v = (id: string) => f.facts.find((x) => x.id === id);
      const per = v('complex.parking_per_household');
      if (!per) continue;
      expect(per.value).toBe(parkingPerHousehold(v('complex.parking')?.value as number | null, v('complex.households')?.value as number | null));
      if (per.value !== null) expect(per.source).toBe(v('complex.parking')?.source);
      n++;
    }
    expect(n).toBeGreaterThan(200);
  });
});

describe('P0 새 사실 id', () => {
  it('fact-ids.yaml에 있음', () => {
    const y = readFileSync(path.join(ROOT, 'data-src/fact-ids.yaml'), 'utf8');
    expect(y).toContain("id: 'trade.{band}.points_36m'");
    expect(y).toContain("id: 'rent.{band}.jeonse_n'");
  });
  it('tradePointsOf: 해제 빼고, 직거래는 1로 표시, 늦은 순, 층·면적 담음', () => {
    const sales = {
      apt: {
        period: { from: '2023-12', to: '2026-11' },
        records: [
          { complex_id: 'a', area_m2: 84.9, floor: 7, price_man: 120000, contract_date: '2026-01-02', deal_type: '중개거래', cancelled: false },
          { complex_id: 'a', area_m2: 84.9, floor: 3, price_man: 90000, contract_date: '2026-03-02', deal_type: '직거래', cancelled: false },
          { complex_id: 'a', area_m2: 84.9, floor: 9, price_man: 130000, contract_date: '2026-05-02', deal_type: '중개거래', cancelled: true },
          { complex_id: 'b', area_m2: 84.9, floor: 9, price_man: 130000, contract_date: '2026-05-02', deal_type: '중개거래', cancelled: false },
        ],
      },
      officetel: null,
    };
    const m = tradePointsOf('a', true, null, { sales });
    expect([...m.keys()]).toEqual(['30']);
    expect(m.get('30')).toEqual([
      ['2026-03-02', 90000, 84.9, 3, 1],
      ['2026-01-02', 120000, 84.9, 7, 0],
    ]);
  });
});
