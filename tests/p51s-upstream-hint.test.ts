/**
 * P51S D162 브이월드 실패 본문 → 고정 단어 hint(api/_lib/upstreamDiag.ts upstreamHint).
 * 표의 단어(한국어·영어), 위에서부터 먼저 걸리는 순서, 빈 본문 unknown, 앞 2,000바이트만 검사.
 */
import { describe, expect, it } from 'vitest';
import { HINT_RULES, HINT_SCAN_BYTES, upstreamHint } from '../api/_lib/upstreamDiag';

describe('P51S upstreamHint', () => {
  it.each([
    ['foreign_blocked', '국외에서의 접속은 제한됩니다'],
    ['foreign_blocked', '해외 IP 차단'],
    ['foreign_blocked', 'Access from FOREIGN network is not allowed'],
    ['foreign_blocked', 'Overseas access denied'],
    ['foreign_blocked', 'blocked by country policy'],
    ['domain_not_registered', '등록된 도메인과 다릅니다'],
    ['domain_not_registered', '서비스URL이 일치하지 않습니다'],
    ['domain_not_registered', '<code>INCORRECT_DOMAIN</code>'],
    ['domain_not_registered', 'Bad Referer header'],
    ['domain_not_registered', 'Domain mismatch'],
    ['incorrect_key', '<ServiceException code="INCORRECT_KEY">x</ServiceException>'],
    ['incorrect_key', '인증키 정보가 올바르지 않습니다'],
    ['incorrect_key', 'Invalid Key'],
    ['incorrect_key', 'UNREGISTERED_KEY'],
    ['service_error', '<ServiceExceptionReport><ServiceException code="LayerNotDefined"/></ServiceExceptionReport>'],
    ['service_error', '{"response":{"status":"ERROR"}}'],
    ['unknown', '<html><body>Bad Gateway</body></html>'],
  ] as const)('%s ← %s', (hint, body) => {
    expect(upstreamHint(body)).toBe(hint);
    expect(upstreamHint(new TextEncoder().encode(body))).toBe(hint);
  });

  it('표 순서: 국외 → 도메인 → 키 → 서비스 오류(먼저 걸리는 것)', () => {
    expect(HINT_RULES.map(([h]) => h)).toEqual(['foreign_blocked', 'domain_not_registered', 'incorrect_key', 'service_error']);
    // 키 단어와 국외 단어가 함께 있으면 국외
    expect(upstreamHint('<ServiceException code="INCORRECT_KEY">국외 접속</ServiceException>')).toBe('foreign_blocked');
    // 키 단어 + error → 키(서비스 오류보다 위)
    expect(upstreamHint('error: INCORRECT_KEY')).toBe('incorrect_key');
    // 도메인 + 인증키 → 도메인
    expect(upstreamHint('인증키에 등록된 도메인이 아닙니다')).toBe('domain_not_registered');
  });

  it('빈 본문·없음 → unknown', () => {
    expect(upstreamHint('')).toBe('unknown');
    expect(upstreamHint(new Uint8Array())).toBe('unknown');
    expect(upstreamHint(null)).toBe('unknown');
    expect(upstreamHint(undefined)).toBe('unknown');
  });

  it('앞 2,000바이트만 본다(뒤쪽 단어는 무시)', () => {
    expect(HINT_SCAN_BYTES).toBe(2000);
    const pad = 'x'.repeat(2000);
    expect(upstreamHint(`${pad}국외`)).toBe('unknown');
    expect(upstreamHint(`${'x'.repeat(1995)}foreign`)).toBe('unknown'); // 2,000바이트에서 잘림(forei + gn)
    expect(upstreamHint(`${'x'.repeat(1993)}foreign`)).toBe('foreign_blocked');
    // 한국어는 글자당 3바이트: 바이트 기준으로 자른다
    expect(upstreamHint(`${'가'.repeat(667)}국외`)).toBe('unknown');
    expect(upstreamHint(`${'가'.repeat(600)}국외`)).toBe('foreign_blocked');
  });
});
