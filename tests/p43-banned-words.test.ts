/**
 * P43 금지어: 관심 탭·흐름 카드 3장·복사 글에 금지어(wording.ts FORBIDDEN_WORDS)와 이번 범위에서 더 막는 말(순위·인기·평점·리뷰·광고·랭킹)이 없다.
 * 문구 상수 전부 + 네 시나리오 대화 준비 전체 복사 글(돈 정보 끔·켬)을 검사한다. 예외 목록은 늘리지 않는다.
 */
import { describe, expect, it } from 'vitest';
import { forbiddenIn } from '../src/lib/wording';
import { AGENTS_COPY, FLOW_COPY, FLOW_STEPS, INTEREST_COPY, INTEREST_SORT_LABEL, INTEREST_TAB_LABEL, TALK_COPY } from '../src/lib/interestCopy';
import { talkModel } from '../src/features/interest/talkModel';
import { profileFromSections } from '../src/engine/conditions/profile';
import { PRESETS } from '../src/dev/presets';
import { listingUse } from '../src/store/analysis';

const EXTRA = ['추천', '순위', '인기', '유망', '평점', '리뷰', '광고', '랭킹', '1위', '우수'];

/** 문구 상수의 모든 글(함수는 표본 값으로 부름) */
function texts(obj: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const v of Object.values(obj)) {
    if (typeof v === 'string') out.push(v);
    else if (typeof v === 'function') out.push(String((v as (...a: unknown[]) => unknown)(3, 1)), String((v as (...a: unknown[]) => unknown)('표본')));
  }
  return out;
}
const bad = (t: string) => [...forbiddenIn(t), ...EXTRA.filter((w) => t.includes(w))];

describe('P43 금지어', () => {
  it('문구 상수', () => {
    const all = [
      INTEREST_TAB_LABEL,
      ...FLOW_STEPS,
      ...Object.values(INTEREST_SORT_LABEL),
      ...texts(INTEREST_COPY),
      ...texts(FLOW_COPY),
      ...texts(AGENTS_COPY),
      ...texts(TALK_COPY),
    ];
    const hits = all.flatMap((t) => bad(t).map((w) => `${w} ← ${t}`));
    expect(hits).toEqual([]);
  });
  it('네 시나리오 전체 복사 글(돈 정보 끔·켬)', () => {
    for (const p of PRESETS)
      for (const moneyOn of [false, true]) {
        const s = p.build().sections;
        const m = talkModel({
          placeName: '표본단지',
          bandLabel: null,
          assetType: (s.listing.assetTypes ?? ['apartment']).includes('apartment') ? 'apartment' : 'officetel',
          use: listingUse(s),
          hasProject: true,
          profile: profileFromSections(s, { now: '2026-11-23T00:00:00.000Z', batchId: 'p43' }),
          moneyOn,
          loanPlanned: true,
        });
        expect(bad(m.copyAll), `${p.id} ${moneyOn}`).toEqual([]);
      }
  });
});
