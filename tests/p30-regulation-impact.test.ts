/**
 * P30 H regulationImpact(P32 신호등용, 이번에는 인스펙터 "나에게 무슨 뜻인가요?"에만): H-2 표의 모든 줄,
 * 기간이 지나면 block → check(G-3), D21 기본값 (a) 상수 하나.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { RegulationsFileSchema } from '../src/data/regulations';
import { LAND_PERMIT_RENTAL_SEVERITY, RENTAL_UNKNOWN_TEXT, regulationImpact, rentalBlockText } from '../src/lib/regulationImpact';

const file = RegulationsFileSchema.parse(JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/regulations.json'), 'utf8')));
// P63-2d H-53: 실제 파일은 영현 일괄 승인으로 verified true(배지 없음) — 배지 규칙은 확인 전 사본(LP·ADJ)으로 본다
const draft = <T extends { verified: boolean }>(r: T) => ({ ...r, verified: false, verifiedOn: undefined, verifiedBy: undefined });
const LP_REAL = file.regulations.find((r) => r.id === 'land-permit-seoul-apt')!;
const LP = draft(LP_REAL);
const ADJ = draft(file.regulations.find((r) => r.id === 'adjusted-area')!);
const T = '2026-11-20';
const imp = (usage: 'live' | 'jeonse' | 'wolse', propertyType: 'apartment' | 'officetel', status: 'applies' | 'not-applies' | 'unknown', today = T) =>
  regulationImpact({ usage, propertyType, landPermit: { status } }, LP, today);

describe('P30 H-2 판정 표', () => {
  it('D21 기본값 (a): 상수 하나', () => {
    expect(LAND_PERMIT_RENTAL_SEVERITY).toBe('block');
  });
  it('아파트 + 적용 + 전세·월세 놓기 + 기간 안 → block, 2년 직접 거주 문장(기간은 yaml 의무에서)', () => {
    for (const u of ['jeonse', 'wolse'] as const) {
      const r = imp(u, 'apartment', 'applies');
      expect(r).toEqual({
        severity: 'block',
        reasonCode: 'land-permit-rental',
        text: '토지거래허가구역 아파트는 사면 2년 동안 직접 살아야 해서, 바로 전세·월세를 줄 수 없어요.',
        badge: '확인 전',
      });
    }
    expect(rentalBlockText({ obligations: ['허가받아 사면 3년 동안 직접 살아야 함'] })).toContain('3년 동안');
    // 실제 파일(P63-2d verified true): 같은 판정, 배지 없음
    expect(regulationImpact({ usage: 'jeonse', propertyType: 'apartment', landPermit: { status: 'applies' } }, LP_REAL, T)).toMatchObject({ severity: 'block', badge: null });
  });
  it('같은데 기간이 지남(2027-01-01) → check(expired)', () => {
    const r = imp('jeonse', 'apartment', 'applies', '2027-01-01');
    expect(r.severity).toBe('check');
    expect(r.reasonCode).toBe('expired');
    expect(r.text).toMatch(/\(기간이 지나 다시 확인이 필요해요\)$/);
  });
  it('아파트 + 모름 + 전세·월세 놓기 → check', () => {
    expect(imp('wolse', 'apartment', 'unknown')).toMatchObject({ severity: 'check', reasonCode: 'land-permit-unknown', text: RENTAL_UNKNOWN_TEXT });
  });
  it('실거주, 또는 오피스텔 → none', () => {
    expect(imp('live', 'apartment', 'applies').severity).toBe('none');
    expect(imp('live', 'apartment', 'unknown').severity).toBe('none');
    for (const u of ['live', 'jeonse', 'wolse'] as const) expect(imp(u, 'officetel', 'not-applies').severity).toBe('none');
  });
  it('조정대상지역·투기과열지구는 신호등 사유 없음(none), 확인 전 배지', () => {
    const r = regulationImpact({ usage: 'jeonse', propertyType: 'apartment', landPermit: { status: 'applies' } }, ADJ, T);
    expect(r.severity).toBe('none');
    expect(r.badge).toBe('확인 전');
  });
});
