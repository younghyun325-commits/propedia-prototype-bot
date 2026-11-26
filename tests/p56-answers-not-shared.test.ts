// @vitest-environment jsdom
/**
 * P56 2-3·D194 답은 공유 링크·주소 어디에도 들어가지 않는다: 상단 바 '공유' 링크(currentConditionLink)·링크 해시를 다시 읽은 값·지도 주소 키·조건 프로필.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { currentConditionLink } from '../src/lib/shareLink';
import { readConditionLink } from '../src/domain/conditionLink';
import { S13_URL_KEYS } from '../src/features/map/state/url';
import { QUESTION_KEYS, emptyPurposeAnswers } from '../src/domain/purposeAnswers';

const KEYS = [...QUESTION_KEYS, 'purposeAnswers', 'answers'];

beforeEach(() => {
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose: 'unset', purposeAnswers: emptyPurposeAnswers() });
});

describe('P56 답은 공유되지 않음', () => {
  it('세 목적 모두 답해도 공유 링크·다시 읽은 값에 답이 없음(목적은 그대로 실림)', () => {
    const s = useAnalysisStore.getState();
    s.setPurpose('remote_investor');
    s.setPurposeAnswer('remote_investor', 'ri_home_count', '1');
    s.setPurposeAnswer('remote_investor', 'ri_live_plan', 'none');
    s.setPurposeAnswer('move_up', 'mu_sell_plan', 'has');
    s.setPurposeAnswer('move_up', 'mu_bought_when', { year: new Date().getFullYear() - 2, month: 5 });
    s.setPurposeAnswer('first_home', 'fh_first_purchase', 'yes');
    ensureProfile();
    const link = currentConditionLink('https://example.test');
    expect(link).toContain('purpose=remote_investor');
    for (const k of KEYS) expect(link).not.toContain(k);
    const read = readConditionLink(link);
    const text = JSON.stringify(read);
    for (const k of KEYS) expect(text).not.toContain(k);
    // 조건 프로필(링크·연결 코드·MCP로 나가는 값)에도 없음
    expect(JSON.stringify(useAnalysisStore.getState().conditionProfile)).not.toMatch(/purposeAnswers|ri_home_count|mu_bought_when/);
  });
  it('지도 주소 키에 답 키가 없음', () => {
    for (const k of KEYS) expect((S13_URL_KEYS as readonly string[]).includes(k)).toBe(false);
  });
});
