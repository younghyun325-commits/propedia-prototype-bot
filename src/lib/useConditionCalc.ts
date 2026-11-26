/**
 * P31 D 조건 칩 바·질문 3개 확인 화면이 같이 쓰는 계산 훅.
 * 값이 바뀌면 300ms 뒤(useDebounced) deriveProfile + countMatchingComplexes를 한 번 부른다(빠르게 여러 번 바꾸면 마지막만).
 * 개수가 바뀌면 알림("조건이 바뀌었어요 · 초록 +3 · 빨강 −2 [되돌리기]", 6초) — 문구는 engine/conditions/notice formatChangeNotice 한 곳.
 */
import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { useAnalysisStore, useSections, listingAssetTypes, type AnalysisSections } from '../store/analysis';
import { useFundingView } from './useFundingModel';
import { gangnamLoaders } from '../data/loadGangnam';
import { regulationsLoader } from '../data/loadRegulations';
import { deriveCandidates, matchCountDataOf, useDebounced } from './conditionProfileModel';
import { deriveProfile } from '../engine/conditions/derive';
import { countMatchingComplexes, countUnknown, type MatchCount } from '../engine/matchCount';
import { relaxOptions, type RelaxOption } from '../engine/conditions/relax';
import { classifyAll, type FitAll, type FitData } from '../engine/fit';
import { publishFit } from './fitStore';
import { formatChangeNotice } from '../engine/conditions/notice';
import type { Calc } from '../engine/types';
import type { ConditionProfile } from '../engine/conditions/types';
import { saveDerived, setLastCount, useConditionProfile } from './conditionProfileStore';
import { limitTargetOf } from './regionsModel';
import { todaySeoul } from './depositNotes';
import { isPending } from '../engine/types';
import { useTypeLensData } from './typeLensStore';

export const NOTICE_MS = 6000;

export interface ConditionNotice {
  id: string;
  message: string;
  /** 되돌릴 묶음 */
  batchId: string | null;
}

export const useConditionNotice = create<{ notice: ConditionNotice | null; seenBatch: string | null }>()(() => ({
  notice: null,
  seenBatch: null,
}));

export function showNotice(n: ConditionNotice | null): void {
  useConditionNotice.setState({ notice: n });
}

export interface ConditionCalc {
  profile: ConditionProfile;
  sections: AnalysisSections;
  /** 개수(자료를 받기 전이면 null) */
  count: Calc<MatchCount> | null;
  /** P32 단지별 조건 비교 결과(자료를 받기 전이면 null) */
  fit: Calc<FitAll> | null;
  /** P32 판정 자료 묶음(S14가 즐겨찾기 평형대로 다시 판정할 때) */
  fitData: FitData | null;
  /** 기준 금액이 없어 세지 못함 */
  unknown: boolean;
  /** 0곳일 때 조건 넓혀 보기 후보 */
  relax: { options: RelaxOption[]; locked: RelaxOption[] } | null;
  dongName: (bjd: string) => string;
  dongs: { bjd_code: string; dong_name: string }[];
  limitTarget: 'max_purchase' | 'assets';
  /** 최대 매입가 근거(trace) */
  limitTrace: import('../engine/types').Trace | null;
  ready: boolean;
}

