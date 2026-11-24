/**
 * P43 관심 단지 → 근처 중개사 → 대화 준비(대시보드 카드) 문구와 순수 함수 한 곳.
 * 자료·계산은 P14(즐겨찾기)·P18(brokersNear·callScript·callLog)의 것을 그대로 쓰고, 여기서는 화면에 맞춰 고르고 이어 붙이기만 한다.
 * 점수·평점·순위·추천을 만들지 않는다(정렬은 사실값: 담은 순·가나다·가까운 순). 쉬운 말·금지어 검사(wording.ts) 대상.
 */
import type { Favorite } from '../store/favorites';
import type { CallLog } from '../store/contacts';
import type { CallQuestion } from '../store/contacts';
import { sortNearBrokers, type BrokerLike, type NearBroker } from '../engine/brokersNear';
import { ASSET_RANGES, assetRangeLabel, type AssetRange } from './quickStart';
import { TEXT_BUDGET } from '../config/textBudget';

/** 왼쪽 탭 이름(코드 이름은 favorites 그대로) */
export const INTEREST_TAB_LABEL = '관심';

export const INTEREST_COPY = {
  empty1: '단지 카드의 ☆을 누르면 여기에 모여요.',
  empty2: '관심 단지마다 근처 중개사와 물어볼 것을 정리해 드려요.',
  tileTotal: '관심 단지',
  /** P46 D117: 초록 + 파랑(대출을 더하면 맞는 단지 포함), 아래 작은 글 "대출 포함 m" */
  tileMatch: '조건에 맞아요',
  tileMatchLoan: (n: number) => `대출 포함 ${n}`,
  sortGroup: '관심 단지 정렬',
  listLabel: '관심 단지 목록',
  menu: (name: string) => `${name} 메뉴`,
  remove: '관심에서 빼기',
  removed: '관심에서 뺐어요',
  undo: '되돌리기',
  missing: '자료에서 찾을 수 없어요',
  missingRemove: '빼기',
  parcels: (n: number) => `필지 ${n}곳은 단지가 아니라 이 목록에 없어요`,
  noLocation: '위치 없음',
  more: (n: number) => `${n}곳 더 보기`,
  fold: '접기',
  onlyLayer: '관심 단지만 보기',
  onlyLayerHelp: '켜면 지도에 관심 단지 핀만 보여요',
} as const;

/** 흐름 카드 단계(잠그지 않음 — 앞 단계를 건너뛰어도 뒤 카드를 열 수 있다) */
export const FLOW_STEPS = ['단지 확인', '근처 중개사', '대화 준비'] as const;
export const flowStepMark = (i: number): string => `${i + 1}/${FLOW_STEPS.length}`;

export const FLOW_COPY = {
  planned: '계획된 사업',
  plannedInside: (name: string) => `${name} 구역 안이에요`,
  plannedOpen: '사업 카드 보기',
  more: '더 보기',
  moreSummary: '시세·건물·교육·위치',
} as const;

export const AGENTS_COPY = {
  head: (n: number, inComplex: number) => (inComplex > 0 ? `단지 안·같은 동 중개사무소 ${n}곳(단지 안 ${inComplex}곳)` : `같은 동 중개사무소 ${n}곳`),
  basis: '단지 안이나 같은 법정동에 등록된 곳이에요. 거리는 직선거리예요.',
  sort: '가까운 순(직선거리, 거리 모르면 뒤)',
  none: '같은 동에 등록된 중개사무소가 자료에 없어요.',
  noData: '중개사무소 자료를 불러오지 못했어요.',
  loading: '중개사무소 자료를 불러오는 중',
  dist: (m: number) => `${m.toLocaleString('ko-KR')}m`,
  noDist: '거리 모름',
  noAddress: '주소 정보 없음',
  call: '전화',
  copy: '복사',
  copied: '복사했어요',
  more: (n: number) => `${n}곳 더 보기`,
  note: '등록 정보 기준이에요. 실제 영업 여부는 연락해서 확인해 주세요.',
  mapDots: '이 카드를 펼친 동안 지도에 회색 점으로 보여요.',
  summary: (n: number) => `${n}곳`,
} as const;

export const TALK_COPY = {
  questions: '물어볼 것',
  askedLabel: (q: string) => `${q} 물어봤음`,
  askedCount: (n: number, all: number) => `물어봤음 ${n}/${all}`,
  askedShort: (n: number) => `물어봤음 ${n}`,
  more: (n: number) => `${n}개 더 보기`,
  fold: '접기',
  mine: '내 조건 요약',
  mustLabel: '꼭 원하는 선호',
  moneyToggle: '내 예산 범위 넣기',
  moneyHelp: '켜면 보유 자산을 구간으로만 보여 줘요. 중개사에게 보여 줄 수 있는 화면이라 기본은 꺼 두었어요.',
  moneyLabel: '예산 범위',
  moneyNone: '보유 자산을 넣지 않아 구간이 없어요',
  loanLine: '대출을 함께 쓸 계획',
  loanLabel: '대출',
  script: '통화 대본',
  scriptSummary: '인사부터 끝인사까지',
  copy: '복사',
  copyAll: '전체 복사',
  copied: '복사했어요',
  copyFailed: '복사하지 못했어요',
  logs: '대화 기록',
  logsNone: '아직 남긴 기록이 없어요',
  logsAdd: '기록 남기기',
  nextContact: (d: string) => `다음 연락 ${d}`,
  note: '정해진 틀로 만든 글이에요. 판단은 직접 해 주세요.',
  summary: (asked: number, all: number) => `${asked}/${all}개 물어봄`,
} as const;

