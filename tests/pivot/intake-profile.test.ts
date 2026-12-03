/**
 * A02-1 조건 프로필: 원본 YAML ↔ 생성 JSON, 돈 구간, 출처 규칙·확인, confirmedProfile(N1), 추론 규칙 5개, 목적 계산, 이력 20개, 저장 형식 정리, `/pro` 같은 칸 읽기.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INTAKE_BANDS_OUT, INTAKE_DATA_OUT, buildIntakeData } from '../../scripts/build-intake-data';
import {
  BANDS,
  COMMUTE_HUBS,
  PROFILE_HISTORY_MAX,
  bandById,
  bandEdgesMan,
  bandLabel,
  confirmIntakeField,
  confirmedProfile,
  copyLegacySharedOnce,
  emptyIntake,
  moveInFromChoice,
  parseMoneyText,
  purposeFromIntake,
  pushProfileHistory,
  sanitizeIntake,
  setIntakeField,
  sharedFieldsFrom,
  type IntakeProfile,
} from '../../src/domain/intakeProfile';
import { applyInference, inferWanted } from '../../src/domain/intakeInfer';
import { INTAKE_PRESETS } from '../../src/dev/presets';

const AT = '2026-12-01T00:00:00.000Z';
const preset = (id: string) => INTAKE_PRESETS.find((p) => p.id === id)!.profile();

describe('A02 원본 → 생성 파일', () => {
  it('src/data/intake/intakeData.json·intakeBands.json = data-src 세 YAML로 다시 만든 글(손으로 고치지 않음)', () => {
    const r = buildIntakeData();
    expect(r.problems).toEqual([]);
    expect(fs.readFileSync(INTAKE_DATA_OUT, 'utf8')).toBe(r.json);
    expect(fs.readFileSync(INTAKE_BANDS_OUT, 'utf8')).toBe(r.bandsJson);
  });
  it('통근 목적지 초안 20곳(강남구 안 5 · 밖 15), 좌표는 역 자료에서만 — 강남구 안 5곳은 있음, A03: 밖 15곳은 역사마스터(OA-21232) 원본에서', () => {
    expect(COMMUTE_HUBS).toHaveLength(20);
    const inGu = COMMUTE_HUBS.filter((h) => h.area === 'in_gu');
    expect(inGu.map((h) => h.id)).toEqual(['gangnam', 'yeoksam', 'seolleung', 'samseong', 'yangjae']);
    for (const h of inGu) expect(h.lon !== null && h.lat !== null, h.id).toBe(true);
    // A03 F-1: data-src/derived/commute-hub-coords.json(build:hub-coords)으로 20곳 모두 좌표가 있다
    expect(buildIntakeData().missingCoords).toHaveLength(0);
  });
});

describe('A02 A-3 돈 구간', () => {
  it('현금 11칸(1억 단위 + 10억 이상) · 소득 8칸 · 처분 11칸, 이름', () => {
    expect(BANDS.cash).toHaveLength(11);
    expect(BANDS.income.map((b) => bandLabel(b))).toEqual(['3천만 원 미만', '0.3~0.5억', '0.5~0.7억', '0.7~1억', '1~1.2억', '1.2~1.5억', '1.5~2억', '2억 이상']);
    expect(bandLabel(bandById('cash', 'c4')!)).toBe('4~5억');
    expect(bandEdgesMan(bandById('cash', 'c10')!)).toEqual([100_000, 150_000]);
  });
  it('붙여넣기 금액 → 구간(원값은 돌려주지 않음)', () => {
    for (const t of ['4-5', '4~5', '4억~5억', ' 4 억 ~ 5 억 ']) expect(parseMoneyText('cash', t)).toEqual({ band: bandById('cash', 'c4'), needsCheck: false });
    expect(parseMoneyText('income', '1-1.2')).toEqual({ band: bandById('income', 'i4'), needsCheck: false });
    expect(parseMoneyText('cash', '4억 3천')).toEqual({ band: bandById('cash', 'c4'), needsCheck: true });
    expect(parseMoneyText('cash', '4.5-5.5')).toEqual({ band: bandById('cash', 'c5'), needsCheck: true });
    expect(parseMoneyText('cash', '30')).toEqual({ band: bandById('cash', 'c10'), needsCheck: true });
    expect(parseMoneyText('cash', '10억 이상')).toEqual({ band: bandById('cash', 'c10'), needsCheck: false });
    expect(parseMoneyText('income', '5천만')).toEqual({ band: bandById('income', 'i2'), needsCheck: true });
    expect(parseMoneyText('cash', '모름')).toBeNull();
    expect(JSON.stringify(parseMoneyText('cash', '4억 3천'))).not.toMatch(/4\.3|43000/);
  });
});

describe('A02 A-2·A-4 출처·확인', () => {
  it('약한 출처는 강한 출처를 덮지 못하고, 내가 고름만 처음부터 확인됨', () => {
    let p = setIntakeField(emptyIntake(AT), 'homes', 'none', 'user', { at: AT });
    expect(p.fields.homes).toMatchObject({ source: 'user', confirmed: true });
    expect(setIntakeField(p, 'homes', 'two_plus', 'llm', { at: AT })).toBe(p);
    p = setIntakeField(p, 'cash_band', 'c3', 'llm', { at: AT, needsCheck: true });
    expect(p.fields.cash_band).toMatchObject({ source: 'llm', confirmed: false, needsCheck: true });
    p = confirmIntakeField(p, 'cash_band', AT);
    expect(p.fields.cash_band).toMatchObject({ source: 'llm', confirmed: true });
    expect(p.fields.cash_band!.needsCheck).toBeUndefined();
  });
  it('confirmedProfile: N1에서 추론된 평형은 확인 전에는 없고, 확인 후에는 있다', () => {
    const p = preset('N1');
    expect(p.fields.area_m2).toMatchObject({ source: 'derived', confirmed: false, rule_id: 'INF-01', value: { min: 59, max: null } });
    expect(confirmedProfile(p.fields).area_m2).toBeUndefined();
    expect(confirmedProfile(p.fields).cash_band).toBe('c4');
    const after = confirmIntakeField(p, 'area_m2', AT);
    expect(confirmedProfile(after.fields).area_m2).toEqual({ min: 59, max: null });
  });
});

describe('A02 B 추론 규칙 5개', () => {
  it('INF-01 자녀 1 → 59㎡ 이상, 자녀 2 → 84㎡ 이상', () => {
    const two = applyInference(setIntakeField(emptyIntake(AT), 'household', { kind: 'couple_kids', kids: 2 }, 'user', { at: AT }), AT);
    expect(two.fields.area_m2).toMatchObject({ value: { min: 84, max: null }, rule_id: 'INF-01', confirmed: false });
    expect(two.fields.area_m2!.basis).toContain('84㎡');
  });
  it('INF-02 1인 → 오피스텔 포함, INF-03 허용 + 10분, INF-05 임대 → REG(N3·N4)', () => {
    const n3 = preset('N3');
    expect(n3.fields.property_types).toMatchObject({ value: ['apartment', 'officetel'], rule_id: 'INF-02' });
    expect(n3.fields.commute_cutoff_min).toMatchObject({ value: 40, rule_id: 'INF-03' });
    const n4 = preset('N4');
    expect(n4.fields.reg_exclude).toMatchObject({ value: { reason: 'REG', regulation: 'land-permit-seoul-apt' }, rule_id: 'INF-05' });
  });
  it('INF-04 입주 6개월 이내만(통화 질문 세입자·입주일 먼저)', () => {
    const near = setIntakeField(emptyIntake(AT), 'move_in_by', moveInFromChoice('3m', '2026-12-01'), 'user', { at: AT });
    expect(inferWanted(near, '2026-12-01').call_question_order?.value).toEqual(['tenant', 'move_in']);
    const far = setIntakeField(emptyIntake(AT), 'move_in_by', moveInFromChoice('1y', '2026-12-01'), 'user', { at: AT });
    expect(inferWanted(far, '2026-12-01').call_question_order).toBeUndefined();
  });
  it('사용자가 넣은 칸은 덮지 않고, 근거가 사라지면 추론값을 지운다, 확인한 추론값은 그대로', () => {
    let p = setIntakeField(emptyIntake(AT), 'area_m2', { min: 30, max: 60 }, 'user', { at: AT });
    p = applyInference(setIntakeField(p, 'household', { kind: 'couple_kids', kids: 1 }, 'user', { at: AT }), AT);
    expect(p.fields.area_m2).toMatchObject({ source: 'user', value: { min: 30, max: 60 } });
    let q = applyInference(setIntakeField(emptyIntake(AT), 'use', 'rent', 'user', { at: AT }), AT);
    expect(q.fields.reg_exclude).toBeDefined();
    q = applyInference(setIntakeField(q, 'use', 'live', 'user', { at: AT }), AT);
    expect(q.fields.reg_exclude).toBeUndefined();
    let r = applyInference(setIntakeField(emptyIntake(AT), 'household', { kind: 'single' }, 'user', { at: AT }), AT);
    r = confirmIntakeField(r, 'property_types', AT);
    r = applyInference(setIntakeField(r, 'household', { kind: 'couple' }, 'user', { at: AT }), AT);
    expect(r.fields.property_types).toMatchObject({ confirmed: true, value: ['apartment', 'officetel'] });
  });
});

describe('A02 A-1 목적 코드(질문 1·4)', () => {
  it('세 줄 것 → 원정 투자자, 집 없음 → 무주택, 집 있음 → 갈아타기, 모르면 unset', () => {
    expect(purposeFromIntake('rent', 'none')).toBe('remote_investor');
    expect(purposeFromIntake('rent', undefined)).toBe('remote_investor');
    expect(purposeFromIntake('live', 'none')).toBe('first_home');
    expect(purposeFromIntake('later', 'none')).toBe('first_home');
    expect(purposeFromIntake('live', 'one_sell')).toBe('move_up');
    expect(purposeFromIntake('later', 'two_plus')).toBe('move_up');
    expect(purposeFromIntake('live', undefined)).toBe('unset');
    expect(purposeFromIntake(undefined, 'none')).toBe('unset');
  });
  it('입주 기간 → 연-월', () => {
    expect(moveInFromChoice('6m', '2026-12-01')).toBe('2027-06');
    expect(moveInFromChoice('2y', '2026-11-30')).toBe('2028-11');
    expect(moveInFromChoice('any', '2026-12-01')).toBe('any');
  });
});

describe('A02 F 이력·저장 형식', () => {
  it('이력 최대 20개(오래된 것부터 버림), 빈 프로필은 넣지 않음', () => {
    let h: IntakeProfile[] = [];
    for (let i = 0; i < 25; i++) h = pushProfileHistory(h, setIntakeField(emptyIntake(`2026-12-01T00:00:${String(i).padStart(2, '0')}.000Z`), 'loan', true, 'user', { at: `2026-12-01T00:00:${String(i).padStart(2, '0')}.000Z` }));
    expect(h).toHaveLength(PROFILE_HISTORY_MAX);
    expect(h[0]!.updatedAt).toBe('2026-12-01T00:00:24.000Z');
    expect(pushProfileHistory(h, emptyIntake(AT))).toHaveLength(PROFILE_HISTORY_MAX);
  });
  it('형식이 틀린 칸·돈 원값·모르는 칸은 버린다', () => {
    const s = sanitizeIntake({
      updatedAt: AT,
      fields: {
        cash_band: { value: 'c4', source: 'user', confirmed: true, at: AT },
        income_band: { value: 12000, source: 'user', confirmed: true, at: AT },
        nope: { value: 1, source: 'user', confirmed: true, at: AT },
        homes: { value: 'none', source: 'weird', confirmed: true, at: AT },
      },
    });
    expect(Object.keys(s!.fields)).toEqual(['cash_band']);
    expect(sanitizeIntake('x')).toBeNull();
  });
});

describe('DS8 H-78(b) 옛 조건 프로필 같은 칸은 한 번만 옮김', () => {
  it('옛 칸 값을 읽는 규칙(내가 고름은 확인됨, 기본값은 없음)은 그대로이고, 새 칸이 있으면 새 칸이 이긴다', () => {
    const cond = {
      'listing.use': { value: 'jeonse', source: 'user' as const, updatedAt: '2026-12-02T00:00:00.000Z' },
      'listing.assetTypes': { value: ['apartment'], source: 'default' as const, updatedAt: AT },
      'regions.bands': { value: ['20', '30'], source: 'llm' as const, updatedAt: AT },
      'pref.station_near': { value: { selected: true, level: 'must' }, source: 'user' as const, updatedAt: AT },
      'pref.new_build': { value: { selected: true, level: 'nice' }, source: 'user' as const, updatedAt: AT },
    };
    const shared = sharedFieldsFrom(cond);
    expect(shared.use).toMatchObject({ value: 'rent', source: 'user', confirmed: true });
    expect(shared.property_types).toBeUndefined();
    expect(shared.area_m2).toMatchObject({ value: { min: 49.5, max: 115.5 }, confirmed: false });
    expect(shared.must!.value).toEqual(['station_near']);
    const mine = setIntakeField(emptyIntake(AT), 'use', 'live', 'user', { at: AT });
    const out = copyLegacySharedOnce(mine, shared, AT)!;
    expect(out.fields.use!.value).toBe('live');
    expect(out.fields.area_m2!.value).toEqual({ min: 49.5, max: 115.5 });
    expect(out.fields.must!.value).toEqual(['station_near']);
  });
  it('옛 칸만 있으면 옮긴다', () => {
    const shared = sharedFieldsFrom({ 'listing.use': { value: 'jeonse', source: 'user' as const, updatedAt: AT } });
    const out = copyLegacySharedOnce(null, shared, AT)!;
    expect(out.fields.use).toMatchObject({ value: 'rent', source: 'user', confirmed: true });
  });
  it('새 칸이 모두 있으면 바뀌지 않는다(같은 객체)', () => {
    let mine = emptyIntake(AT);
    mine = setIntakeField(mine, 'use', 'live', 'user', { at: AT });
    mine = setIntakeField(mine, 'property_types', ['apartment'], 'user', { at: AT });
    mine = setIntakeField(mine, 'area_m2', { min: 82.5, max: 115.5 }, 'user', { at: AT });
    mine = setIntakeField(mine, 'must', [], 'user', { at: AT });
    const shared = sharedFieldsFrom({ 'listing.use': { value: 'jeonse', source: 'user' as const, updatedAt: AT } });
    expect(copyLegacySharedOnce(mine, shared, AT)).toBe(mine);
  });
  it('둘 다 없으면 비어 있다', () => {
    expect(copyLegacySharedOnce(null, sharedFieldsFrom({}), AT)).toBeNull();
  });
  it('옮긴 뒤 다시 불러도 그대로(한 번)', () => {
    const shared = sharedFieldsFrom({ 'listing.use': { value: 'jeonse', source: 'user' as const, updatedAt: AT } });
    const once = copyLegacySharedOnce(emptyIntake(AT), shared, AT)!;
    const later = sharedFieldsFrom({ 'listing.use': { value: 'live', source: 'user' as const, updatedAt: '2026-12-09T00:00:00.000Z' } });
    expect(copyLegacySharedOnce(once, later, AT)!.fields.use!.value).toBe('rent');
  });
  it('DS5-0 H-78 (a): `/pro` 평형대 칩(regions.band)만으로는 평수를 만들지 않음', () => {
    const onlyBand = { 'regions.band': { value: '20', source: 'user' as const, updatedAt: AT } };
    expect(sharedFieldsFrom(onlyBand).area_m2).toBeUndefined();
    const withBands = { ...onlyBand, 'regions.bands': { value: ['40'], source: 'user' as const, updatedAt: AT } };
    expect(sharedFieldsFrom(withBands).area_m2).toBeDefined();
  });
});
