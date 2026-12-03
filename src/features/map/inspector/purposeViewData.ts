/**
 * P54 단지 카드 자료 묶음(대시보드 카드 안 섹션들이 같이 쓴다):
 *  - usePlanOutlook: 단지 점 → 관련 사업("계획대로 되면"과 "나에게 중요한 것"의 정비사업 판정이 같은 목록)
 *  - useCardProsCons: 좋은 점·아쉬운 점·알아 둘 규칙 줄(펼친 상태와 같은 사실 — 평형 정보 매매 건수·규제 기준일 포함)
 *  - 카드 안 목적 탭(D183): 탭을 바꾸면 그 카드의 설명만 바뀐다(저장하지 않음, 전체 목적·활용 방식은 그대로). 처음 값 = 전체 목적.
 * 판정은 하지 않는다(신호등 결과를 읽기만).
 */
import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { FitResult } from '../../../engine/fit';
import { planOutlook, type PendingZone, type PlanOutlookItem } from '../../../domain/planOutlook';
import { prosConsOf, type ProsCons, type ProsConsFacts } from '../../../domain/prosConsRules';
import { areaRegsOf, purposeViewOf, redevelopmentOf, type PurposeView } from '../../../domain/purposeView';
import type { Purpose } from '../../../domain/purpose';
import { complexAreasLoader } from '../../../data/loadComplexAreas';
import { regulationsLoader } from '../../../data/loadRegulations';
import { personaRulesLoader } from '../../../data/loadPersonaRules';
import { docIdForRegulation } from '../../../config/regulationLinks';
import { gangnamLoaders } from '../../../data/loadGangnam';
import { dongNoticesOf } from '../../../domain/dongNotices';
import { answerFactsOf } from '../../../domain/purposeAnswers';
import { PREFERENCES } from '../../../config/preferences';
import { useAnalysisStore, listingUse } from '../../../store/analysis';
import { useMapStore } from '../state/useMapStore';

const LAND_PERMIT_ID = 'land-permit-seoul-apt' as const;

/** 단지 점 → 관련 사업(지도 store의 미래 자료·지금 지도 사업 도형) */
export function usePlanOutlook(point: readonly [number, number] | null): PlanOutlookItem[] {
  const status = useMapStore((s) => s.future.status);
  const file = useMapStore((s) => s.future.file);
  const zones = useMapStore((s) => s.projectZones);
  return useMemo(() => {
    if (status !== 'ready' || !file || !point) return [];
    const pending: PendingZone[] = file.pending.flatMap((q) => (zones[q.id] ? [{ id: q.id, name: q.name, zone: zones[q.id]! }] : []));
    return planOutlook(point, file, pending);
  }, [status, file, zones, point]);
}

/** 펼친 "좋은 점·아쉬운 점"과 같은 줄(평형대 매매 건수·규제 확인한 날·규제 화면 문서를 채움) */
export function useCardProsCons(result: FitResult, facts: ProsConsFacts, complexId: string): ProsCons {
  const areas = complexAreasLoader.useData();
  const regs = regulationsLoader.useData();
  const regAsOf = regs.data?.regulations.find((r) => r.id === LAND_PERMIT_ID)?.asOf ?? null;
  const bandSales = useMemo(() => {
    const rows = areas.data?.complexes[complexId]?.areas;
    if (!rows || !result.band) return null;
    return rows.filter((a) => a.band === result.band).reduce((s, a) => s + a.sale, 0);
  }, [areas.data, complexId, result.band]);
  return useMemo(
    () =>
      prosConsOf(result, {
        ...facts,
        bandSales,
        tradeAsOf: facts.tradeAsOf ?? areas.data?.period.to ?? null,
        regulation: facts.regulation ?? { docId: docIdForRegulation(LAND_PERMIT_ID), asOf: regAsOf },
      }),
    [result, facts, bandSales, areas.data, regAsOf],
  );
}

const prefLabel = (id: string): string => PREFERENCES.find((p) => p.id === id)?.label ?? id;

