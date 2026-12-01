/**
 * A09a-1 F 대본: 말하지 않을 값이 없음(프리셋 4개 × 켤 수 있는 스위치 16조합 + 잠긴 스위치 억지로 켬) · 확인 안 된 값은 켜도 없음 ·
 * 첫 문장 고정 · 질문 순서 = buildQuestions · 해시(같은 입력 같음, 한 글자 다르면 다름, 사무소만 바뀌면 같음, Node crypto와 같음) · 금지어·대표자명 0.
 */
import path from 'node:path';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildCheckScript, scriptHash, scriptText, scriptsForBrokers } from '../../../src/engine/check/script';
import { buildQuestions, CHECK_TEXTS } from '../../../src/engine/check/questions';
import { budgetBandOf, defaultToggles, TOGGLES, type Toggles } from '../../../src/engine/check/toggles';
import { intakePresetProfile } from '../../../scripts/review/intakePreset';
import { fundingContext } from '../../../scripts/listup/presets';
import { computeListupMoney } from '../../../src/lib/listupMoney';
import { confirmedProfile } from '../../../src/domain/intakeProfile';
import { forbiddenIn } from '../../../src/lib/wording';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const TODAY = '2026-12-01';
const ctx = fundingContext(ROOT);
const PRESETS = ['N1c', 'N2c', 'N3c', 'N4c'];
const FREE = TOGGLES.filter((t) => !t.locked).map((t) => t.id);
const combos = (): Toggles[] => {
  const out: Toggles[] = [];
  for (let m = 0; m < 1 << FREE.length; m++) {
    const t = { ...defaultToggles() };
    FREE.forEach((id, i) => (t[id] = Boolean(m & (1 << i))));
    out.push(t);
  }
  return out;
};

function presetInput(id: string) {
  const { profile, sections } = intakePresetProfile(id);
  const conf = confirmedProfile(profile.fields);
  const money = computeListupMoney(profile.fields, sections, ctx);
  const budgetMan = money.band.ok ? money.band.low.priceMan : null;
  return { conf, budgetMan, money };
}

describe('A09a-1 대본 — 말하지 않을 값이 없다', () => {
  let n = 0;
  for (const id of PRESETS)
    it(id, () => {
      const { conf, budgetMan, money } = presetInput(id);
      const qs = buildQuestions(conf, TODAY);
      const b = budgetBandOf(budgetMan);
      for (const base of combos()) {
        // 잠긴 4개는 억지로 켜도 결과가 같아야 한다
        for (const t of [base, { ...base, income: true, assets: true, loan_product: true, deposit: true }]) {
          const s = buildCheckScript({ cxName: '은마', areaBand: '30', profile: conf, toggles: t, budgetMan, questions: qs });
          const text = scriptText(s);
          n++;
          if (!t.budget && b !== null) expect(text).not.toContain(`${b}억`);
          if (!t.budget) expect(text).not.toMatch(/예산/);
          if (!t.homes) expect(text).not.toMatch(/지금 집/);
          if (!t.move_in) expect(text).not.toMatch(/입주를 생각/);
          if (!t.use) expect(text).not.toMatch(/찾고 있어요/);
          // 잠긴 정보: 소득·현금·자산·대출 상품·보증금 말과 돈 구간 끝 금액이 어디에도 없다
          expect(text).not.toMatch(/소득|연봉|현금|자산|대출 상품|보증금|만 원/);
          if (money.band.ok) {
            const edges = [money.band.low.input.cashMan, money.band.high.input.cashMan, money.band.low.input.incomeMan, money.band.high.input.incomeMan].filter((x): x is number => typeof x === 'number' && x > 0);
            for (const e of edges) expect(text).not.toContain(`${Math.floor(e / 10_000)}억 `);
          }
          expect(forbiddenIn(text)).toEqual([]);
        }
      }
      expect(n).toBeGreaterThan(0);
    });
  it('확인 안 된 값은 켜도 대본에 없다(확인 안 된 프로필)', () => {
    const all = { ...defaultToggles(), budget: true, homes: true, move_in: true, use: true };
    const text = scriptText(buildCheckScript({ cxName: '은마', areaBand: '30', profile: {}, toggles: all, budgetMan: null, questions: buildQuestions({}, TODAY) }));
    expect(text).not.toMatch(/예산|지금 집|입주를 생각|찾고 있어요/);
  });
});

describe('A09a-1 대본 구조·해시', () => {
  const { conf, budgetMan } = presetInput('N2c');
  const qs = buildQuestions(conf, TODAY);
  const base = buildCheckScript({ cxName: '은마', areaBand: '30', profile: conf, toggles: defaultToggles(), budgetMan, questions: qs });
  it('첫 문장 고정(opening.human) · 끝 = 마무리 · 질문 순서 = buildQuestions', () => {
    expect(base.lines[0]!.text).toBe(CHECK_TEXTS.script.opening.human);
    expect(base.lines.at(-1)!.text).toBe(CHECK_TEXTS.script.closing);
    const asked = base.lines.filter((l) => l.part === 'questions').slice(1).map((l) => l.text);
    expect(asked).toEqual(qs.map((q) => CHECK_TEXTS.questions.find((d) => d.id === q.id)!.script));
    expect(base.version).toBe(CHECK_TEXTS.script.version);
  });
  it('해시: 같은 입력 같음 · 한 글자 다르면 다름 · 사무소만 바뀌면 같음 · Node crypto와 같음 · 줄바꿈 정규화', async () => {
    const h1 = await scriptHash(base);
    const again = buildCheckScript({ cxName: '은마', areaBand: '30', profile: conf, toggles: defaultToggles(), budgetMan, questions: qs });
    expect(await scriptHash(again)).toBe(h1);
    expect(h1).toBe(createHash('sha256').update(scriptText(base), 'utf8').digest('hex'));
    const other = buildCheckScript({ cxName: '은마1', areaBand: '30', profile: conf, toggles: defaultToggles(), budgetMan, questions: qs });
    expect(await scriptHash(other)).not.toBe(h1);
    const two = scriptsForBrokers(base, [{ reg_no: 'a', name: 'A' }, { reg_no: 'b', name: 'B' }]);
    expect(await scriptHash(two[0]!.script)).toBe(await scriptHash(two[1]!.script));
    expect(await scriptHash(scriptText(base).replace(/\n/g, '\r\n'))).toBe(h1);
  });
  it('대본에 사무소 이름·대표자명이 없다', () => {
    expect(scriptText(base)).not.toMatch(/사무소|대표/);
  });
});
