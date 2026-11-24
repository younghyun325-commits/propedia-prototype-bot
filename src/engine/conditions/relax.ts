/**
 * P31 조건에 맞는 단지가 0곳일 때 "조건 넓혀 보기". 순수 함수. 점수·추천이 아니라 다시 센 사실 문장이다.
 *
 * 잠기지 않은 조건을 하나씩 한 칸만 넓혀 다시 센다(count는 부르는 쪽이 countMatchingComplexes로 넘긴다):
 *  - 평형대: 이웃 평형대 하나 더하기(이웃마다 따로). 오피스텔 면적 구간도 같은 방식
 *  - '꼭' 선호 조건 하나를 '있으면 좋음'으로(항목마다 따로)
 *  - 관심 동이 '전체'가 아니면: 고른 동마다 인접 동(bjd-adjacency.json)을 더하기
 *  - 돈·가격 기준은 자동으로 넓히지 않는다.
 * P32부터 초록 개수(countMatchingComplexes). 1곳 이상인 것만, 초록이 많이 늘어나는 순 → 바꾸는 조건이 적은 순 → 문장 가나다순으로 3개까지.
 * 잠긴 조건은 locked 목록에 같은 형식으로만(사용자가 고를 때만 바꾼다).
 */
import { AREA_BANDS, AREA_BAND_LABEL, OFFICETEL_BANDS, OFFICETEL_BAND_LABEL } from '../areaBand';
import { PREFERENCES } from '../../config/preferences';
import { prefKey, type PrefValue } from './fields';
import type { Change, ConditionProfile } from './types';

export const RELAX_MAX = 3;
/** P46 D117: 넓혀 보기 개수 = 초록 + 파랑(대출을 더하면 맞는 단지 포함) */
export const RELAX_COUNT_NAME = '초록·파랑';
export const RELAX_SORT_TEXT = '초록·파랑이 많이 늘어나는 순으로 보여 줘요';
/** P32 G: 잠기지 않은 후보가 없고 잠긴 후보만 있을 때 펼친 영역 제목·줄 표시 */
export const RELAX_LOCKED_OPEN_TITLE = '고정한 조건을 바꾸면 이렇게 돼요';
export const RELAX_LOCKED_CLOSED_TITLE = '고정한 조건도 바꿔 보기';
export const RELAX_LOCKED_LINE = '고정한 값이에요';
/** 잠긴 후보 영역을 펼친 채로 보일지(잠기지 않은 후보 0개 + 잠긴 후보 1개 이상) */
export const lockedOpenByDefault = (r: { options: readonly unknown[]; locked: readonly unknown[] }): boolean =>
  r.options.length === 0 && r.locked.length > 0;

export interface RelaxOption {
  id: string;
  /** 적용하면 user(내가 고름)로 바꿀 값 */
  changes: Change[];
  /** 사실 문장: "평형대에 20평대를 더하면 초록 8곳" */
  sentence: string;
  count: number;
  /** 바꾸는 조건 수 */
  changed: number;
  /** 잠긴 조건을 바꾸는 후보인지 */
  locked: boolean;
}

export interface RelaxCtx {
  /** 다시 세기(프로필 → 초록 단지 수) */
  count: (p: ConditionProfile) => number;
  /** 법정동 → 맞닿은 법정동 */
  adjacency: Readonly<Record<string, readonly string[]>>;
  dongName: (bjd: string) => string;
}

const val = <T>(p: ConditionProfile, k: string): T | null => (p.fields[k]?.value ?? null) as T | null;
const withValue = (p: ConditionProfile, key: string, value: unknown): ConditionProfile => ({
  ...p,
  fields: { ...p.fields, [key]: { ...(p.fields[key] ?? { source: 'default', locked: false, confirmed: false, updatedAt: '' }), value } },
});
const josa = (word: string, withBatchim: string, without: string) => {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return without;
  return (c - 0xac00) % 28 ? withBatchim : without;
};

interface Candidate {
  id: string;
  key: string;
  value: unknown;
  sentenceHead: string;
}

function candidates(p: ConditionProfile, ctx: RelaxCtx): Candidate[] {
  const out: Candidate[] = [];
  const types = val<string[]>(p, 'listing.assetTypes') ?? ['apartment'];
  const bandSets = [
    { key: 'regions.band', on: types.includes('apartment'), order: AREA_BANDS as readonly string[], label: (b: string) => AREA_BAND_LABEL[b as keyof typeof AREA_BAND_LABEL], name: '평형대' },
    { key: 'regions.officetelBand', on: types.includes('officetel'), order: OFFICETEL_BANDS as readonly string[], label: (b: string) => OFFICETEL_BAND_LABEL[b as keyof typeof OFFICETEL_BAND_LABEL], name: '오피스텔 면적 구간' },
  ];
  for (const s of bandSets) {
    if (!s.on) continue;
    const cur = val<string[]>(p, s.key) ?? [];
    const near = new Set<string>();
    for (const b of cur) {
      const i = s.order.indexOf(b);
      for (const j of [i - 1, i + 1]) {
        const n = s.order[j];
        if (n && !cur.includes(n)) near.add(n);
      }
    }
    for (const n of s.order.filter((x) => near.has(x))) {
      const label = s.label(n);
      out.push({
        id: `${s.key}+${n}`,
        key: s.key,
        value: s.order.filter((x) => x === n || cur.includes(x)),
        sentenceHead: `${s.name}에 ${label}${josa(label, '을', '를')} 더하면`,
      });
    }
  }
  for (const item of PREFERENCES) {
    const v = val<PrefValue>(p, prefKey(item.id));
    if (!v || !v.selected || v.level !== 'must') continue;
    out.push({
      id: `${prefKey(item.id)}=nice`,
      key: prefKey(item.id),
      value: { selected: true, level: 'nice' },
      sentenceHead: `${item.label}${josa(item.label, '을', '를')} '있으면 좋음'으로 바꾸면`,
    });
  }
  const dongs = val<string[]>(p, 'conditions.dongs');
  if (dongs && dongs.length) {
    for (const d of dongs) {
      const add = (ctx.adjacency[d] ?? []).filter((x) => !dongs.includes(x));
      if (!add.length) continue;
      const names = add.map(ctx.dongName);
      out.push({
        id: `conditions.dongs+${d}`,
        key: 'conditions.dongs',
        value: [...new Set([...dongs, ...add])].sort(),
        sentenceHead: `관심 동에 ${ctx.dongName(d)}${josa(ctx.dongName(d), "과", "와")} 맞닿은 동 ${add.length}곳(${names.join('·')})을 더하면`,
      });
    }
  }
  return out;
}

export function relaxOptions(p: ConditionProfile, ctx: RelaxCtx): { options: RelaxOption[]; locked: RelaxOption[] } {
  const all: RelaxOption[] = [];
  for (const c of candidates(p, ctx)) {
    const n = ctx.count(withValue(p, c.key, c.value));
    if (n < 1) continue;
    all.push({
      id: c.id,
      changes: [{ key: c.key, value: c.value, source: 'user' }],
      sentence: `${c.sentenceHead} ${RELAX_COUNT_NAME} ${n}곳`,
      count: n,
      changed: 1,
      locked: !!p.fields[c.key]?.locked,
    });
  }
  const sort = (a: RelaxOption, b: RelaxOption) =>
    b.count - a.count || a.changed - b.changed || a.sentence.localeCompare(b.sentence, 'ko');
  return {
    options: all.filter((o) => !o.locked).sort(sort).slice(0, RELAX_MAX),
    locked: all.filter((o) => o.locked).sort(sort).slice(0, RELAX_MAX),
  };
}
