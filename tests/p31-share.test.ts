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
      for (const k of SENSITIVE_KEYS) p.fields[k] = { ...p.fields[k]!, value: 123456789, source: 'user', locked: true };
      const out = serializeForShare(p);
      for (const k of SENSITIVE_KEYS) expect(out.fields).not.toHaveProperty(k);
      const json = JSON.stringify(out);
      expect(json).not.toContain('123456789');
      for (const v of [s.funding.cashMan, s.funding.disposableAssetsMan, s.loanCommon.annualIncomeMan])
        if (typeof v === 'number' && v > 100) expect(json).not.toContain(String(v));
      expect(out.fields['listing.use']).toBe(s.listing.use);
    });
});

describe('P31 B-5 → P41 C-2 상단바 공유', () => {
  it('공유 버튼은 조건 링크 v2를 클립보드에만 복사한다(누를 때 lib/shareLink를 받음 — 주소·네트워크·파일 없음, 돈·대출 칸 없음)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/components/TopBar.tsx'), 'utf8');
    const btn = /<button[\s\S]*?aria-label="공유"[\s\S]*?>/.exec(src)?.[0] ?? '';
    expect(btn).not.toBe('');
    expect(src).toMatch(/import\('\.\.\/lib\/shareLink'\)/);
    // TopBar 자체는 클립보드·주소를 만지지 않는다(첫 화면 묶음)
    expect(src).not.toMatch(/clipboard|navigator\.share|location\.hash|URLSearchParams|createObjectURL/);
    const share = fs.readFileSync(path.resolve(__dirname, '../src/lib/shareLink.ts'), 'utf8');
    expect(share).toMatch(/navigator\.clipboard\.writeText/);
    expect(share).not.toMatch(/fetch\(|navigator\.share|location\.hash\s*=|sendBeacon|createObjectURL/);
    expect(share).toMatch(/profileToLinkEntries/);
  });
});
