/**
 * A02 D276 새 흐름 저장값·조건 링크·연결 코드·MCP 입력에 현금·소득 **원값 칸**이 없다. 조건 링크·연결 코드·MCP에는 돈 구간도 없다(D67 유지).
 * 돈은 질문 화면과 기기 안 붙여넣기에서 1억 단위 구간 id로만 받는다.
 */
import { describe, expect, it } from 'vitest';
import { INTAKE_KEYS, INFERRED_ONLY_KEYS, MONEY_KEYS, sanitizeIntake, emptyIntake, setIntakeField } from '../../src/domain/intakeProfile';
import { INTAKE_PRESETS } from '../../src/dev/presets';
import { LINKABLE_KEYS, SHORT_KEYS, conditionLinkUrl, readConditionLink } from '../../src/domain/conditionLink';
import { acceptAiField } from '../../src/domain/conditionEntry';
import { toFormSchema } from '../../src/domain/conditionForm';
import { fieldsToEntries } from '../../src/mcp/tools';
import { sanitizeCheckCart } from '../../src/domain/checkCart';
import { LIST_QUERY_KEYS, listQueryString, parseListQuery } from '../../src/app/listup/listView';

const RAW_MONEY = /(Man|_won|_krw|amount|salary|exact)$/i;
const MONEY_LIKE = /cash|income|sell_band|totalAssets|disposable|deposit|loan|Man$/i;

describe('A02 원값 없음', () => {
  it('새 흐름 프로필 칸 이름에 원값 칸이 없다(돈은 *_band 구간 id)', () => {
    for (const k of [...INTAKE_KEYS, ...INFERRED_ONLY_KEYS]) expect(k, k).not.toMatch(RAW_MONEY);
    expect(MONEY_KEYS).toEqual(['cash_band', 'income_band', 'sell_band']);
  });
  it('프리셋 N1~N4 저장값의 돈은 구간 id 문자열뿐(숫자 없음)', () => {
    for (const p of INTAKE_PRESETS) {
      const prof = p.profile();
      for (const k of MONEY_KEYS) {
        const f = prof.fields[k];
        if (f) expect(typeof f.value, `${p.id} ${k}`).toBe('string');
      }
      expect(JSON.stringify(prof), p.id).not.toMatch(/"(cashMan|incomeMan|annualIncomeMan|totalAssetsMan)"/);
    }
  });
  it('저장 형식 정리가 돈 칸의 숫자(원값)를 버린다', () => {
    const at = '2026-12-01T00:00:00.000Z';
    const s = sanitizeIntake({ updatedAt: at, fields: { cash_band: { value: 43000, source: 'user', confirmed: true, at } } });
    expect(s!.fields.cash_band).toBeUndefined();
    expect(setIntakeField(emptyIntake(at), 'cash_band', 'c4', 'user', { at }).fields.cash_band!.value).toBe('c4');
  });
});

describe('A02 조건 링크·연결 코드·MCP에 돈 없음(구간도)', () => {
  it('링크로 받을 수 있는 칸·짧은 키에 돈 칸이 없다', () => {
    for (const k of LINKABLE_KEYS) expect(k, k).not.toMatch(MONEY_LIKE);
    for (const k of Object.keys(SHORT_KEYS)) expect(k, k).not.toMatch(/funding\.|loanCommon\.|cash_band|income_band|sell_band/);
  });
  it('링크에 돈 칸을 넣어도 읽을 때 버린다', () => {
    const url = conditionLinkUrl('https://site.example', { 'listing.use': { value: 'live', s: 'user' } } as never);
    const r = readConditionLink(url);
    expect(r.ok).toBe(true);
    for (const k of ['funding.totalAssetsMan', 'loanCommon.annualIncomeMan', 'cash_band', 'income_band', 'sell_band']) expect(acceptAiField(k, { value: 'c4', basis: 'said' }).entry, k).toBeFalsy();
  });
  it('MCP 양식·send_conditions/build_condition_link 입력(fieldsToEntries)은 돈 칸·구간을 버린다', () => {
    const keys = JSON.stringify(toFormSchema());
    expect(keys).not.toMatch(/totalAssetsMan|annualIncomeMan|cash_band|income_band|sell_band/);
    const r = fieldsToEntries({ 'funding.totalAssetsMan': { value: 80000, basis: 'said' }, cash_band: { value: 'c4', basis: 'said' }, income_band: { value: 'i4', basis: 'said' }, 'listing.use': { value: 'live', basis: 'said' } } as never);
    expect(Object.keys(r.entries)).toEqual(['listing.use']);
    expect(r.dropped.map((d) => d.key).sort()).toEqual(['cash_band', 'funding.totalAssetsMan', 'income_band']);
  });
});

describe('A05-2 `/list` 확인 담기·주소 쿼리에 돈 없음', () => {
  it('확인 담기 저장(checkCart)은 단지·평형·시각만 — 돈 칸은 정리에서 버린다', () => {
    const at = '2026-12-01T00:00:00.000Z';
    const cart = sanitizeCheckCart([{ cx_id: 'kapt:A1', url_id: 'kapt-A1', name: '가', areas: ['30'], added_at: at, cash_band: 'c4', cashMan: 40000, budgetMan: 90000 }]);
    expect(Object.keys(cart[0]!).sort()).toEqual(['added_at', 'areas', 'cx_id', 'name', 'url_id']);
    for (const k of Object.keys(cart[0]!)) expect(k).not.toMatch(MONEY_LIKE);
  });
  it('리스트 주소 쿼리는 보기 설정 키뿐(돈·구간 키 없음), 쓸 때도 그 키만', () => {
    for (const k of LIST_QUERY_KEYS) expect(k).not.toMatch(MONEY_LIKE);
    const q = parseListQuery(new URLSearchParams('type=apt&by=price_margin&cash_band=c4&income_band=i4&budget=90000&on=redevelopment'));
    const s = listQueryString(q);
    expect(s).toBe('?type=apt&by=price_margin&on=redevelopment');
    expect(s).not.toMatch(/cash|income|budget|sell|loan/);
  });
});
