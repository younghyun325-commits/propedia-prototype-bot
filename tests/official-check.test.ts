/** P5.3 A-2 공시가격 열 배치 직접 대조(confirm:official)·골드셋 연결 해제 표시 */
import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import {
  CheckFileSchema,
  checkFileText,
  compareCheck,
  confirmLayoutText,
  type CheckEntry,
} from '../scripts/gangnam/officialCheck';
import { OfficialLayoutSchema } from '../scripts/gangnam/official';
import { markUnlinked, UNLINK_NOTE_A3 } from '../scripts/gangnam/goldset';

const cols = { area: 21, price: 22, areaName: '전용면적 ㎡(추정)', priceName: '공시가격 원(추정)' };
const cells = (area: string, price: string) => {
  const c = Array.from({ length: 25 }, (_, i) => `v${i}`);
  c[20] = '1203';
  c[21] = area;
  c[22] = price;
  return c;
};
const entry = (i: number, p: Partial<CheckEntry> = {}): CheckEntry => ({
  id: `check-${i}`,
  file: 'f.TXT',
  line: i,
  road_address: '서울특별시 강남구 삼성로 212',
  jibun: '대치동 316',
  complex_name: '은마',
  dong: '1',
  ho: '209',
  est_area_m2: 76.79,
  est_price_won: 2274000000,
  actual_area_m2: 76.79,
  actual_price_won: 2274000000,
  ...p,
});

describe('confirm:official 대조', () => {
  it('3개 모두 일치(면적 ±0.01㎡, 가격 정확히) → confirmed', () => {
    const out = compareCheck([entry(1), entry(2, { actual_area_m2: 76.8 }), entry(3)], cols, () =>
      cells('76.79', '2274000000'),
    );
    expect(out.status).toBe('confirmed');
  });

  it('1개 불일치 → 실패와 열 이름 출력(실제 값이 있는 열도 알려 줌)', () => {
    const out = compareCheck([entry(1), entry(2, { actual_price_won: 1203 }), entry(3)], cols, () =>
      cells('76.79', '2274000000'),
    );
    expect(out.status).toBe('mismatch');
    if (out.status !== 'mismatch') return;
    expect(out.problems).toHaveLength(1);
    expect(out.problems[0]).toMatch(/check-2/);
    expect(out.problems[0]).toMatch(/공시가격 열\(공시가격 원\(추정\), 23열\)/);
    expect(out.problems[0]).toMatch(/실제 값이 있는 열: 21열/);
  });

  it('면적 불일치도 열 이름을 출력하고, 비어 있으면 incomplete', () => {
    const out = compareCheck([entry(1, { actual_area_m2: 80 })], cols, () => null);
    expect(out.status === 'mismatch' && out.problems[0]).toMatch(
      /전용면적 열\(전용면적 ㎡\(추정\), 22열\).*어느 열에도 없음/,
    );
    expect(compareCheck([entry(1, { actual_price_won: null })], cols, () => null)).toEqual({
      status: 'incomplete',
      missing: ['check-1'],
    });
  });

  it('양식 YAML은 다시 읽을 수 있고, 맨 위에 부동산공시가격알리미 안내가 있다', () => {
    const text = checkFileText([entry(1, { actual_area_m2: null, actual_price_won: null })]);
    expect(text.split('\n')[0]).toMatch(
      /부동산공시가격알리미\(www\.realtyprice\.kr\)에서 2026년 공동주택 공시가격을 조회해 적어 주세요/,
    );
    const parsed = CheckFileSchema.parse(YAML.parse(text));
    expect(parsed.entries[0]!.actual_price_won).toBeNull();
  });

  it('확정 시 레이아웃 글: confirmed true, confirmed_by manual_check, 주석 유지', () => {
    const before =
      '# 주석\nheader: false\ncolumn_count: 25\nconfirmed: false\nchecked_source: null # 메모\nchecked_on: null\n';
    const after = confirmLayoutText(before, '직접 대조 3호', '2026-11-14');
    expect(after).toMatch(/^# 주석/);
    expect(after).toMatch(/^confirmed: true$/m);
    expect(after).toMatch(/^confirmed_by: 'manual_check'$/m);
    expect(after).toMatch(/^checked_source: '직접 대조 3호'$/m);
    expect(after).toMatch(/^checked_on: '2026-11-14'$/m);
    expect(OfficialLayoutSchema.shape.confirmed_by.safeParse('manual_check').success).toBe(true);
    expect(OfficialLayoutSchema.shape.confirmed_by.safeParse('guess').success).toBe(false);
  });
});

describe('골드셋 연결 해제 표시(A-3)', () => {
  it('연결이 끊긴 항목은 human_checked null + 메모, 다시 실행해도 같음', () => {
    const items = [
      {
        apt_seq: 's1',
        trade_name: '삼익대청',
        kapt_name: '대청',
        kapt_code: 'K1',
        pnu: null,
        match_method: 'pnu_name',
        trade_count: 9,
        human_checked: true,
        note: '',
      },
      {
        apt_seq: 's2',
        trade_name: '도곡렉슬',
        kapt_name: '도곡렉슬',
        kapt_code: 'K2',
        pnu: null,
        match_method: 'pnu_name',
        trade_count: 9,
        human_checked: true,
        note: '',
      },
    ];
    const cur = (s: string) => (s === 's2' ? 'K2' : null);
    const a = markUnlinked(items, cur);
    expect(a.changed).toEqual(['s1']);
    expect(a.items[0]).toMatchObject({ human_checked: null, note: UNLINK_NOTE_A3 });
    expect(a.items[1]!.human_checked).toBe(true);
    expect(markUnlinked(a.items, cur).changed).toEqual([]);
  });
});
