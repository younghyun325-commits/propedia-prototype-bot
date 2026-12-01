/**
 * A12a K 확인 리포트 문구(한 곳). 판단·약속 문구 금지('보장'·'확실'·'틀림없'·추천·순위). 대표자명 없음. 전화번호는 보이지 않음(사용자·사무소 동의 전).
 * 사무소 답은 "통화 당시 이렇게 답했어요"로만 적는다.
 */
import type { VerifyLevel } from '../../engine/verification/level';
import type { CallOutcome } from '../../engine/calls/resultSchema';
import { withJosa } from '../../lib/josa';
import { REPORT_LIST_EMPTY } from '../copy';

export const REPORT_COPY = {
  requestedAt: (d: string) => `요청 ${d}`,
  items: (n: number) => `단지 ${n}곳`,
  brokers: (n: number) => `확인한 사무소 ${n}곳`,
  levelText: {
    L0: '확인된 매물이 없어요',
    L1: '1곳이 있다고 답했어요',
    L2: '2곳 이상이 같은 평형·비슷한 가격으로 있다고 답했어요',
    L3: '2곳 이상이 있다고 답했고 방문 일정도 받았어요',
  } satisfies Record<VerifyLevel, string>,
  levelZeroAnswers: '응답한 사무소가 없어요',
  levelIcon: { L0: '○', L1: '◔', L2: '◑', L3: '●' } satisfies Record<VerifyLevel, string>,
  noneNow: (at: string) => `현재 확인된 매물 없음(${at} 기준)`,
  mixed: '사무소마다 답이 달라요(있다·없다가 섞임)',
  priceGap: '사무소마다 호가가 10% 넘게 달라요',
  stale: '마지막 답이 3일(72시간) 전이에요. 지금은 바뀌었을 수 있어요',
  belowNote: '호가가 추정 범위 아래쪽보다 15% 넘게 낮아요. 조건(층·향·상태·세입자)을 다시 확인해 보세요',
  responses: '사무소 답',
  bar: '호가와 추정 범위',
  barNoAsking: '호가를 받지 못해 비교하지 않았어요',
  barNoEstimate: '추정 범위가 없어 비교하지 않았어요',
  barLabel: (est: string, ask: string) => `추정 범위 ${est}, 호가 ${ask}`,
  next: '다음에 할 일',
  nextCall: '직접 전화하기(연락처 전달에 동의하면 열려요)',
  nextVisit: '방문 메모 남기기',
  nextCondition: '조건 확인하기(호가가 낮은 까닭)',
  nextRecheck: '2주 뒤 다시 확인',
  preparing: '준비 중',
  refund: '응답한 사무소가 없어 크레딧을 돌려드려요',
  footer: '이 리포트는 중개사무소의 통화 당시 답변을 정리한 것이에요. 실제 매물·가격은 바뀔 수 있어요.',
  print: '인쇄하기',
  notFound: REPORT_LIST_EMPTY,
  // A12b 서버 리포트
  itemChecking: '확인 중이에요',
  itemRefunded: '답을 받지 못해 환불됐어요',
  serverCounts: (answered: number, yes: number) => `답한 사무소 ${answered}곳 · 매물이 있다고 한 곳 ${yes}곳`,
  notPaid: '결제 후에 볼 수 있어요',
  missing: '찾을 수 없어요',
  linkFromRequest: '리포트 보기',
} as const;

const SAID: Record<'yes' | 'no' | 'unknown', string> = { yes: '있다', no: '없다', unknown: '모르겠다' };
const MISS: Record<Exclude<CallOutcome, 'answered'>, string> = {
  no_answer: '전화를 받지 않았어요',
  busy: '통화 중이었어요',
  refused: '답하지 않겠다고 했어요',
  wrong_number: '번호가 맞지 않았어요',
  opt_out: '연락을 원하지 않았어요',
  callback: '다시 연락하기로 했어요',
};

/** '2026-12-02T14:05:00+09:00' → '12월 2일 14시' (서울 시각 글자 그대로 읽음) */
export function whenText(iso: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})T(\d{2})/.exec(iso);
  return m ? `${Number(m[1])}월 ${Number(m[2])}일 ${Number(m[3])}시` : iso;
}

export function responseLead(name: string, iso: string, outcome: CallOutcome, listing: 'yes' | 'no' | 'unknown'): string {
  if (outcome !== 'answered') return `${withJosa(name, '은/는')} ${whenText(iso)}에 ${MISS[outcome]}`;
  return `${withJosa(name, '이/가')} ${whenText(iso)}에 '${SAID[listing]}'고 답했어요`;
}

/** 원 → '15.5억'(0.1억 단위로 맞으면) 또는 '15억 2,300만 원'(그 밖) */
export function eokText(won: number): string {
  if (won % 10_000_000 === 0) return `${won / 100_000_000}억`;
  const man = Math.round(won / 10_000);
  const eok = Math.floor(man / 10_000);
  const rest = man % 10_000;
  return `${eok ? `${eok}억 ` : ''}${rest ? `${rest.toLocaleString('ko-KR')}만` : ''} 원`.trim();
}

export function askingText(min: number | null, max: number | null): string | null {
  if (min === null || max === null) return null;
  return min === max ? eokText(min) : `${eokText(min)}~${eokText(max)}`;
}

export const FLOOR_TEXT: Record<'low' | 'mid' | 'high', string> = { low: '저층', mid: '중층', high: '고층' };

export function moveInText(v: string | null, nowYear: number): string | null {
  if (!v) return null;
  if (v === 'now') return '바로 입주';
  const [y, mo] = v.split('-').map(Number) as [number, number];
  return y === nowYear ? `${mo}월부터 입주` : `${y}년 ${mo}월부터 입주`;
}
