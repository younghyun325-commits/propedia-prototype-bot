/**
 * P49 D-1 "내 AI에게 물어보기" 복사 글(D139). 순수 함수 — 사이트는 판단하지 않고, 사용자의 AI가 MCP get_complex 사실을 받아 대화에서 판단한다.
 * **돈 값(예산·소득·대출)을 넣지 않는다**(원칙 1): 조건 요약은 활용 방식·집 종류·평형대·관심 동·선호('꼭'/'있으면 좋음')·역 기준만,
 * 사실 줄은 좋은 점·아쉬운 점 중 돈과 무관한 줄(prosConsRules moneyFree)만. 600자 안(넘으면 사실 줄 → 링크 순으로 뺀다).
 */
import type { ConditionProfile } from '../engine/conditions/types';
import { bandLabel, fitBandsOf, selectedPrefs } from '../engine/fit';
import { USE_MODE_LABEL } from '../lib/depositNotes';
import { ASK_AI_COPY as C } from '../lib/prosConsCopy';
import { STATION_PREF_ID } from '../config/station';
import { dongNameOf } from './dongNames';
import type { ProsConsLine } from './prosConsRules';
import type { Purpose } from './purpose';
import { purposeAskLine } from '../lib/purposeCopy';
import { askAiRulesLine } from '../lib/purposeViewCopy';
import { answerCopyParts, type AnswerFacts } from './purposeAnswers';

/** P56 3-3 "내 답: 집 1채, 직접 살 계획 없음" */
export const ANSWERS_LEAD = '내 답: ';

/** P54 5-2 복사 글의 규칙 이름 상한 */
const ASK_AI_MAX_RULES = 3;

export const ASK_AI_MAX = 600;
const TYPE_TEXT = { apartment: '아파트', officetel: '오피스텔' } as const;

const val = <T>(p: ConditionProfile, k: string): T | null => (p.fields[k]?.value ?? null) as T | null;

/** 내 조건 요약(돈 없음). 역 기준은 '역 가까움'을 골랐을 때만 */
export function aiConditionSummary(p: ConditionProfile, stationM: number | null | undefined): string {
  const parts: string[] = [];
  const use = val<keyof typeof USE_MODE_LABEL>(p, 'listing.use') ?? 'live';
  parts.push(USE_MODE_LABEL[use] ?? USE_MODE_LABEL.live);
  const sets = fitBandsOf(p);
  parts.push(sets.map((s) => `${TYPE_TEXT[s.type]}${s.bands.length ? ` ${s.bands.map(bandLabel).join('·')}` : ''}`).join(', '));
  const dongs = (val<string[]>(p, 'conditions.dongs') ?? []).map((c) => dongNameOf(c) ?? c);
  parts.push(dongs.length ? `관심 동 ${dongs.join('·')}` : '관심 동 강남구 전체');
  const prefs = selectedPrefs(p);
  const must = prefs.filter((x) => x.level === 'must').map((x) => x.label);
  const nice = prefs.filter((x) => x.level === 'nice').map((x) => x.label);
  if (must.length) parts.push(`${C.must}: ${must.join(', ')}`);
  if (nice.length) parts.push(`${C.nice}: ${nice.join(', ')}`);
  if (prefs.some((x) => x.id === STATION_PREF_ID) && typeof stationM === 'number') parts.push(C.stationM(stationM));
  return parts.join(' · ');
}

export interface AskAiInput {
  name: string;
  dong: string;
  id: string;
  conditions: string;
  /** 좋은 점·아쉬운 점(돈과 무관한 줄만 넘긴다 — 여기서도 한 번 더 거른다) */
  facts: readonly Pick<ProsConsLine, 'text' | 'money' | 'must'>[];
  /** 조건 링크(돈 칸은 이미 빠짐). 없으면 넣지 않음 */
  link?: string | null;
  /** P53 3-3 목적(unset·없음이면 줄 없음). 조건 줄 바로 아래 "내 목적: …" */
  purpose?: Purpose | null;
  /** P54 5-2 그 목적에서 먼저 볼 규칙 이름(최대 3개, 목적 줄이 있을 때만 "이 목적에서 먼저 볼 규칙: …") */
  purposeRules?: readonly string[] | null;
  /**
   * P56 D195 그 목적의 "더 알려 주기" 범주 답(답한 것만). 연·월은 넣지 않고 "지금 집 산 시점: 입력함"으로만(answerFactsOf가 'entered'로 바꿈).
   * 목적 줄이 있을 때만 "내 답: …" 한 줄
   */
  answers?: AnswerFacts | null;
}

/** 복사 글(600자 안). 사실 줄은 3~5줄 */
export function askAiText(x: AskAiInput): string {
  const facts = x.facts.filter((f) => !f.money).slice(0, 5).map((f) => `- ${f.text}${f.must ? ' (꼭)' : ''}`);
  const purposeLine = x.purpose ? purposeAskLine(x.purpose) : null;
  const rules = (x.purposeRules ?? []).slice(0, ASK_AI_MAX_RULES);
  const rulesLine = purposeLine && rules.length ? askAiRulesLine(rules) : null;
  const answerParts = purposeLine && x.answers ? answerCopyParts(x.answers) : [];
  const answersLine = answerParts.length ? `${ANSWERS_LEAD}${answerParts.join(', ')}` : null;
  const build = (fs: string[], link: string | null | undefined) =>
    [
      C.head(x.name, x.dong, x.id),
      `${C.conditions}${x.conditions}`,
      ...(purposeLine ? [purposeLine] : []),
      ...(answersLine ? [answersLine] : []),
      ...(rulesLine ? [rulesLine] : []),
      C.ask,
      ...(fs.length ? [C.factsLead, ...fs] : []),
      ...(link ? [`${C.linkLead}${link}`] : []),
    ].join('\n');
  // 넘치면: 링크를 둔 채 사실 줄을 3줄까지 줄여 보고 → 링크를 빼고 다시(사실 줄 5줄부터) → 그래도 넘치면 사실 줄을 더 줄인다
  for (const link of [x.link, null])
    for (let n = facts.length; n >= Math.min(3, facts.length); n--) {
      const out = build(facts.slice(0, n), link);
      if (out.length <= ASK_AI_MAX) return out;
    }
  for (let n = Math.min(3, facts.length) - 1; n >= 0; n--) {
    const out = build(facts.slice(0, n), null);
    if (out.length <= ASK_AI_MAX) return out;
  }
  return build([], null).slice(0, ASK_AI_MAX);
}
