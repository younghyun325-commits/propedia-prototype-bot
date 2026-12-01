/**
 * A09a-1 G 확인 요청 "보낼 값" 허용 목록(계획서 A09): 키 = 허용 목록 그대로 · 소득·현금 원값 키 없음 · 1억 이상 원값 숫자 없음 ·
 * budget_band = 1억 단위 내림 정수 글자 · 모르는 칸 하나만 더해도 스키마가 거부 · 확인 안 된 칸은 null · 연락처 null.
 * 프리셋 4개(N1c~N4c) × 켤 수 있는 스위치 16조합 = 64가지.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPayload } from '../../src/app/check/buildPayload';
import { CheckPayloadSchema, PAYLOAD_KEYS } from '../../src/engine/check/payloadSchema';
import { buildQuestions } from '../../src/engine/check/questions';
import { buildCheckScript, scriptHash } from '../../src/engine/check/script';
import { defaultToggles, TOGGLES, type Toggles } from '../../src/engine/check/toggles';
import { intakePresetProfile } from '../../scripts/review/intakePreset';
import { fundingContext } from '../../scripts/listup/presets';
import { computeListupMoney } from '../../src/lib/listupMoney';
import { confirmedProfile } from '../../src/domain/intakeProfile';

const ROOT = path.resolve(__dirname, '..', '..');
const TODAY = '2026-12-01';
const ctx = fundingContext(ROOT);
const RAW_KEY = /income|cash|asset|salary|deposit|loan_product|sell|price|man$|_won/i;
const FREE = TOGGLES.filter((t) => !t.locked).map((t) => t.id);

function walk(v: unknown, keys: string[], nums: number[]) {
  if (Array.isArray(v)) for (const x of v) walk(x, keys, nums);
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      keys.push(k);
      walk(x, keys, nums);
    }
  else if (typeof v === 'number') nums.push(v);
  else if (typeof v === 'string' && /^\d+$/.test(v)) nums.push(Number(v));
}

describe('A09a-1 보낼 값 허용 목록', () => {
  let count = 0;
  for (const id of ['N1c', 'N2c', 'N3c', 'N4c'])
    it(id, async () => {
      const { profile, sections } = intakePresetProfile(id);
      const conf = confirmedProfile(profile.fields);
      const money = computeListupMoney(profile.fields, sections, ctx);
      const budgetMan = money.band.ok ? money.band.low.priceMan : null;
      const qs = buildQuestions(conf, TODAY);
      for (let m = 0; m < 1 << FREE.length; m++) {
        const t: Toggles = { ...defaultToggles() };
        FREE.forEach((k, i) => (t[k] = Boolean(m & (1 << i))));
        const s = buildCheckScript({ cxName: '은마', areaBand: '30', profile: conf, toggles: t, budgetMan, questions: qs });
        const p = buildPayload({ items: [{ cxId: 'kapt:A13583507', area: '30', scriptHash: await scriptHash(s) }], profile: conf, budgetMan, toggles: t, questions: qs, scriptVersion: s.version });
        count++;
        expect(Object.keys(p).sort()).toEqual([...PAYLOAD_KEYS].sort());
        const keys: string[] = [];
        const nums: number[] = [];
        // 스위치 이름(income·assets 등)은 켬/끔 참·거짓만 — 값 칸이 아니므로 따로 본다
        const { toggles, ...rest } = p;
        for (const v of Object.values(toggles)) expect(typeof v).toBe('boolean');
        walk(rest, keys, nums);
        for (const k of keys) if (k !== 'kapt:A13583507') expect(k).not.toMatch(RAW_KEY);
        // 원 단위 큰 숫자(1억 = 100,000,000 이상)·만 원 단위 금액(1만 이상)이 없다 — 숫자는 구간 수·연도 정도
        for (const n of nums) expect(n).toBeLessThan(10_000);
        if (budgetMan !== null) {
          expect(p.budget_band).toBe(String(Math.floor(budgetMan / 10_000)));
          expect(p.budget_band).toMatch(/^\d+$/);
        } else expect(p.budget_band).toBeNull();
        expect(p.contact).toBeNull();
        expect(p.toggles.income || p.toggles.assets || p.toggles.loan_product || p.toggles.deposit).toBe(false);
      }
      expect(count).toBeGreaterThan(0);
    });
  it('확인 안 된 칸은 null', () => {
    const p = buildPayload({ items: [{ cxId: 'x', area: null, scriptHash: 'a'.repeat(64) }], profile: {}, budgetMan: null, toggles: defaultToggles(), questions: buildQuestions({}, TODAY), scriptVersion: 'v' });
    expect([p.budget_band, p.move_in_by, p.use, p.homes_band]).toEqual([null, null, null, null]);
  });
  it('4.7억 → "4" (1억 단위 내림)', () => {
    const p = buildPayload({ items: [{ cxId: 'x', area: '30', scriptHash: 'a'.repeat(64) }], profile: {}, budgetMan: 47_000, toggles: defaultToggles(), questions: buildQuestions({}, TODAY), scriptVersion: 'v' });
    expect(p.budget_band).toBe('4');
  });
  it('스키마는 모르는 칸 하나만 더해도 거부', () => {
    const p = buildPayload({ items: [{ cxId: 'x', area: '30', scriptHash: 'a'.repeat(64) }], profile: {}, budgetMan: 47_000, toggles: defaultToggles(), questions: buildQuestions({}, TODAY), scriptVersion: 'v' });
    expect(CheckPayloadSchema.safeParse(p).success).toBe(true);
    for (const extra of ['income', 'cash', 'note'] as const) expect(CheckPayloadSchema.safeParse({ ...p, [extra]: 1 }).success).toBe(false);
    expect(CheckPayloadSchema.safeParse({ ...p, toggles: { ...p.toggles, salary: true } }).success).toBe(false);
    expect(CheckPayloadSchema.safeParse({ ...p, contact: '010' }).success).toBe(false);
  });
});
