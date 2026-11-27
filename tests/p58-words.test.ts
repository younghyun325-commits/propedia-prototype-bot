/**
 * P58 2-2 금지어 '기회'·'차익'·'오를'(+ '저평가'·'싸다'·'유망'은 이미 있음) — 모든 금지어 목록에 들어 있고, 단어 경계로만 잡는다.
 */
import { describe, expect, it } from 'vitest';
import {
  FORBIDDEN_WORDS,
  FUNDING_MIX_FORBIDDEN_WORDS,
  PURPOSE_FORBIDDEN_WORDS,
  WORDING_EXCEPTIONS,
  forbiddenIn,
  forbiddenInPurpose,
  hasWord,
} from '../src/lib/wording';
import { MCP_FORBIDDEN_WORDS, mcpForbiddenIn } from '../src/mcp/tools';
import { PLAIN_EXTRA_FORBIDDEN } from '../scripts/gosiPlain/check';
import { GLOSSARY_INDEX as GLOSSARY_TERMS } from '../src/config/glossaryTerms';

const NEW = ['기회', '차익', '오를', '저평가', '싸다', '유망'];

describe('P58 금지어 목록', () => {
  it('앱 공통 목록과 그 목록을 물려받는 목록 모두에 있다', () => {
    for (const w of NEW) {
      expect(FORBIDDEN_WORDS as readonly string[]).toContain(w);
      expect(FUNDING_MIX_FORBIDDEN_WORDS as readonly string[]).toContain(w);
      expect(MCP_FORBIDDEN_WORDS).toContain(w);
    }
    // 목적 문구 검사는 공통 목록 + 목적 전용 목록
    for (const w of NEW) expect(forbiddenInPurpose(`이 단지는 ${w === '오를' ? '값이 오를' : w}`)).toContain(w);
    expect(PURPOSE_FORBIDDEN_WORDS.length).toBeGreaterThan(0);
    // 고시 "쉽게 말하면" 검사는 공통 목록(forbiddenIn) + 자기 목록
    expect(PLAIN_EXTRA_FORBIDDEN as readonly string[]).toContain('오를');
  });

  it('단어 경계: 정상 낱말은 잡지 않는다', () => {
    expect(forbiddenIn('기회비용을 계산해요')).toEqual([]);
    expect(forbiddenIn('기회 비용')).toEqual([]);
    expect(forbiddenIn('라디오를 눌러요')).toEqual([]);
    expect(forbiddenIn('양도차익에 매기는 세금')).toEqual([]);
    expect(hasWord('기회비용', '기회')).toBe(false);
  });

  it('단어 경계: 따로 쓴 말은 잡는다', () => {
    expect(forbiddenIn('지금이 기회예요')).toContain('기회');
    expect(forbiddenIn('시세 차익을 노려요')).toContain('차익');
    expect(forbiddenIn('값이 오를 거예요')).toContain('오를');
    expect(forbiddenIn('"오를" 수도')).toContain('오를');
    expect(mcpForbiddenIn('투자 기회')).toContain('기회');
  });

  it('새로 걸린 기존 문장은 예외 하나(스트레스 DSR 설명, P59F D223 영구 예외)뿐이고, 그 문장은 그대로다', () => {
    expect(WORDING_EXCEPTIONS.map((e) => e.text)).toEqual(['금리가 오를 수 있다고']);
    const t = GLOSSARY_TERMS.find((x) => x.id === 'stress-dsr')!;
    expect(t.short).toContain('금리가 오를 수 있다고');
    expect(forbiddenIn(t.short)).toEqual([]);
    // 예외는 그 조각만: 다른 곳의 '오를'은 잡는다
    expect(forbiddenIn('집값이 오를 수 있다고')).toContain('오를');
  });
});
