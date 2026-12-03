/**
 * A02-2 새 흐름 화면 문구 한 곳(질문 7개·가져오기·조건 프로필·'내 조건' 칩). 점수·순위·추천 말을 쓰지 않는다(CLAUDE.md 0-2, tests/pivot/intake-screens).
 * 칸 값 → 글은 여기서만 만든다(화면마다 따로 쓰지 않음).
 */
import {
  BAND_LABEL,
  bandById,
  bandGroupOf,
  bandLabel,
  hubById,
  type Commute,
  type Household,
  type IntakeHomes,
  type IntakeKey,
  type IntakeUse,
  type KidsAge,
  type MoveInChoice,
} from '../../domain/intakeProfile';
import type { Source } from '../../domain/conditionSources';
import { preferenceLabel } from '../../config/preferences';

export const MONEY_NOTE = '구간으로만 받아요. 정확한 금액은 저장하지 않아요';

export const USE_TEXT: Record<IntakeUse, string> = { live: '바로 살아요', later: '나중에 들어가요', rent: '세를 줄 거예요' };
export const HOMES_TEXT: Record<IntakeHomes, string> = { none: '없어요', one_sell: '1채, 팔 거예요', one_keep: '1채, 계속 가져요', two_plus: '2채 이상' };
export const HOUSEHOLD_TEXT: Record<Household['kind'], string> = { single: '1인', couple: '부부', couple_kids: '부부+자녀', other: '기타' };
export const KIDS_AGE_TEXT: Record<KidsAge, string> = { infant: '미취학', elementary: '초등학생', middle_high: '중·고등학생', adult: '성인' };
export const MOVE_IN_TEXT: Record<MoveInChoice, string> = { '3m': '3개월 안', '6m': '6개월 안', '1y': '1년 안', '2y': '2년 안', any: '상관없어요' };
export const ASSET_TEXT: Record<string, string> = { apartment: '아파트', officetel: '오피스텔' };

export const QUESTIONS_COPY = {
  progress: (n: number, total: number) => `${n}/${total}`,
  back: '뒤로',
  skip: '건너뛰기',
  next: '다음',
  finish: '다 했어요',
  skipNote: '건너뛴 질문은 비워 둬요. 나중에 조건 화면에서 넣을 수 있어요.',
  q1: '사서 직접 살 건가요?',
  q2: '집 사는 데 쓸 수 있는 현금은요?',
  q3: '대출을 쓸 생각인가요?',
  q3Income: '세전 연소득은요?',
  q4: '지금 집이 있나요?',
  q4Sell: '팔 집에서 들어올 돈은요?',
  q5: '주로 어디로 다니세요?',
  q5Minutes: '얼마나 걸려도 괜찮아요?',
  q5Any: '상관없어요',
  q5Draft: '목적지 목록은 아직 정해지는 중이에요.',
  // 지시서 문장 "누구와 사세요?"는 금지어 '사세요'(lib/wording)에 걸려 바꿈
  q6: '누구와 함께 살아요?',
  q6Kids: '자녀는 몇 명이에요?',
  q6KidsAge: '첫째 나이대는요?',
  q7: '언제까지 들어가고 싶으세요?',
  yes: '예',
  no: '아니오',
  minutes: (m: number) => `${m}분`,
  kids: (n: number) => (n >= 3 ? '3명 이상' : `${n}명`),
  timing: (sec: number) => `걸린 시간 ${Math.floor(sec / 60)}분 ${sec % 60}초(이 기기에만 기록)`,
} as const;

export const IMPORT_COPY = {
  lead: '쓰던 AI가 기억하는 내 정보로 조건을 채워요. 이 화면은 AI를 부르지 않아요.',
  step1: '1. 아래 질문을 복사해 내 AI에 붙여 넣으세요',
  anyAi: 'ChatGPT·Claude·Gemini 어디든 붙여 넣으세요',
  copy: '질문 복사',
  copied: '복사했어요',
  copyFailed: '복사하지 못했어요. 아래 글을 직접 골라 복사해 주세요.',
  step2: '2. AI 답을 통째로 붙여 넣으세요',
  pasteLabel: 'AI 답',
  read: '읽기',
  step3: '3. 읽은 값을 확인해 주세요',
  allOk: '모두 맞아요',
  ok: '맞아요',
  fix: '고칠게요',
  confirmed: '확인했어요',
  aiBadge: 'AI 기억',
  needsCheck: '구간과 꼭 맞지 않아 가까운 구간으로 넣었어요. 확인해 주세요.',
  readCount: (n: number) => `${n}개를 읽었어요. 맞으면 [맞아요]를 눌러 주세요.`,
  noValues: '읽은 값이 없어요.',
  otherWays: '다른 방법',
  otherWaysLead: '조건 링크는 위 칸에 붙여 넣어도 읽어요. 6자리 연결 코드는 기존 투자 지도의 내 AI 연결에서 받아요. 받은 값은 위 확인 목록에 함께 보여요.',
  otherWaysOpen: '내 AI 연결 열기',
  goProfile: '조건 보러 가기',
  local: '붙여 넣은 글은 저장하지 않고 이 기기 안에서만 읽어요.',
} as const;

