/**
 * P30 D·G regulationText: 변형 3종(chip·panel·inspector), 확인 전 배지, 오늘 날짜에 따른 상태 3종
 * (기간 안 2026-11-20, 끝 다음 날 2027-01-01, 시작 전 2025-10-01).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { RegulationsFileSchema } from '../src/data/regulations';
import { EXPIRED_SUFFIX, EXPIRED_TEXT, regulationStatus, regulationText, todaySeoulIso, withExpirySuffix } from '../src/lib/regulationText';

const file = RegulationsFileSchema.parse(JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/regulations.json'), 'utf8')));
const reg = (id: string) => file.regulations.find((r) => r.id === id)!;
// P63-2d H-53: 실제 파일은 영현 일괄 승인으로 verified true — 배지가 붙는 모양은 확인 전 사본으로 본다
const draft = <T extends { verified: boolean }>(r: T) => ({ ...r, verified: false, verifiedOn: undefined, verifiedBy: undefined });
const ADJ = draft(reg('adjusted-area'));
const LP = draft(reg('land-permit-seoul-apt'));

describe('P30 D-1 변형 3종', () => {
  it('chip: 이름·범위만(기간·자세히 없음)', () => {
    expect(regulationText(ADJ, 'chip', '2026-11-20')).toEqual({ title: '조정대상지역', scope: '서울 25개 구 전체', status: 'active', badge: '확인 전' });
  });
  it('panel: 이름·범위·기간', () => {
    expect(regulationText(LP, 'panel', '2026-11-20')).toEqual({
      title: '서울 전역 아파트 토지거래허가구역',
      scope: '서울 전역 아파트',
      period: '2025-10-20부터 2026-12-31까지',
      status: 'active',
      badge: '확인 전',
    });
    expect(regulationText(ADJ, 'panel', '2026-11-20').period).toBe('2025-10-16부터');
  });
  it('inspector: 범위 자세히까지(D-3 문구)', () => {
    const t = regulationText(ADJ, 'inspector', '2026-11-20');
    expect(t.scope).toBe('서울 25개 구 전체');
    expect(t.scopeDetail).toBe('강남·서초·송파·용산 4개 구는 그 전부터 지정, 나머지 21개 구는 2025-10-16 새로 지정');
  });
  it('세 변형의 범위 문구는 같다', () => {
    for (const r of file.regulations) {
      const s = new Set((['chip', 'panel', 'inspector'] as const).map((v) => regulationText(r, v, '2026-11-20').scope));
      expect(s.size).toBe(1);
    }
  });
  it('확인 전 배지: verified false → "확인 전", true → null', () => {
    expect(regulationText(ADJ, 'chip', '2026-11-20').badge).toBe('확인 전');
    expect(regulationText({ ...ADJ, verified: true, verifiedOn: '2026-12-20', verifiedBy: '영현' }, 'chip', '2026-11-20').badge).toBeNull();
    for (const r of file.regulations) expect(regulationText(r, 'chip', '2026-11-20').badge, r.id).toBeNull(); // 실제 파일(P63-2d)
  });
});

describe('P30 G 끝나는 날 처리(서울 날짜)', () => {
  it('기간 안(2026-11-20) → active, 상태 문구 없음', () => {
    const t = regulationText(LP, 'panel', '2026-11-20');
    expect(t.status).toBe('active');
    expect(t.statusText).toBeUndefined();
  });
  it('끝나는 날 당일(2026-12-31)은 기간 안, 다음 날(2027-01-01)부터 expired-unconfirmed', () => {
    expect(regulationStatus(LP, '2026-12-31')).toBe('active');
    const t = regulationText(LP, 'chip', '2027-01-01');
    expect(t.status).toBe('expired-unconfirmed');
    expect(t.statusText).toBe(EXPIRED_TEXT);
    expect(EXPIRED_TEXT).toBe('지정 기간이 지났어요. 연장 여부 확인 전');
  });
  it('시작 전(2025-10-01) → not-started "아직 시작 전이에요(○○부터)"', () => {
    const t = regulationText(LP, 'inspector', '2025-10-01');
    expect(t.status).toBe('not-started');
    expect(t.statusText).toBe('아직 시작 전이에요(2025-10-20부터)');
  });
  it('끝나는 날이 없는 규제는 끝나지 않는다', () => {
    expect(regulationStatus(ADJ, '2030-01-01')).toBe('active');
  });
  it('판정 문장 끝 "(기간이 지나 다시 확인이 필요해요)"는 기간이 지났을 때만', () => {
    expect(withExpirySuffix('가', 'active')).toBe('가');
    expect(withExpirySuffix('가', 'expired-unconfirmed')).toBe(`가 ${EXPIRED_SUFFIX}`);
  });
  it('오늘은 서울 시간 기준(UTC 15시 = 서울 다음 날 0시)', () => {
    expect(todaySeoulIso(new Date('2026-12-31T14:59:59Z'))).toBe('2026-12-31');
    expect(todaySeoulIso(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01');
  });
});
