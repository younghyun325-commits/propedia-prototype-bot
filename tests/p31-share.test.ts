/**
 * P31 serializeForShare에 돈 필드가 하나도 없음 + 상단바 '공유' 경로 검사(B-5: 지금은 아무것도 내보내지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { SENSITIVE_KEYS, serializeForShare } from '../src/engine/conditions/share';
import { FIELD_DEFS } from '../src/engine/conditions/fields';

const NOW = '2026-11-20T00:00:00.000Z';

describe('P31 serializeForShare', () => {
  it('돈 필드 목록은 보유 자산·세부·대출·소득·기존 대출·신용점수·가격 기준·검토 가격', () => {
    expect([...SENSITIVE_KEYS].sort()).toEqual(
      [
        'funding.totalAssetsMan',
        'funding.cashMan',
        'funding.disposableAssetsMan',
        'funding.returningDepositMan',
        'funding.loanChoice',
        'funding.loanTypes',
        'loanCommon.annualIncomeMan',
        'loanCommon.existingMortgageMan',
        'loanCommon.existingCreditLimitMan',
        'loanCommon.existingOtherMan',
        'loanCommon.creditScoreBand',
        'price.limit',
        'funding.chosen',
      ].sort(),
    );
    for (const d of FIELD_DEFS) if (d.sensitive) expect([d.key, d.allowAi, d.allowLink]).toEqual([d.key, false, false]);
  });

  for (const preset of PRESETS)
    it(`${preset.id}: 내보낸 값에 돈 필드·금액이 없다`, () => {
      const s = preset.build().sections;
      const p = profileFromSections(s, { now: NOW, batchId: 'm' });
      // 돈 필드를 모두 잠근 값으로 채워도 빠진다
      for (const k of SENSITIVE_KEYS) p.fields[k] = { ...p.fields[k]!, value: 123456789, source: 'user_edited', locked: true };
      const out = serializeForShare(p);
      for (const k of SENSITIVE_KEYS) expect(out.fields).not.toHaveProperty(k);
      const json = JSON.stringify(out);
      expect(json).not.toContain('123456789');
      for (const v of [s.funding.cashMan, s.funding.disposableAssetsMan, s.loanCommon.annualIncomeMan])
        if (typeof v === 'number' && v > 100) expect(json).not.toContain(String(v));
      expect(out.fields['listing.use']).toBe(s.listing.use);
    });
});

describe('P31 B-5 상단바 공유', () => {
  it('공유 버튼은 아무 값도 내보내지 않는다(클릭 처리·주소·클립보드·파일 없음)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/components/TopBar.tsx'), 'utf8');
    const btn = /<button[^>]*aria-label="공유"[^>]*>/.exec(src)?.[0] ?? '';
    expect(btn).not.toBe('');
    expect(btn).not.toMatch(/onClick/);
    expect(src).not.toMatch(/clipboard|navigator\.share|location\.hash|URLSearchParams|createObjectURL/);
  });
});