// ── 관심 탭 ─────────────────────────────────────────────

export type InterestSort = 'added' | 'name';
export const INTEREST_SORT_LABEL: Record<InterestSort, string> = { added: '담은 순', name: '가나다' };

export interface InterestRowInput {
  fav: Favorite;
  name: string | null;
}

/** 담은 순(added_at 오래된 것부터, 같으면 order) | 가나다(이름, 없는 이름은 뒤). 점수·순위 없음 */
export function sortInterest<T extends InterestRowInput>(rows: readonly T[], sort: InterestSort): T[] {
  const out = [...rows];
  if (sort === 'name')
    out.sort((a, b) => {
      if (a.name === null && b.name === null) return a.fav.order - b.fav.order;
      if (a.name === null) return 1;
      if (b.name === null) return -1;
      return a.name.localeCompare(b.name, 'ko') || a.fav.order - b.fav.order;
    });
  else out.sort((a, b) => (a.fav.added_at || '').localeCompare(b.fav.added_at || '') || a.fav.order - b.fav.order);
  return out;
}

/** MM-DD(서울 날짜 문자열 'YYYY-MM-DD'에서) */
export const monthDay = (iso: string): string => (/^\d{4}-(\d{2})-(\d{2})/.exec(iso) ? `${iso.slice(5, 7)}-${iso.slice(8, 10)}` : iso);

/**
 * 관심 목록 한 줄 요약(사실만): 대화 기록이 있으면 "대화 기록 n건 · MM-DD(마지막)", 물어본 것이 있으면 "물어본 것 n개", 아니면 "중개사 n곳"(자료가 있을 때).
 */
export function interestRowLine(args: { logs: readonly Pick<CallLog, 'callDate'>[]; asked: number; agents: number | null }): string | null {
  if (args.logs.length) {
    const last = [...args.logs].map((l) => l.callDate).sort().pop() ?? '';
    return `대화 기록 ${args.logs.length}건 · ${monthDay(last)}`;
  }
  if (args.asked > 0) return `물어본 것 ${args.asked}개`;
  if (args.agents !== null) return `중개사 ${args.agents}곳`;
  return null;
}

// ── 근처 중개사 ──────────────────────────────────────────

/** 기본 "가까운 순"(같은 거리는 이름순, 거리 모르는 곳은 뒤) — engine/brokersNear sortNearBrokers('distance') 그대로 */
export function agentsByDistance<B extends BrokerLike>(items: readonly NearBroker<B>[]): NearBroker<B>[] {
  return sortNearBrokers(items, 'distance');
}

export const AGENTS_PAGE = TEXT_BUDGET.itemsMax;

/** [복사] 글: 이름 · 주소 · 전화(있는 것만, 원문 그대로) */
export function agentCopyText(b: { name: string; address: string; phone: string | null }): string {
  return [b.name, b.address || null, b.phone || null].filter(Boolean).join('\n');
}

// ── 대화 준비 ────────────────────────────────────────────

/** 보유 자산(만 원) → 질문 구간(lib/quickStart ASSET_RANGES, 이미 있는 config 값). 가장 아래 구간보다 적거나 값이 없으면 null */
export function assetRangeOf(man: number | null | undefined): AssetRange | null {
  if (man === null || man === undefined || !Number.isFinite(man) || man <= 0) return null;
  return ASSET_RANGES.find((r) => man >= r.lowMan && (r.highMan === null || man < r.highMan)) ?? null;
}
export function assetRangeText(man: number | null | undefined): string | null {
  const r = assetRangeOf(man);
  return r ? assetRangeLabel(r) : null;
}

/** 물어봤음 체크: 지금 질문 목록 중 체크한 id만 센다(목록 밖 id는 세지 않음) */
export function askedIn(questions: readonly Pick<CallQuestion, 'id'>[], asked: readonly string[]): number {
  const s = new Set(asked);
  return questions.filter((q) => s.has(q.id)).length;
}

export interface SummaryLine {
  label: string;
  value: string;
}

/** [전체 복사] 글: 단지 이름 → 물어볼 것(번호) → 내 조건 요약 → 통화 대본. 쉬운 글, 돈 정보는 summary에 넣은 것만 */
export function talkCopyText(args: {
  placeName: string;
  questions: readonly Pick<CallQuestion, 'text'>[];
  summary: readonly SummaryLine[];
  script: readonly string[];
}): string {
  const out: string[] = [args.placeName, '', `[${TALK_COPY.questions}]`];
  args.questions.forEach((q, i) => out.push(`${i + 1}. ${q.text}`));
  out.push('', `[${TALK_COPY.mine}]`);
  for (const s of args.summary) out.push(`${s.label}: ${s.value}`);
  out.push('', `[${TALK_COPY.script}]`, ...args.script);
  return out.join('\n');
}
