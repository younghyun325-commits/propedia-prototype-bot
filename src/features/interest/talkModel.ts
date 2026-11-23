/**
 * P43 D-3 대화 준비 카드 계산(순수). 새 규칙을 만들지 않는다:
 * - 물어볼 것 = lib/callScript defaultQuestions(P18 규칙 그대로)
 * - 통화 대본 = lib/callScript buildCallScript(P18·P19 틀 그대로, 사무소 이름 없이 "안녕하세요.")
 * - 내 조건 요약 = 조건 항목 한 파일(domain/conditionForm)의 이름 + 칩과 같은 값 글(lib/conditionChips fieldValueText)
 * - 돈 정보는 기본으로 넣지 않는다. moneyOn일 때만 보유 자산(합계)을 질문 3개 구간(lib/quickStart ASSET_RANGES)으로, 대출은 "함께 쓸 계획" 한 줄만(금액 없음).
 */
import type { ConditionProfile } from '../../engine/conditions/types';
import { conditionLabel } from '../../domain/conditionForm';
import { fieldValueText } from '../../lib/conditionChips';
import { dongNameOf } from '../../domain/dongNames';
import { buildCallScript, defaultQuestions, type ScriptContext } from '../../lib/callScript';
import { DEFAULT_SPEAK, type CallQuestion } from '../../store/contacts';
import type { UseKind } from '../../store/analysis';
import { TALK_COPY, assetRangeText, talkCopyText, type SummaryLine } from '../../lib/interestCopy';

/** 내 조건 요약에 넣는 항목(D-3: 활용 방식·집 종류·평형대·관심 동·꼭 원하는 선호) */
export const TALK_SUMMARY_KEYS = ['listing.use', 'listing.assetTypes', 'regions.band', 'regions.officetelBand', 'conditions.dongs'] as const;

type PrefValue = { selected?: boolean; level?: 'must' | 'nice' };

export function talkSummary(profile: ConditionProfile, opts: { moneyOn: boolean; loanPlanned: boolean }): SummaryLine[] {
  const dong = (c: string) => dongNameOf(c) ?? c;
  const types = (profile.fields['listing.assetTypes']?.value as string[] | null | undefined) ?? ['apartment'];
  const out: SummaryLine[] = [];
  for (const k of TALK_SUMMARY_KEYS) {
    if (k === 'regions.band' && !types.includes('apartment')) continue;
    if (k === 'regions.officetelBand' && !types.includes('officetel')) continue;
    const f = profile.fields[k];
    // 관심 동이 비면 강남구 전체(칩과 같은 글 — conditionForm llmHint "비우면 강남구 전체")
    const value = k === 'conditions.dongs' && (f?.value === null || f?.value === undefined) ? [] : (f?.value ?? null);
    out.push({ label: conditionLabel(k), value: fieldValueText(k, value, dong, { na: f?.na }) });
  }
  const must = Object.entries(profile.fields)
    .filter(([k, f]) => k.startsWith('pref.') && (f?.value as PrefValue | null)?.selected && (f?.value as PrefValue).level !== 'nice')
    .map(([k]) => conditionLabel(k));
  out.push({ label: TALK_COPY.mustLabel, value: must.length ? must.join('·') : '없음' });
  if (opts.moneyOn) {
    const assets = profile.fields['funding.totalAssetsMan']?.value as number | null | undefined;
    out.push({ label: TALK_COPY.moneyLabel, value: assetRangeText(assets) ?? TALK_COPY.moneyNone });
    if (opts.loanPlanned) out.push({ label: TALK_COPY.loanLabel, value: TALK_COPY.loanLine });
  }
  return out;
}

export interface TalkInput {
  placeName: string;
  bandLabel: string | null;
  assetType: 'apartment' | 'officetel';
  use: UseKind;
  hasProject: boolean;
  profile: ConditionProfile;
  moneyOn: boolean;
  loanPlanned: boolean;
}

export function talkModel(t: TalkInput): {
  questions: CallQuestion[];
  summary: SummaryLine[];
  script: string[];
  copyAll: string;
} {
  const questions = defaultQuestions({ use: t.use, hasProject: t.hasProject, assetType: t.assetType });
  const summary = talkSummary(t.profile, { moneyOn: t.moneyOn, loanPlanned: t.loanPlanned });
  const range = t.moneyOn ? assetRangeText(t.profile.fields['funding.totalAssetsMan']?.value as number | null | undefined) : null;
  const ctx: ScriptContext = {
    brokerName: '',
    placeName: t.placeName,
    bandLabel: t.bandLabel,
    assetType: t.assetType,
    use: t.use,
    moveInWhen: '',
    budgetText: range ?? '',
    hasLoan: t.moneyOn && t.loanPlanned,
    incomeMan: null,
    assetsMan: null,
    loanProductText: null,
    depositMan: null,
    hasProject: t.hasProject,
  };
  // 돈 정보(예산·대출)는 켰을 때만. 소득·자산 금액·대출 상품·보증금은 늘 끔(P18 기본값과 같음)
  const toggles = { ...DEFAULT_SPEAK, moveIn: false, budget: t.moneyOn && !!range, loan: t.moneyOn && t.loanPlanned };
  const script = buildCallScript(ctx, toggles, questions).map((l) => l.text);
  return { questions, summary, script, copyAll: talkCopyText({ placeName: t.placeName, questions, summary, script }) };
}
