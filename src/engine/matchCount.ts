/**
 * P32부터 fit.ts 초록 개수. 조건에 맞는 단지 수(조건 칩 바·알림·조건 넓혀 보기·질문 3개 확인 화면). 순수 함수.
 *
 * **P31 약속 그대로: 함수 이름·인자·반환 모양(`countMatchingComplexes(profile, data): Calc<{ total; byDong }>`)을 바꾸지 않는다.**
 * P32에서 `byStatus`(초록·노랑·빨강·회색 단지 수)를 더했다(기존 필드는 그대로).
 * P46(D117): byStatus에 파랑(blue) 추가, `countWithLoan` = 초록 + 파랑. total은 그대로 초록(P46부터 초록 = 내 돈으로 맞음).
 *
 * 정의(P32): engine/fit.ts `classifyAll`의 단지 상태가 초록(green)인 단지 수.
 *   = 가격(추정 범위 전체가 기준 안) + '꼭' 선호 조건 모두 충족 + 추정 A·B등급 + 규제 영향 없음(빨강·노랑 사유 없음).
 * - 평형대가 여럿이면 평형대마다 판정해 가장 좋은 결과로 단지 하나를 한 번만 센다(byDong도 단지 수).
 * - 관심 동이 있으면 그 동만 센다(없으면 강남구 전체).
 * - 기준 금액(최대 매입가·보유 자산)이 없으면 초록 0 + warning `limit_unknown`.
 * P31까지의 정의(assetRows matches = 추정 중심 기준 가격·교육 만족)와 다르다 — S13 '이 동' 탭 숫자와의 관계는 docs/plan/P32-fit-rules.md.
 */
import type { RegionsInput } from './regions';
import type { EducationData } from './education';
import type { Calc } from './types';
import type { AssetType } from './areaBand';
import { isEduKey } from '../config/education';
import { classifyAll, countByStatus, selectedPrefs, type FitData, type FitStatus } from './fit';
import { prefKey, type PrefValue } from './conditions/fields';
import { PREFERENCES } from '../config/preferences';
import type { ConditionProfile } from './conditions/types';

export interface MatchCount {
  /** 초록 단지 수 */
  total: number;
  /** 동별 초록 단지 수 */
  byDong: Record<string, number>;
  /** P32 상태별 단지 수(관심 동 안). 합 = 판정한 단지 수. P46 blue(대출을 더하면 맞아요) 추가 */
  byStatus: Record<FitStatus, number>;
  /** P46 D117 초록 + 파랑(대출을 더하면 맞는 단지 포함) — 조건 넓혀 보기·관심 탭 '조건에 맞아요'가 쓴다. total(초록)은 그대로 */
  countWithLoan: number;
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
  const prefs = selectedPrefs(profile);
  const chosen = profile.fields['funding.chosen'];
  const lf = (data as FitData).loanFit ?? null;
  const key = JSON.stringify([types, apt, offi, dongs, prefs, val(profile, 'listing.use'), profile.fields['price.limit']?.locked ?? false, chosen?.locked ? chosen.value : null, lf ? [lf.info?.limitMan ?? null, lf.info?.method ?? null, lf.notReady] : null]);
  let m = cache.get(data);
  if (!m) {
    m = new Map();
    cache.set(data, m);
  }
  const hit = m.get(key);
  if (hit) return hit;

  let limitKnown = false;
  let parts = 0;
  for (const t of types)
    for (const band of t === 'apartment' ? apt : offi) {
      const input = data.inputFor(t, band);
      if (!input) continue;
      parts++;
      const dep = input.mode === 'jeonse' || input.mode === 'wolse' || t === 'officetel';
      // P46: 실거주 아파트는 내 돈(보유 자산)만 있어도 판정한다(대출 선택을 묻지 않음)
      if ((dep ? (input.equityMan ?? null) : (input.maxPriceMan ?? input.equityMan ?? null)) !== null) limitKnown = true;
    }
  const all = classifyAll(profile, data as FitData);
  const dongSet = dongs && dongs.length ? new Set(dongs) : null;
  const byDongMap = new Map<string, number>();
  const byStatus = countByStatus(all.value, dongs);
  for (const [id, r] of Object.entries(all.value.byId)) {
    if (r.status !== 'green') continue;
    const b = all.value.meta[id]?.bjd ?? '';
    if (dongSet && !dongSet.has(b)) continue;
    byDongMap.set(b, (byDongMap.get(b) ?? 0) + 1);
  }
  const byDong: Record<string, number> = {};
  let total = 0;
  for (const [b, n] of [...byDongMap.entries()].sort(([a], [c]) => a.localeCompare(c))) {
    byDong[b] = n;
    total += n;
  }
  const out: Calc<MatchCount> = {
    value: { total, byDong, byStatus, countWithLoan: byStatus.green + byStatus.blue },
    trace: {
      formula: '단지 조건 비교(신호등)가 초록인 단지 수(평형대마다 판정해 가장 좋은 결과, 같은 단지는 한 번)',
      rules: all.trace.rules,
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
