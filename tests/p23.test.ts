/**
 * P23 결정 반영(docs/review/DECISIONS.md) 고정:
 *  - D4-(c) 코드가 읽지 않는 규칙 7개는 status: parked(값·verified 판단과 무관), /dev/status·DATA_ASOF에 "보류"
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Rule } from '../src/data/types';
import { RuleRowSchema } from '../src/data/types';
import { buildDataStatus, dataStatusMarkdown } from '../scripts/review/dataStatus';

const ROOT = path.resolve(__dirname, '..');
type RuleX = Rule & { status?: string; status_note?: string; verified_note?: string };
const RULES = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/rules.json'), 'utf8')) as { rules: RuleX[] }).rules;

// P36 B: future.floor_height_m(미래 건물 층고, 화면 연결은 P37)도 보류
export const PARKED = [
  'future.floor_height_m',
  'housing_count.officetel_residential',
  'officetel.housing_count',
  'officetel.jeonse_loan',
  'officetel.loan.ltv',
  'officetel.tax.acquisition.rate',
  'realization.house.2026',
  'realization.land.2026',
];

describe('P23 D4 보류 규칙', () => {
  it('8개(P23 7개 + P36 미래 층고)만 status: parked + 사유 "화면 미연결", 값은 그대로', () => {
    const parked = RULES.filter((r) => r.status === 'parked');
    expect(parked.map((r) => r.rule_key).sort()).toEqual(PARKED);
    for (const r of parked) expect(r.status_note).toBe('화면 미연결');
    const v = Object.fromEntries(parked.map((r) => [r.rule_key, r.value]));
    expect(v['realization.house.2026']).toEqual({ ratio: 0.536 });
    expect(v['realization.land.2026']).toEqual({ ratio: 0.655 });
    expect(v['future.floor_height_m']).toEqual({ m: 3 });
    for (const k of PARKED.filter((x) => /^(housing_count|officetel)\./.test(x))) expect(v[k]).toBeNull();
  });
  it('status는 parked만 받는다', () => {
    const row = RULES.find((r) => r.rule_key === 'officetel.loan.ltv')!;
    expect(RuleRowSchema.safeParse(row).success).toBe(true);
    expect(RuleRowSchema.safeParse({ ...row, status: 'hidden' }).success).toBe(false);
  });
  it('/dev/status 자료와 DATA_ASOF 표에 "보류" 칸', () => {
    const s = buildDataStatus(ROOT);
    expect(s.rules.rows.filter((r) => r.parked).map((r) => r.rule_key).sort()).toEqual(PARKED);
    expect(s.rules.rows.find((r) => r.rule_key === 'officetel.loan.ltv')!.parked).toBe('화면 미연결');
    const md = dataStatusMarkdown(s);
    expect(md).toContain('| rule_key | 분류 | 이름 | 검증 | 값 | 확인일 | 보류 |');
    expect(md.match(/보류\(화면 미연결\)/g)).toHaveLength(PARKED.length);
  });
});