export const PROFILE_COPY = {
  lead: '값마다 어디서 왔는지와 확인했는지 보여요.',
  confirm: '확인',
  edit: '수정',
  done: '확인됨',
  notConfirmed: '확인 전',
  empty: '비어 있어요',
  save: '저장',
  cancel: '그만두기',
  maxPriceTitle: '살 수 있는 최대 금액',
  maxPrice: (lo: string, hi: string) => (lo === hi ? `약 ${lo}` : `약 ${lo}~${hi}`),
  maxPriceUnverified: '규칙 원문 확인 전이라 달라질 수 있어요',
  maxPriceBadge: '확인 전',
  maxPriceTrace: '어떻게 계산했나요?',
  maxPriceLoading: '규칙을 불러오는 중이에요',
  maxPriceEdge: (side: '아래쪽' | '위쪽', cash: string, income: string | null) => `${side} 끝: 현금 ${cash}${income ? ` · 연소득 ${income}` : ''}`,
  mustTitle: '꼭 필요한 조건',
  mustLead: '기존 조건 칩에서 골라요.',
  footerNote: '확인 안 된 값은 리스트에서 거르는 데 쓰지 않아요',
  toList: '리스트 보기',
  listSoon: '준비 중',
  toPro: '기존 투자 지도에서 보기',
  historyTitle: '이전 조건으로 되돌리기',
  historyEmpty: '아직 바뀐 기록이 없어요',
  historyRevert: '이 조건으로',
  historyItem: (at: string, n: number) => `${at} · 칸 ${n}개`,
  start: '질문 7개로 채우기',
  importLink: '내 AI 기억 가져오기',
  emptyAll: '아직 조건이 없어요.',
  basisPrefix: '근거',
} as const;

/** 출처 5종 → 화면 배지 4종(docs/pivot/PROFILE_MAP.md 2절) */
export const SOURCE_BADGE4: Record<Source, string> = { user: '직접 입력', said: '직접 입력', llm: 'AI 기억', derived: '추론', default: '기본값' };

export const FIELD_LABEL: Record<IntakeKey, string> = {
  use: '활용',
  cash_band: '쓸 수 있는 현금',
  loan: '대출',
  income_band: '세전 연소득',
  homes: '지금 집',
  sell_band: '팔 집에서 들어올 돈',
  commute: '통근',
  household: '가구',
  move_in_by: '입주 시기',
  property_types: '매물 유형',
  area_m2: '전용면적',
  must: '꼭 필요한 조건',
  commute_cutoff_min: '통근 빼는 기준',
  call_question_order: '통화 때 먼저 물을 것',
  reg_exclude: '빼고 볼 곳',
};

const fmtM2 = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const CALL_Q: Record<string, string> = { tenant: '세입자', move_in: '입주일' };

/** 칸 값 → 화면 글 */
export function valueText(k: IntakeKey, v: unknown): string {
  const g = bandGroupOf(k);
  if (g) {
    const b = bandById(g, String(v));
    return b ? bandLabel(b) : '';
  }
  switch (k) {
    case 'use':
      return USE_TEXT[v as IntakeUse] ?? '';
    case 'loan':
      return v ? '쓸 생각이에요' : '안 써요';
    case 'homes':
      return HOMES_TEXT[v as IntakeHomes] ?? '';
    case 'commute': {
      const c = v as Commute;
      if ('any' in c) return QUESTIONS_COPY.q5Any;
      const h = hubById(c.hubId);
      return h ? `${h.name} ${c.minutes}분` : `${c.minutes}분`;
    }
    case 'household': {
      const h = v as Household;
      if (h.kind !== 'couple_kids') return HOUSEHOLD_TEXT[h.kind];
      return `${HOUSEHOLD_TEXT.couple_kids} ${QUESTIONS_COPY.kids(h.kids ?? 1)}${h.kidsAge ? ` · ${KIDS_AGE_TEXT[h.kidsAge]}` : ''}`;
    }
    case 'move_in_by': {
      const s = String(v);
      if (s === 'any') return MOVE_IN_TEXT.any;
      const m = /^(\d{4})-(\d{2})/.exec(s);
      return m ? `${m[1]}년 ${Number(m[2])}월까지` : s;
    }
    case 'property_types':
      return (v as string[]).map((x) => ASSET_TEXT[x] ?? x).join('·');
    case 'area_m2': {
      const a = v as { min: number; max: number | null };
      if (a.max === null) return `${fmtM2(a.min)}㎡ 이상`;
      return a.min === 0 ? `${fmtM2(a.max)}㎡ 미만` : `${fmtM2(a.min)}~${fmtM2(a.max)}㎡`;
    }
    case 'must':
      return (v as string[]).map(preferenceLabel).join(', ');
    case 'commute_cutoff_min':
      return `${v as number}분 넘게 걸리는 곳은 빼고 봐요`;
    case 'call_question_order':
      return (v as string[]).map((q) => CALL_Q[q] ?? q).join(' → ');
    case 'reg_exclude':
      return '토지거래허가구역 아파트';
    default:
      return '';
  }
}

/** 질문 7개 걸린 시간(초, 이 기기에만 기록한 시작·끝) */
export const timingSecOf = (start: string, end: string): number => Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 1000));

export const isMoneyKey =(k: IntakeKey) => bandGroupOf(k) !== null;
export const bandGroupLabel = (k: IntakeKey) => {
  const g = bandGroupOf(k);
  return g ? BAND_LABEL[g] : '';
};