/** count=false면 자료를 받지 않고 칩만(요약 패널) */
export function useConditionCalc(opts: { count?: boolean } = {}): ConditionCalc {
  const wantCount = opts.count !== false;
  const profile = useConditionProfile();
  const live = useSections();
  const sections = useDebounced(live);
  const view = useFundingView({ sections, productKinds: wantCount ? ['mortgage', 'credit'] : [] });
  const types = listingAssetTypes(sections);
  const needOffi = wantCount && types.includes('officetel');
  // 동 이름은 관심 동을 골랐을 때만 필요(요약 패널에서 큰 파일을 받지 않게)
  const hasDongs = (profile.fields['conditions.dongs']?.value as string[] | null)?.length ? true : false;
  const complexes = gangnamLoaders.complexes.useData(wantCount || hasDongs);
  const estimates = gangnamLoaders.estimates.useData(wantCount);
  const rents = gangnamLoaders.rentCompare.useData(wantCount);
  const index = gangnamLoaders.index.useData(wantCount);
  const gosi = gangnamLoaders.gosi.useData(wantCount);
  const edu = gangnamLoaders.complexEducation.useData(wantCount);
  const adj = gangnamLoaders.bjdAdjacency.useData(wantCount);
  const regs = regulationsLoader.useData(wantCount);
  // P47 역 가까움·신축·준신축 판정 자료
  const station = gangnamLoaders.complexStation.useData(wantCount);
  const cb = gangnamLoaders.complexBuildings.useData(wantCount);
  // P55 '정비사업 진행 단지' 칩을 골랐을 때만 대표점·계획 사업 자료(없으면 그 칩은 판단 못 함)
  const redevOn = (profile.fields['pref.in_redevelopment']?.value as { selected?: boolean } | null)?.selected === true;
  const lens = useTypeLensData(wantCount && redevOn);
  const oc = gangnamLoaders.officetelComplexes.useData(needOffi);
  const oe = gangnamLoaders.officetelEstimates.useData(needOffi);
  const or = gangnamLoaders.officetelRentCompare.useData(needOffi);
  const settled = (s: string) => s !== 'loading';
  const ready =
    wantCount &&
    complexes.status === 'ready' &&
    estimates.status === 'ready' &&
    settled(rents.status) &&
    settled(index.status) &&
    settled(gosi.status) &&
    settled(edu.status) &&
    settled(regs.status) &&
    settled(station.status) &&
    settled(cb.status) &&
    lens.settled &&
    view.status !== 'loading' &&
    (!needOffi || (oc.status === 'ready' && oe.status === 'ready' && settled(or.status)));

  const dongs = useMemo(
    () =>
      [...new Map((complexes.data?.complexes ?? []).map((c) => [c.bjd_code, c.dong_name])).entries()]
        .map(([bjd_code, dong_name]) => ({ bjd_code, dong_name }))
        .sort((a, b) => a.bjd_code.localeCompare(b.bjd_code)),
    [complexes.data],
  );
  const nameOf = useMemo(() => new Map(dongs.map((d) => [d.bjd_code, d.dong_name])), [dongs]);
  const dongName = useMemo(() => (b: string) => nameOf.get(b) ?? b, [nameOf]);

  // 파생 계산(잠기지 않은 값은 다시 계산, 잠긴 값은 제안)
  const model = view.model;
  useEffect(() => {
    if (!model) return;
    const r = deriveProfile(useAnalysisStore.getState().conditionProfile ?? profile, {
      now: new Date().toISOString(),
      candidates: deriveCandidates(sections, model),
    });
    saveDerived(r.profile);
    // profile은 저장값이 바뀌면 다시 계산되므로 sections·model 기준으로만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, model]);

  const ctx = useMemo(
    () => (view.rules ? { rules: view.rules, asOf: view.asOf, rates: view.rates, indices: view.indices } : null),
    [view.rules, view.asOf, view.rates, view.indices],
  );
  const data = useMemo(
    () =>
      ready && complexes.data && estimates.data
        ? matchCountDataOf({
            sections,
            model,
            ctx,
            today: todaySeoul(),
            files: {
              complexes: complexes.data,
              estimates: estimates.data,
              rents: rents.data ?? null,
              index: index.data ?? null,
              gosi: gosi.data ?? null,
              education: edu.data ?? null,
              officetel: needOffi && oc.data && oe.data ? { complexes: oc.data, estimates: oe.data, rents: or.data ?? null } : null,
              regulations: regs.data ?? null,
              station: station.data ?? null,
              buildings: cb.data ?? null,
              typeLens: lens.data,
            },
          })
        : null,
    [ready, sections, model, ctx, complexes.data, estimates.data, rents.data, index.data, gosi.data, edu.data, needOffi, oc.data, oe.data, or.data, regs.data, station.data, cb.data, lens.data],
  );
  const count = useMemo(() => (data ? countMatchingComplexes(profile, data) : null), [data, profile]);
  // P32 단지 상태(같은 classifyAll 결과 — countMatchingComplexes 안에서 이미 계산해 메모에 있음)
  const fit = useMemo(() => (data ? classifyAll(profile, data) : null), [data, profile]);
  useEffect(() => {
    if (wantCount && fit) publishFit(fit);
  }, [wantCount, fit]);
  const unknown = count ? countUnknown(count) : true;

  // 알림: 사용자가 바꾼 묶음 뒤 개수가 정해지면 "n곳 → m곳"
  const [mountedAt] = useState(() => Date.now());
  useEffect(() => {
    if (!count || unknown) return;
    const p = useAnalysisStore.getState().conditionProfile ?? profile;
    const prev = p.lastCount?.byStatus ?? null;
    const last = [...p.history].reverse().find((b) => b.via !== 'migration' && b.lines.length > 0);
    const seen = useConditionNotice.getState().seenBatch;
    if (last && last.id !== seen && Date.parse(last.at) >= mountedAt - 1000) {
      useConditionNotice.setState({
        seenBatch: last.id,
        notice: { id: `${last.id}:${count.value.total}`, message: formatChangeNotice(prev, count.value.byStatus), batchId: last.revertOf ? null : last.id },
      });
    }
    setLastCount({ total: count.value.total, byDong: count.value.byDong, byStatus: count.value.byStatus });
  }, [count, unknown, profile, mountedAt]);

  const relax = useMemo(() => {
    // P46 D117: 조건 넓혀 보기는 초록 + 파랑(대출을 더하면 맞는 단지 포함) 기준
    if (!data || !count || unknown || count.value.countWithLoan > 0 || !adj.data) return null;
    return relaxOptions(profile, {
      count: (q) => countMatchingComplexes(q, data).value.countWithLoan,
      adjacency: adj.data.adjacency,
      dongName,
    });
  }, [data, count, unknown, profile, adj.data, dongName]);

  const limitTrace =
    model?.maxPrice && !isPending(model.maxPrice) ? model.maxPrice.value.withSelectedLoans.trace : null;

  return {
    profile,
    sections,
    count,
    fit,
    fitData: data,
    unknown,
    relax,
    dongName,
    dongs,
    limitTarget: limitTargetOf(sections),
    limitTrace,
    ready: !!ready,
  };
}
