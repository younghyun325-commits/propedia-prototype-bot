/** A04 강남구 전체 listupRun 시간 — 5번 돌려 중앙값. 목표 50ms 이하(기록), 실패 기준 200ms(기기 부하 감안) */
import { describe, expect, it } from 'vitest';
import { listupRun } from '../../src/engine/listup/run';
import { loadListupData } from '../../scripts/listup/loadData';
import { listupPresets } from '../../scripts/listup/presets';
import { ROOT, TODAY } from './helpers';

describe('A04 perf', () => {
  it('강남구 전체 실행 중앙값 < 200ms', () => {
    const data = loadListupData(ROOT);
    const p = listupPresets(ROOT).find((x) => x.id === 'N1c')!.profile;
    listupRun(p, data, { today: TODAY }); // 데우기
    const ms: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      listupRun(p, data, { today: TODAY });
      ms.push(performance.now() - t0);
    }
    const med = [...ms].sort((a, b) => a - b)[2]!;
    console.log(`listupRun 강남구 전체 ${data.master.complexes.length}곳 중앙값 ${med.toFixed(1)}ms(목표 50ms)`);
    expect(med).toBeLessThan(200);
  });
});
