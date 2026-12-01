/** A08 P1-2(H-71 보수 규칙): uncertain 날은 공휴일로 막고, 확정 공휴일도 막고, 평일은 통과. 목록 밖의 해는 HOLIDAY_DATA_MISSING. */
import { describe, expect, it } from 'vitest';
import { canPlaceCall, type CanPlaceCallInput } from '../../src/engine/calls/canPlaceCall';
import { loadHolidaySource } from '../../src/engine/calls/holidaySet';
import manual from '../../src/data/calls/holidays-manual.json';

const kst = (s: string) => new Date(`${s}:00+09:00`);
const base = (now: Date): CanPlaceCallInput => ({
  now,
  flags: { callsEnabled: true, allowlistOnly: false },
  allowlist: new Set(),
  broker: { reg_no: 'R1', phone: '010-0000-0001' },
  optOut: new Set(),
  counts: { today: 0, week: 0 },
  holidays: loadHolidaySource(),
  request: { paid: true, consents: ['server_store', 'call_proxy'], approvedScriptHash: 'h' },
  scriptHash: 'h',
  itemState: { answered: 0, attempted: 0 },
});
const blocks = (i: CanPlaceCallInput) => {
  const r = canPlaceCall(i);
  return r.ok ? [] : r.blocks;
};

describe('A08 공휴일 보수 규칙', () => {
  it('uncertain으로 표시된 날(제헌절 2027-07-19 대체, 2026-12-25)은 공휴일로 막는다', () => {
    const unc = (manual.days as { date: string; confidence: string }[]).filter((d) => d.confidence === 'uncertain').map((d) => d.date);
    expect(unc).toContain('2026-07-17');
    expect(unc).toContain('2026-12-25');
    expect(blocks(base(kst('2027-07-19T14:00')))).toEqual(['HOLIDAY']);
    expect(blocks(base(kst('2026-12-25T14:00')))).toEqual(['HOLIDAY']);
  });
  it('확정 공휴일(2027-03-01)도 막는다', () => {
    expect(blocks(base(kst('2027-03-01T14:00')))).toEqual(['HOLIDAY']);
  });
  it('평일 영업시간은 통과(통화 기능 꺼짐 플래그만 빼고 본 경우)', () => {
    expect(blocks(base(kst('2026-12-02T14:00')))).toEqual([]);
  });
  it('목록 밖의 해(2028년)는 HOLIDAY_DATA_MISSING', () => {
    expect(blocks(base(kst('2028-03-02T14:00')))).toContain('HOLIDAY_DATA_MISSING');
  });
});
