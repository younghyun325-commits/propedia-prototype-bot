// @vitest-environment jsdom
/**
 * P42d C 안내문·MCP 안내·도구 설명(D81): "짐작해서 채우지" 없음(send_conditions의 "코드를 짐작하지 마세요"는 남김), 추론 원칙 문장 있음,
 * 지금 조건 값 없음, 금지어 없음, 돈 정보는 넣지 않음.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { AI_ANSWER_FORMAT, AI_GUIDE_RULES, buildAiGuide } from '../src/lib/aiFillGuide';
import { FORM_GUIDE, TOOL_TEXT, mcpForbiddenIn } from '../src/mcp/tools';
import { forbiddenIn } from '../src/lib/wording';
import { parseAiAnswer } from '../src/domain/aiAnswer';
import { emptySections, useAnalysisStore } from '../src/store/analysis';

beforeEach(() => {
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});

describe('P42d 내 AI로 채우기 안내문', () => {
  it('새 원칙 문장 5줄(말함 → 추론 + why → 근거 없으면 비움 → 거의 없으면 세 가지 먼저 묻기 → 돈 정보 없음)', () => {
    const g = buildAiGuide();
    expect(g).not.toMatch(/짐작/);
    for (const w of [
      '"basis": "said"',
      '이전 대화',
      '당신이 기억하는 나에 대한 정보(가족, 직장, 생활 방식, 성향 등)',
      '"basis": "inferred"',
      '"why"',
      '근거가 전혀 없는 항목만 비워 두세요',
      '활용 방식·관심 동·집 종류',
      '보유 자산·소득·대출 같은 돈 정보는 넣지 마세요',
    ])
      expect(g).toContain(w);
    for (const r of AI_GUIDE_RULES) expect(g).toContain(r);
    expect(g).toContain(AI_ANSWER_FORMAT);
  });
  it('답 형식 예시가 v2 묶음이고 그대로 읽힌다(AI가 추론 + why)', () => {
    const r = parseAiAnswer('```propedia\n' + AI_ANSWER_FORMAT + '\n```');
    expect(r.ok && r.link.entries['listing.use']).toEqual({ value: 'live', s: 'llm', why: '아이가 곧 초등학교에 간다고 해서 실거주로 봤어요' });
  });
  it('지금 조건 값을 넣지 않는다', () => {
    useAnalysisStore.setState({ listing: { assetTypes: ['officetel'], use: 'wolse' } as never, funding: { ...useAnalysisStore.getState().funding, totalAssetsMan: 123457 } });
    const g = buildAiGuide();
    expect(g).not.toContain('123457');
    expect(g).not.toMatch(/"value":\s*"wolse"/);
  });
  it('금지어 없음', () => {
    expect(forbiddenIn(buildAiGuide())).toEqual([]);
  });
});

describe('P42d MCP 안내·도구 설명', () => {
  it('get_condition_form 안내 7줄 이하, 추론 원칙, "짐작" 없음', () => {
    expect(FORM_GUIDE.length).toBeLessThanOrEqual(7);
    const g = FORM_GUIDE.join(' ');
    expect(g).not.toContain('짐작');
    for (const w of ['basis: "said"', 'basis: "inferred"', 'why', '비워 두세요', '돈 정보']) expect(g).toContain(w);
    expect(mcpForbiddenIn(g)).toEqual([]);
  });
  it('build_condition_link·send_conditions 설명에 basis·why, "짐작해서 채우지" 없음, send_conditions의 "코드를 짐작하지 마세요"는 남김', () => {
    for (const k of ['build_condition_link', 'send_conditions'] as const) {
      expect(TOOL_TEXT[k].description).toContain('basis');
      expect(TOOL_TEXT[k].description).toContain('why');
    }
    for (const t of Object.values(TOOL_TEXT)) {
      expect(t.description).not.toMatch(/짐작해서 채우지|짐작하지 말고 채우|모르는 항목은 비워 두세요\. 짐작/);
      expect(mcpForbiddenIn(t.description)).toEqual([]);
    }
    expect(TOOL_TEXT.send_conditions.description).toContain('코드를 짐작하지 마세요');
    expect(TOOL_TEXT.build_condition_link.description).not.toContain('짐작');
  });
});
