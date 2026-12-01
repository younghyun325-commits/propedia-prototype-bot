// A03b D-4 영업시간 판정·공휴일 목록 형식(픽스처만, 네트워크 없음)
import { describe, expect, it } from 'vitest';
import { checkBusinessHours } from '../../../src/engine/calls/hours';
import { holidaySourceFrom, loadHolidaySource } from '../../../src/engine/calls/holidaySet';
import { buildHolidays, holidayProblems, itemsOf } from '../../../scripts/holidays/build-holidays';
import { holidayEmpty } from '../../../scripts/holidays/fetch-holidays';
import holidaysJson from '../../../src/data/calls/holidays.json';

// 픽스처 공휴일(판정 시험용 입력 — 실제 목록은 build:holidays가 만든다)
const HOL = new Set(['2026-01-01', '2026-03-02']);
/** 서울 시각 'YYYY-MM-DDTHH:mm' → Date */
const kst = (s: string) => new Date(`${s}:00+09:00`);
const at = (s: string) => checkBusinessHours(kst(s), HOL);

describe('checkBusinessHours(서울 시각)', () => {
  it('평일(2026-12-01 화)', () => {
    expect(at('2026-12-01T09:59')).toEqual({ ok: false, reason: 'BEFORE_OPEN' });
    expect(at('2026-12-01T10:00')).toEqual({ ok: true });
    expect(at('2026-12-01T11:59')).toEqual({ ok: true });
    expect(at('2026-12-01T12:00')).toEqual({ ok: false, reason: 'LUNCH' });
    expect(at('2026-12-01T12:59')).toEqual({ ok: false, reason: 'LUNCH' });
    expect(at('2026-12-01T13:00')).toEqual({ ok: true });
    expect(at('2026-12-01T18:29')).toEqual({ ok: true });
    expect(at('2026-12-01T18:30')).toEqual({ ok: false, reason: 'AFTER_CLOSE' });
    expect(at('2026-12-01T18:31')).toEqual({ ok: false, reason: 'AFTER_CLOSE' });
  });
  it('토요일(2026-12-05)', () => {
    expect(at('2026-12-05T14:59')).toEqual({ ok: true });
    expect(at('2026-12-05T15:00')).toEqual({ ok: false, reason: 'AFTER_CLOSE' });
    expect(at('2026-12-05T12:30')).toEqual({ ok: false, reason: 'LUNCH' });
  });
  it('일요일·공휴일·대체공휴일·연말 평일', () => {
    expect(at('2026-12-06T11:00')).toEqual({ ok: false, reason: 'SUNDAY' });
    expect(at('2026-01-01T11:00')).toEqual({ ok: false, reason: 'HOLIDAY' });
    expect(at('2026-03-02T11:00')).toEqual({ ok: false, reason: 'HOLIDAY' });
    expect(at('2026-12-31T11:00')).toEqual({ ok: true });
  });
  it('같은 순간이면 UTC로 만든 Date와 +09:00으로 만든 Date가 같은 결과', () => {
    for (const s of ['2026-12-01T09:59', '2026-12-01T12:00', '2026-12-01T18:30', '2026-01-01T11:00', '2026-12-05T23:30']) {
      const d = kst(s);
      expect(checkBusinessHours(new Date(d.toISOString()), HOL)).toEqual(checkBusinessHours(d, HOL));
    }
    // 서울 자정 직후 = UTC 전날 15시대 — 날짜는 서울 기준
    expect(checkBusinessHours(new Date('2025-12-31T15:30:00Z'), HOL)).toEqual({ ok: false, reason: 'HOLIDAY' });
  });
});

const body = (items: unknown) => JSON.stringify({ response: { header: { resultCode: '00', resultMsg: 'NORMAL SERVICE.' }, body: { items, numOfRows: 50, pageNo: 1, totalCount: Array.isArray(items) ? items.length : items ? 1 : 0 } } });
const item = (locdate: number, dateName: string, isHoliday = 'Y') => ({ dateKind: '01', dateName, isHoliday, locdate, seq: 1 });

describe('build:holidays(픽스처 응답)', () => {
  it('Y만·대체공휴일 kind·같은 날 합치기·item 하나/여럿/없음', () => {
    const out = buildHolidays(
      [
        body({ item: item(20260101, '1월1일') }),
        body({ item: [item(20260301, '삼일절'), item(20260302, '대체공휴일(삼일절)'), item(20260305, '기념일', 'N')] }),
        body(''),
        body({ item: [item(20261003, '개천절'), item(20261003, '추석')] }),
      ],
      '2026-12-01',
      [2026],
    );
    expect(out.days).toEqual([
      { date: '2026-01-01', name: '1월1일', kind: 'holiday' },
      { date: '2026-03-01', name: '삼일절', kind: 'holiday' },
      { date: '2026-03-02', name: '대체공휴일(삼일절)', kind: 'substitute' },
      { date: '2026-10-03', name: '개천절·추석', kind: 'holiday' },
    ]);
    expect(itemsOf(body(''))).toEqual([]);
    expect(holidayEmpty(body(''))).toBe(true);
    expect(holidayEmpty(body({ item: item(20260101, '1월1일') }))).toBe(false);
  });
  it('형식 검사: 날짜·중복·연도별 10~25건', () => {
    const days = (y: number, n: number) => Array.from({ length: n }, (_, i) => ({ date: `${y}-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`, name: `휴일${i}`, kind: 'holiday' as const }));
    const good = { source: 's', fetched_on: '2026-12-01', years: [2026, 2027], days: [...days(2026, 15), ...days(2027, 16)] };
    expect(holidayProblems(good)).toEqual([]);
    expect(holidayProblems({ ...good, days: days(2026, 15) }).join()).toContain('2027년 0건');
    expect(holidayProblems({ ...good, days: [...good.days, good.days[0]!] }).join()).toContain('같은 날짜 두 번');
    expect(holidayProblems({ ...good, days: [...good.days, { date: '2026-13-01', name: 'x', kind: 'holiday' }] }).join()).toContain('날짜 형식');
    expect(holidayProblems({ ...good, days: [...days(2026, 26), ...days(2027, 16)] }).join()).toContain('10~25건 밖');
  });
  it('커밋된 목록: 아직 못 받았으면 API 목록을 쓰지 않음(A11a-1 — 오류 대신 수동·missing), 받았으면 형식 통과·2026·2027 모두', () => {
    const j = holidaysJson as { status: string; years: number[]; days: { date: string; name: string; kind: 'holiday' | 'substitute' }[]; source: string; fetched_on?: string };
    if (j.status === 'not_fetched') {
      expect(j.days).toEqual([]);
      expect(loadHolidaySource().kind).not.toBe('api');
    } else {
      expect(j.years).toEqual([2026, 2027]);
      expect(holidayProblems({ source: j.source, fetched_on: j.fetched_on ?? '', years: j.years, days: j.days })).toEqual([]);
      const s = loadHolidaySource();
      expect(s.kind === 'api' && s.set.has(j.days[0]!.date)).toBe(true);
    }
    const s = holidaySourceFrom({ days: [{ date: '2026-01-01', kind: 'holiday' }] }, null);
    expect(s.kind === 'api' && s.set.has('2026-01-01')).toBe(true);
  });
});
