/**
 * P63-0 D242 조감도·평면도 기록의 영현 확인 규칙(scripts/media/confirm.ts): Claude가 넣은 기록의 confirmed: true는 confirmed_by: 영현 + checked_on(오늘 이후 실패)이 함께.
 * confirmed: false는 그대로 허용. 등록 도우미(add:rendering·add:floorplan)는 영현이 직접 넣는 도구라 added_by: younghyun·confirmed: true로 쓰고(바꾸지 않음) 이 규칙에 걸리지 않는다.
 * 저장소: 은마 조감도는 영현이 true로 바꾼 값 + 확인 기록, 도곡 조감도는 false 그대로.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import { CONFIRM_MESSAGE, confirmationErrors } from '../scripts/media/confirm';
import { checkFloorplans } from '../scripts/media/floorplans';
import { addRenderingText } from '../scripts/media/add';
import { checkMedia } from '../scripts/check-media';

const TODAY = '2026-11-28';
/** 작은 기록 파일 하나(GIS 원본 아님 — P35 테스트 규칙은 큰 원본을 막는 것) */
const RENDERINGS_YAML = path.join(process.cwd(), 'data-src', 'manual', 'renderings.yaml');
const claude = { added_by: 'claude', confirmed: true };

describe('P63-0 D242 확인 규칙', () => {
  it('true만 있음 → 실패(메시지)', () => {
    expect(confirmationErrors('x', claude, TODAY)).toEqual([`x: ${CONFIRM_MESSAGE}`]);
    expect(confirmationErrors('x', { ...claude, confirmed_by: '영현' }, TODAY).join()).toContain(CONFIRM_MESSAGE);
    expect(confirmationErrors('x', { ...claude, checked_on: TODAY }, TODAY).join()).toContain(CONFIRM_MESSAGE);
  });
  it('true + confirmed_by: 영현 + checked_on → 통과', () => {
    expect(confirmationErrors('x', { ...claude, confirmed_by: '영현', checked_on: TODAY }, TODAY)).toEqual([]);
    expect(confirmationErrors('x', { ...claude, confirmed_by: '영현', checked_on: '2026-01-02' }, TODAY)).toEqual([]);
  });
  it('미래 날짜·다른 사람 → 실패', () => {
    expect(confirmationErrors('x', { ...claude, confirmed_by: '영현', checked_on: '2026-11-29' }, TODAY).join()).toContain('오늘(2026-11-28)보다 뒤');
    expect(confirmationErrors('x', { ...claude, confirmed_by: 'claude', checked_on: TODAY }, TODAY).length).toBeGreaterThan(0);
  });
  it('false → 통과(확인 칸 없이), false인데 확인 칸이 있으면 실패', () => {
    expect(confirmationErrors('x', { added_by: 'claude', confirmed: false }, TODAY)).toEqual([]);
    expect(confirmationErrors('x', { added_by: 'claude', confirmed: false, checked_on: TODAY }, TODAY).length).toBe(1);
  });
  it('평면도도 같은 규칙', () => {
    const fp = (extra: object) => ({
      raw: { version: 1, floorplans: [{ complex_id: 'kapt:A', exclusive_m2: 84.43, source_org: '서울특별시', source_title: 't', source_date: null, source_url: 'https://www.seoul.go.kr/a', rights: 'link_only', image: null, sha256: null, permission: null, added_by: 'claude', added_on: TODAY, ...extra }] },
      areasOf: () => [84.43],
      imageFiles: [],
      today: TODAY,
    });
    expect(checkFloorplans(fp({ confirmed: true })).errors.join()).toContain(CONFIRM_MESSAGE);
    expect(checkFloorplans(fp({ confirmed: true, confirmed_by: '영현', checked_on: TODAY })).errors).toEqual([]);
    expect(checkFloorplans(fp({ confirmed: false })).errors).toEqual([]);
  });
  // P63-1 결정 I(D253): 도우미 기본은 confirmed: false, --confirmed면 영현 확인 기록 — 둘 다 규칙에 걸리지 않는다
  it('도우미가 쓴 기록(기본 false · --confirmed면 영현 기록)은 규칙에 걸리지 않는다', () => {
    const text = fs.readFileSync(RENDERINGS_YAML, 'utf8');
    const r = addRenderingText(text, 'daechi-eunma', 'https://cleanup.seoul.go.kr/x', { projectIds: ['daechi-eunma'], today: TODAY } as never);
    const added = (YAML.parse(r.text) as { added_by: string; confirmed: boolean }[]).at(-1)!;
    expect(added).toMatchObject({ added_by: 'younghyun', confirmed: false });
    expect(confirmationErrors('x', added, TODAY)).toEqual([]);
    const c = addRenderingText(text, 'daechi-eunma', 'https://cleanup.seoul.go.kr/y', { projectIds: ['daechi-eunma'], today: TODAY } as never, { confirmed: true });
    const conf = (YAML.parse(c.text) as { added_by: string; confirmed: boolean; confirmed_by: string; checked_on: string }[]).at(-1)!;
    expect(conf).toMatchObject({ confirmed: true, confirmed_by: '영현', checked_on: TODAY });
    expect(confirmationErrors('x', conf, TODAY)).toEqual([]);
  });
  it('저장소: 은마 조감도 = 영현 확인 기록, 도곡 = 영현 확인 기록(P63-2d 일괄 승인 2026-11-30), check:media 통과', () => {
    const rows = YAML.parse(fs.readFileSync(RENDERINGS_YAML, 'utf8')) as Record<string, unknown>[];
    expect(rows.find((x) => x.id === 'r-daechi-eunma-1')).toMatchObject({ confirmed: true, confirmed_by: '영현', checked_on: '2026-11-28' });
    expect(rows.find((x) => x.id === 'r-dogok-gaepo-hanshin-1')).toMatchObject({ confirmed: true, confirmed_by: '영현', checked_on: '2026-11-30' });
    expect(checkMedia(process.cwd(), '2026-11-30').problems).toEqual([]);
    // 도곡 확인일보다 앞선 "오늘"이면 미래 날짜로 막는다(D242)
    expect(checkMedia(process.cwd(), TODAY).problems.join()).toContain('2026-11-30');
  });
});
