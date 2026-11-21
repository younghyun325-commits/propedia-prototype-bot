/** P37 A-2 review:screens 화면별 시간(묶음 나누기·오래 걸린 10개·P28 내역) */
import { describe, expect, it } from 'vitest';
import { p28Breakdown, timingGroup, timingSummary, TIMING_FILE, type StepTiming } from '../scripts/review/runner';

const row = (label: string, ms: number, ok = true): StepTiming => ({ label, group: timingGroup(label), start: '2026-11-21T00:00:00.000Z', ms, ok });

describe('P37 A-2 화면별 시간', () => {
  it('단계 이름 → 묶음', () => {
    expect(timingGroup('P28 S13 1280 default')).toBe('P28');
    expect(timingGroup('P37 계획 보기 3D 1280')).toBe('P37');
    expect(timingGroup('탭 320×1')).toBe('P28.2 탭');
    expect(timingGroup('용어 사전 p29-glossary.png')).toBe('P29');
    expect(timingGroup('s01-conditions-1280.png')).toBe('기본 캡처(S01~S17)');
  });
  it('오래 걸린 순 10개와 묶음별 합계', () => {
    const rows = Array.from({ length: 12 }, (_, i) => row(`P28 S0${i % 3} 900 default`, (i + 1) * 100)).concat(row('P35 성능 역삼동', 5000, false));
    const t = timingSummary(rows);
    expect(t).toMatch(/오래 걸린 10개/);
    expect(t.split('\n')[3]).toBe('| P35 성능 역삼동 | 5.0 | 실패 |');
    expect(t).toMatch(/\| P28 \| 12 \| 7\.8 \|/);
    expect(t).toMatch(/\| 합계 \| 13 \| 12\.8 \|/);
  });
  it('P28 묶음 내역(화면·폭·패널)', () => {
    const b = p28Breakdown([row('P28 S13 1280 default', 3000), row('P28 S13 900 narrow', 1000), row('P28 S01 900 default', 500), row('P31 x', 9)]);
    expect(b.screen).toEqual([{ key: 'S13', count: 2, ms: 4000 }, { key: 'S01', count: 1, ms: 500 }]);
    expect(b.width[0]).toEqual({ key: '1280', count: 1, ms: 3000 });
    expect(b.panel.map((x) => x.key)).toEqual(['default', 'narrow']);
  });
  it('기록 파일은 git 제외', async () => {
    const fs = await import('node:fs');
    expect(TIMING_FILE.replaceAll('\\', '/')).toBe('docs/review/screens-timing.json');
    expect(fs.readFileSync('.gitignore', 'utf8')).toMatch(/^docs\/review\/screens-timing\.json$/m);
  });
});