/** 단지 하나의 "나에게 중요한 것"(카드 탭 목적 기준) */
export function useCardPurposeView(args: { result: FitResult; prosCons: ProsCons; point: readonly [number, number] | null; purpose: Purpose; bjd?: string | null }): {
  view: PurposeView;
  ready: boolean;
} {
  const persona = personaRulesLoader.useData();
  const regs = regulationsLoader.useData();
  // P56 D192 이 동에 걸린 고시(gosi.json — 같은 로더·캐시). 동 코드는 인자 또는 카드 묶음(CardPurposeProvider)에서
  const ctxBjd = useContext(Ctx)?.bjd ?? null;
  const bjd = args.bjd ?? ctxBjd;
  const gosi = gangnamLoaders.gosi.useData(!!bjd);
  const plan = usePlanOutlook(args.point);
  const use = useAnalysisStore((s) => listingUse(s));
  // P56 그 목적의 "더 알려 주기" 답(문장만 고름 — 판정·요약 틀은 그대로)
  const answerRow = useAnalysisStore((s) => (args.purpose === 'unset' ? null : s.purposeAnswers[args.purpose]));
  const answers = useMemo(() => answerFactsOf(answerRow), [answerRow]);
  const view = useMemo(
    () =>
      purposeViewOf({
        purpose: args.purpose,
        result: args.result,
        prosCons: args.prosCons,
        facts: { areaRegs: areaRegsOf(regs.data), redevelopment: redevelopmentOf(plan), dongNotices: dongNoticesOf(gosi.data, bjd) },
        file: persona.data,
        use,
        prefLabel,
        answers,
      }),
    [args.purpose, args.result, args.prosCons, regs.data, plan, persona.data, use, gosi.data, bjd, answers],
  );
  return { view, ready: !!persona.data };
}

// ── 카드 안 목적 탭(D183) ──────────────────────────────

export type Squeeze = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const SQUEEZE_MAX: Squeeze = 7;

interface CardPurposeCtx {
  /** 지금 카드가 보여 주는 목적(unset = 탭을 고르지 않음) */
  tab: Purpose;
  setTab: (p: Purpose) => void;
  /** P56 단지 법정동 코드(동 단위 고시) */
  bjd?: string | null;
  /**
   * P56 D190 카드 글자 예산(200자)에 맞추려고 줄인 단계(CardTopSummary가 접힌 기본 상태를 재서 한 단계씩 올린다):
   * 0 그대로 · 1 "좋은 점·아쉬운 점" 머리 요약 숨김 · 2 맨 위 요약 2문장째 뺌(D190 ②)
   * · 3 "왜 이 색이에요?" 머리 요약 숨김(맨 위 요약이 같은 까닭을 말함) · 4 맨 위 요약을 틀 첫 문장만 · 5 "계획대로 되면" 머리 요약 숨김
   * · 6 '평형 정보' 머리 요약 숨김(P58 '공시지가 추이' 머리가 더해져 모자란 카드만, D216)
   * · 7 '가까운 역' 머리를 짧게 "대치역 · 약 5분(직선)"(P62 — 거리·"걸어서 … 직선 기준"은 펼친 곳에 그대로).
   * 3~6은 지시(①·②)로 모자란 카드에만 쓰는 이 저장소의 해석 — 200자 규칙 자체는 그대로.
   */
  squeeze?: Squeeze;
  setSqueeze?: (n: Squeeze) => void;
}
const Ctx = createContext<CardPurposeCtx | null>(null);

/** 단지 카드 하나에 하나(단지를 바꾸면 key로 새로 — 처음 값은 전체 목적) */
export function CardPurposeProvider({ children, bjd = null }: { children: ReactNode; bjd?: string | null }) {
  const global = useAnalysisStore((s) => s.purpose);
  const [tab, setTab] = useState<Purpose>(global);
  // 전체 목적이 바뀌면(칩·[이 목적으로 정하기]) 탭도 그 목적으로
  useEffect(() => setTab(global), [global]);
  const [squeeze, setSqueeze] = useState<Squeeze>(0);
  const value = useMemo(() => ({ tab, setTab, bjd, squeeze, setSqueeze }), [tab, bjd, squeeze]);
  return createElement(Ctx.Provider, { value }, children);
}

/** 카드 탭 목적. 묶음 밖(옛 흐름 등)이면 전체 목적, 바꾸기는 아무것도 하지 않음 */
export function useCardPurpose(): CardPurposeCtx {
  const global = useAnalysisStore((s) => s.purpose);
  const c = useContext(Ctx);
  return c ?? { tab: global, setTab: () => {}, squeeze: 0 };
}
