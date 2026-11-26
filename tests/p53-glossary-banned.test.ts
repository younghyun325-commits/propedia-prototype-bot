/**
 * P53 2-5 용어 사전 목적 3종(무주택 실수요자·갈아타기 1주택자·원정 투자자): 항목이 있고 1~2문장, 세금·대출 숫자 없음,
 * 금지어("추천"·"유리한"·"절세" 등, wording forbiddenInPurpose) 없음. 목적 카드·안내·알림·파랑 안내·MCP 설명 문구도 같은 검사.
 */
import { describe, expect, it } from 'vitest';
import { GLOSSARY_INDEX } from '../src/config/glossaryTerms';
import { GLOSSARY_DETAILS } from '../src/config/glossaryDetails';
import { PURPOSE_DESC, PURPOSE_LABEL, PURPOSES } from '../src/domain/purpose';
import { PURPOSE_BLUE_NOTE, PURPOSE_CHANGED_TOAST, PURPOSE_COPY } from '../src/lib/purposeCopy';
import { PURPOSE_TOOL_LINE } from '../src/mcp/tools';
import { forbiddenInPurpose, PURPOSE_FORBIDDEN_WORDS } from '../src/lib/wording';

const IDS = { 'purpose-first-home': '무주택 실수요자', 'purpose-move-up': '갈아타기 1주택자', 'purpose-remote-investor': '원정 투자자' } as const;
const sentences = (t: string) => t.split(/(?<=[.요다])\s+/).filter((s) => s.trim());

describe('P53 용어 사전·목적 문구', () => {
  it('새 용어 3개(카드 이름과 같음), 1~2문장, 숫자 없음(1주택의 1만), 금지어 없음', () => {
    for (const [id, term] of Object.entries(IDS)) {
      const e = GLOSSARY_INDEX.find((x) => x.id === id);
      expect(e, id).toBeTruthy();
      expect(e!.term).toBe(term);
      expect(Object.values(PURPOSE_LABEL)).toContain(term);
      const d = GLOSSARY_DETAILS[id];
      expect(d, id).toBeTruthy();
      for (const t of [e!.short, d!.whyItMatters ?? '']) {
        expect(sentences(t).length, t).toBeLessThanOrEqual(2);
        expect(forbiddenInPurpose(t), t).toEqual([]);
        expect(t.replace(/1채|1주택/g, ''), t).not.toMatch(/\d/);
      }
    }
  });
  it('막는 말에 추천·유리한·절세가 들어 있다', () => {
    expect(forbiddenInPurpose('추천')).toContain('추천');
    expect(PURPOSE_FORBIDDEN_WORDS).toEqual(expect.arrayContaining(['유리한', '절세']));
    expect(forbiddenInPurpose('세금 줄이는 매물')).toEqual(expect.arrayContaining(['세금 줄이']));
  });
  it('목적 화면·MCP 문구에 막는 말이 없다', () => {
    const texts = [
      ...PURPOSES.flatMap((p) => [PURPOSE_LABEL[p], PURPOSE_DESC[p]]),
      ...Object.values(PURPOSE_COPY),
      PURPOSE_CHANGED_TOAST,
      PURPOSE_BLUE_NOTE,
      PURPOSE_TOOL_LINE,
    ];
    for (const t of texts) expect(forbiddenInPurpose(t), t).toEqual([]);
  });
});
