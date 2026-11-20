/**
 * P31 조건에 맞는 단지 수(임시 개수 세기). 순수 함수.
 *
 * **P32 약속: 함수 이름·인자·반환 모양(`countMatchingComplexes(profile, data): Calc<{ total; byDong }>`)을 바꾸지 않는다.**
 * P32에서 속을 fit.ts(신호등) 기반으로 바꾸더라도 부르는 쪽(조건 칩 바·알림·조건 넓혀 보기·질문 3개 확인 화면)은 그대로 둔다.
 *
 * 정의(지금 S12·S13과 같음): engine/regions.ts `assetRows(input)`의 `matches === true`
 *   = 가격(실거주: 추정 중심 ≤ 최대 매입가 / 전세·월세: 필요한 내 돈 ≤ 보유 자산, 받을 보증금 ≥ 추정 시세 행 제외)
 *     AND 교육 조건(고른 항목 모두 통과).
 * - 유형(아파트·오피스텔)·평형대마다 세고, 같은 단지가 여러 평형대에서 맞으면 한 번만 센다(byDong도 단지 수).
 * - 선호 조건 '꼭'만 판정에 넣고 '있으면 좋음'은 세지 않는다.
 * - 관심 동이 있으면 그 동만 센다(없으면 강남구 전체).
 * - 기준 금액(최대 매입가·보유 자산)이 없으면 0곳 + warning `limit_unknown`(S12 "자금 계획을 먼저" 상태).
 * 평형대가 하나인 기존 저장값에서는 S13 '이 동' 탭 숫자(dongSummaryOf().matches = computeRegions mid_basis)와 같다(tests/p31-match-count).
 */
import { assetRows, type RegionsInput } from './regions';
import type { EducationData } from './education';
import type { Calc } from './types';
import type { AssetType } from './areaBand';
import { isEduKey, eduItem } from '../config/education';
import { prefKey, type PrefValue } from './conditions/fields';
import { PREFERENCES } from '../config/preferences';
import type { ConditionProfile } from './conditions/types';

export interface MatchCount {
  total: number;
  byDong: Record<string, number>;
}

export interface MatchCountData {
  /** 유형·평형대별 지역 입력(S12·S13과 같은 lib/regionsModel 결과). 만들 수 없으면 null */
  inputFor: (assetType: AssetType, band: string) => RegionsInput | null;
  /** 교육 판정 자료와 고른 기준(m·곳). 없으면 교육 조건을 적용하지 않는다(S12와 같음) */
  education: { data: EducationData; thresholds: Readonly<Record<string, number>> } | null;
}

const val = <T>(p: ConditionProfile, k: string): T | null => (p.fields[k]?.value ?? null) as T | null;

/** 프로필에서 '꼭'인 교육 항목(판정에 넣는 것) */
export function mustEduKeys(p: ConditionProfile): string[] {
  return PREFERENCES.filter((x) => isEduKey(x.id))
    .map((x) => x.id)
    .filter((id) => {
      const v = val<PrefValue>(p, prefKey(id));
      return !!v && v.selected && v.level === 'must';
    });
}

const cache = new WeakMap<MatchCountData, Map<string, Calc<MatchCount>>>();

export function countMatchingComplexes(profile: ConditionProfile, data: MatchCountData): Calc<MatchCount> {
  const types = (val<AssetType[]>(profile, 'listing.assetTypes') ?? ['apartment']).filter(
    (t) => t === 'apartment' || t === 'officetel',
  );
  const apt = val<string[]>(profile, 'regions.band') ?? [];
  const offi = val<string[]>(profile, 'regions.officetelBand') ?? [];
  const dongs = val<string[]>(profile, 'conditions.dongs');
  const must = mustEduKeys(profile);
  const key = JSON.stringify([types, apt, offi, dongs, must]);
  let m = cache.get(data);
  if (!m) {
    m = new Map();
    cache.set(data, m);
  }
  const hit = m.get(key);
  if (hit) return hit;

  const dongSet = dongs && dongs.length ? new Set(dongs) : null;
  const per = new Map<string, Set<string>>();
  let limitKnown = false;
  let parts = 0;
  const eduPrefs = data.education
    ? must.filter(isEduKey).map((k) => ({ key: k, threshold: data.education!.thresholds[k] ?? eduItem(k).defaultThreshold }))
    : [];
  for (const t of types)
    for (const band of t === 'apartment' ? apt : offi) {
      const base = data.inputFor(t, band);
      if (!base) continue;
      parts++;
      const input: RegionsInput = {
        ...base,
        education: eduPrefs.length && data.education ? { prefs: eduPrefs, data: data.education.data } : null,
      };
      const dep = input.mode === 'jeonse' || input.mode === 'wolse' || t === 'officetel';
      if ((dep ? (input.equityMan ?? null) : input.maxPriceMan) !== null) limitKnown = true;
      for (const r of assetRows(input)) {
        if (r.matches !== true) continue;
        if (dongSet && !dongSet.has(r.bjd_code)) continue;
        const set = per.get(r.bjd_code) ?? new Set<string>();
        set.add(`${t}:${r.complex_id}`);
        per.set(r.bjd_code, set);
      }
    }
  const byDong: Record<string, number> = {};
  let total = 0;
  for (const [b, s] of [...per.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    byDong[b] = s.size;
    total += s.size;
  }
  const out: Calc<MatchCount> = {
    value: { total, byDong },
    trace: {
      formula: '가격·교육 조건을 모두 만족한 단지 수(유형·평형대마다 세고 같은 단지는 한 번)',
      rules: [],
      assumptions: [
        { key: 'types', label: '집 종류', value: types.join('·') },
        { key: 'bands', label: '평형대', value: [...(types.includes('apartment') ? apt : []), ...(types.includes('officetel') ? offi : [])].join('·') },
        { key: 'dongs', label: '관심 동', value: dongSet ? `${dongSet.size}개 동` : '강남구 전체' },
        { key: 'must', label: "선호 조건 '꼭'", value: must.length ? must.join('·') : '없음' },
      ],
      warnings:
        parts > 0 && !limitKnown
          ? [{ code: 'limit_unknown', message: '가격 기준(최대 매입가·보유 자산)이 없어 조건에 맞는 단지를 세지 않았어요' }]
          : parts === 0
            ? [{ code: 'no_data', message: '지역 자료를 아직 받지 않았어요' }]
            : [],
    },
  };
  m.set(key, out);
  return out;
}

/** 기준 금액이 없어 세지 못했는지 */
export const countUnknown = (c: Calc<MatchCount>): boolean =>
  c.trace.warnings.some((w) => w.code === 'limit_unknown' || w.code === 'no_data');
