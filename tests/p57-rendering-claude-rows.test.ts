/**
 * P57 D199 Claude가 넣은 조감도 기록: 공식 기관 허용 도메인만. 옛 기록(칸 없음)은 younghyun·true. 기존 권리 검사는 그대로(넓히지 않음).
 * P63-0 D242: confirmed: true는 confirmed_by: 영현 + checked_on이 함께 있어야 한다(전에는 claude 기록이면 true를 아예 막음).
 */
import { describe, expect, it } from 'vitest';
import { RenderingSchema } from '../scripts/future/schema';
import { claudeRenderingErrors } from '../scripts/future/validate';
import { CLAUDE_RENDERING_DOMAINS, claudeDomainOk } from '../src/domain/media';

const TODAY = '2026-11-28';
const base = { id: 'r-x-1', project: 'daechi-eunma', title: '시험', publisher: '서울특별시', url: 'https://news.seoul.go.kr/citybuild/archives/1', date: null, rights: 'link_only', permission: null, image: null, caption_note: '용역사가 그린 초안이라 실제와 다를 수 있어요' };

describe('P57 Claude 조감도 기록', () => {
  it('옛 기록(added_by·confirmed 칸 없음) → younghyun·true, 날짜 없음 허용', () => {
    const r = RenderingSchema.parse(base);
    expect(r.added_by).toBe('younghyun');
    expect(r.confirmed).toBe(true);
    expect(claudeRenderingErrors('x', r, TODAY)).toEqual([]);
  });
  it('claude 기록: false는 통과, true만 있으면 실패(P63-0 확인 기록 필요)', () => {
    expect(claudeRenderingErrors('x', RenderingSchema.parse({ ...base, added_by: 'claude', confirmed: true }), TODAY).join()).toContain('confirmed_by`와 `checked_on`을 함께');
    expect(claudeRenderingErrors('x', RenderingSchema.parse({ ...base, added_by: 'claude', confirmed: false, found_on: '2026-11-27' }), TODAY)).toEqual([]);
  });
  it('claude면 허용 도메인(그 하위 포함)만', () => {
    expect([...CLAUDE_RENDERING_DOMAINS]).toEqual(['seoul.go.kr', 'news.seoul.go.kr', 'gangnam.go.kr', 'cleanup.seoul.go.kr', 'molit.go.kr', 'lh.or.kr', 'sh.co.kr']);
    for (const u of ['https://www.gangnam.go.kr/x', 'https://cleanup.seoul.go.kr/y', 'https://www.molit.go.kr/z', 'https://www.sh.co.kr/a']) expect(claudeDomainOk(u)).toBe(true);
    for (const u of ['https://land.naver.com/x', 'https://example.com/y', 'https://fakeseoul.go.kr.evil.com/z']) expect(claudeDomainOk(u)).toBe(false);
    const bad = RenderingSchema.parse({ ...base, added_by: 'claude', confirmed: false, url: 'https://blog.example.com/1' });
    expect(claudeRenderingErrors('x', bad, TODAY).join()).toContain('허용 도메인 밖');
    // 영현 기록은 도메인을 이 규칙으로 막지 않는다(기존 규칙 그대로)
    expect(claudeRenderingErrors('x', RenderingSchema.parse({ ...base, url: 'https://blog.example.com/1' }), TODAY)).toEqual([]);
    // 확인 기록이 있어도 허용 도메인 밖이면 실패(기존 규칙 그대로)
    const badOk = RenderingSchema.parse({ ...base, added_by: 'claude', confirmed: true, confirmed_by: '영현', checked_on: TODAY, url: 'https://blog.example.com/1' });
    expect(claudeRenderingErrors('x', badOk, TODAY).join()).toContain('허용 도메인 밖');
  });
});
