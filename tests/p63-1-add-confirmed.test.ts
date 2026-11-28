/**
 * P63-1 결정 I: 등록 도우미 3개는 기본 confirmed: false(확인 칸 없음), `--confirmed`일 때만 true + confirmed_by 영현 + checked_on 오늘.
 * confirmed_by 옛 표기 younghyun은 검사에서 받되 경고.
 */
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import { addFloorplanText, addRenderingText, CONFIRMED_HELP, parseAddArgs } from '../scripts/media/add';
import { massingTemplate } from '../scripts/massing/add';
import { MassingYamlSchema } from '../scripts/massing/schema';
import { confirmationErrors, confirmationWarnings } from '../scripts/media/confirm';

const rctx = { projectIds: ['daechi-eunma'], projectName: () => '은마', today: '2026-11-28' };
const fctx = { areasOf: () => [84.43], today: '2026-11-28' };
const FLOOR = 'floorplans: []\n';

describe('--confirmed', () => {
  it('명령줄에서 읽고 도움말에 Claude 금지', () => {
    expect(parseAddArgs(['a', 'b', '--confirmed']).opts.confirmed).toBe(true);
    expect(parseAddArgs(['a', 'b']).opts.confirmed).toBeUndefined();
    expect(CONFIRMED_HELP).toContain('Claude는 쓰지 않습니다');
  });
  it('조감도·평면도: 옵션일 때만 확인 기록', () => {
    const r = YAML.parse(addRenderingText('[]\n', 'daechi-eunma', 'https://news.seoul.go.kr/x', rctx, { confirmed: true }).text) as Record<string, unknown>[];
    expect(r[0]).toMatchObject({ confirmed: true, confirmed_by: '영현', checked_on: '2026-11-28' });
    const f = YAML.parse(addFloorplanText(FLOOR, 'k', 84.43, 'https://www.applyhome.co.kr/x', fctx, { confirmed: true }).text) as { floorplans: Record<string, unknown>[] };
    expect(f.floorplans[0]).toMatchObject({ confirmed: true, confirmed_by: '영현', checked_on: '2026-11-28' });
  });
  it('계획 모형 틀: 기본 draft·false, --confirmed면 confirmed·영현·오늘(형식 통과)', () => {
    const d = MassingYamlSchema.parse(YAML.parse(massingTemplate('x-test', '2026-11-28')));
    expect([d.status, d.confirmed, d.checked_by ?? null]).toEqual(['draft', false, null]);
    const c = MassingYamlSchema.parse(YAML.parse(massingTemplate('x-test', '2026-11-28', true)));
    expect([c.status, c.confirmed, c.checked_by, c.checked_on]).toEqual(['confirmed', true, '영현', '2026-11-28']);
  });
});

describe('옛 표기 younghyun', () => {
  it('실패가 아니라 경고', () => {
    const r = { added_by: 'claude', confirmed: true, confirmed_by: 'younghyun', checked_on: '2026-11-28' };
    expect(confirmationErrors('x', r, '2026-11-28')).toEqual([]);
    expect(confirmationWarnings('x', r)[0]).toContain('"영현"');
    expect(confirmationWarnings('x', { confirmed_by: '영현' })).toEqual([]);
    expect(confirmationErrors('x', { ...r, confirmed_by: 'kim' }, '2026-11-28').length).toBeGreaterThan(0);
  });
});
