/**
 * P40 팝업·패널·안내 문구에 금지어 없음(wording.ts 목록 + 이번 지시의 추천·순위·인기·유망). 점수·순위 말이 없다.
 * 대상: lib/conditionCopy(팝업·패널·상단 바·붙여넣기 문구), domain/conditionForm(이름·값 이름·질문·선택지·설명), 규칙표 이유, 출처 이름·설명.
 */
import { describe, expect, it } from 'vitest';
import { PANEL_COPY, POPUP_COPY, TOPBAR_EMPTY_DOT_LABEL, pasteNoticeText, topbarConditionsLabel } from '../src/lib/conditionCopy';
import { CONDITION_DEFS, CONDITION_GROUPS, EMPTY_TEXT, NOT_APPLICABLE_TEXT, PREF_CHIP_LABEL, UNKNOWN_OPTION_LABEL } from '../src/domain/conditionForm';
import { DERIVE_RULES } from '../src/domain/deriveConditions';
import { SOURCE_BADGE_LABEL, SOURCE_EXPLAIN } from '../src/lib/dashCopy';
import { forbiddenIn } from '../src/lib/wording';

// '점수'는 항목 이름 '신용점수 구간'에 있어 넣지 않는다(점수를 매기는 말이 아님)
const EXTRA = ['추천', '순위', '인기', '유망', '1위', '베스트'];

const texts = (): string[] => {
  const out: string[] = [];
  const add = (v: unknown) => {
    if (typeof v === 'string') out.push(v);
    else if (typeof v === 'function') out.push(String((v as (...a: number[]) => string)(3, 7)));
  };
  for (const v of Object.values(POPUP_COPY)) add(v);
  for (const v of Object.values(PANEL_COPY)) add(v);
  out.push(topbarConditionsLabel(3, 34), TOPBAR_EMPTY_DOT_LABEL, pasteNoticeText(2, 1, 2), pasteNoticeText(1, 0, 0));
  out.push(EMPTY_TEXT, NOT_APPLICABLE_TEXT, PREF_CHIP_LABEL, UNKNOWN_OPTION_LABEL);
  for (const g of CONDITION_GROUPS) out.push(g.label);
  for (const d of CONDITION_DEFS) {
    out.push(d.label, d.llmHint, ...Object.values(d.valueLabels ?? {}));
    if (d.ask) out.push(d.ask.question, ...d.ask.options.map((o) => o.label));
  }
  for (const r of DERIVE_RULES) out.push(r.reason);
  out.push(...Object.values(SOURCE_BADGE_LABEL), ...Object.values(SOURCE_EXPLAIN));
  return out;
};

describe('P40 금지어', () => {
  it('wording.ts 금지어 없음', () => {
    for (const t of texts()) expect(forbiddenIn(t), t).toEqual([]);
  });
  it('추천·순위·인기·유망 없음', () => {
    for (const t of texts()) for (const w of EXTRA) expect(t.includes(w), `${t} ⊃ ${w}`).toBe(false);
  });
});
