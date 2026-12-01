/**
 * A09a-1 D 확인 요청 "말할 것 / 말하지 않을 것" 스위치.
 * 기존 S16 말하기 스위치를 다시 쓴다: 스위치 키는 store/contacts `SPEAK_KEYS`(돈 정보 넣기 4개 = income·assets·loanProducts·deposit는
 * S16 `DEFAULT_SPEAK`에서 기본 끔인 그 4개)이고, 대본 문장은 lib/callScript `speakable`(말하기용 바꾸기)을 거친다.
 * 새로 더한 것은 '주택 수 구간' 하나(S16에 없던 칸, 기본 끔). 잠긴 4개는 켤 수 없고 대본에 들어가지 않는다.
 * 확인 안 된 프로필 값은 켜도 대본에 넣지 않는다(D278). 금액은 1억 단위 내림 구간만(원값 없음 — D276).
 */
import { DEFAULT_SPEAK, type SpeakKey } from '../../store/contacts';
import { speakable } from '../../lib/callScript';
import type { IntakeHomes, IntakeUse } from '../../domain/intakeStored';
import type { ConfirmedProfile } from './questions';

export const TOGGLE_IDS = ['budget', 'move_in', 'use', 'homes', 'income', 'assets', 'loan_product', 'deposit'] as const;
export type ToggleId = (typeof TOGGLE_IDS)[number];

export interface ToggleDef {
  id: ToggleId;
  label: string;
  /** 기존 S16 말하기 키(없으면 null — 주택 수 구간) */
  speakKey: SpeakKey | null;
  defaultOn: boolean;
  locked: boolean;
}

export const TOGGLES: readonly ToggleDef[] = [
  { id: 'budget', label: '예산 구간(1억 단위)', speakKey: 'budget', defaultOn: false, locked: false },
  { id: 'move_in', label: '입주 시기', speakKey: 'moveIn', defaultOn: true, locked: false },
  { id: 'use', label: '실거주 여부', speakKey: 'use', defaultOn: true, locked: false },
  { id: 'homes', label: '주택 수 구간', speakKey: null, defaultOn: false, locked: false },
  { id: 'income', label: '소득', speakKey: 'income', defaultOn: false, locked: true },
  { id: 'assets', label: '자산(현금 원래 금액)', speakKey: 'assets', defaultOn: false, locked: true },
  { id: 'loan_product', label: '대출 상품', speakKey: 'loanProducts', defaultOn: false, locked: true },
  { id: 'deposit', label: '보증금', speakKey: 'deposit', defaultOn: false, locked: true },
];
/** 잠긴 스위치 = S16에서 돈 정보라 기본 끔인 키(테스트가 같은지 본다) */
export const LOCKED_SPEAK_KEYS: readonly SpeakKey[] = (Object.keys(DEFAULT_SPEAK) as SpeakKey[]).filter((k) => !DEFAULT_SPEAK[k] && k !== 'complex');

export type Toggles = Record<ToggleId, boolean>;
export const defaultToggles = (): Toggles => Object.fromEntries(TOGGLES.map((t) => [t.id, t.defaultOn])) as Toggles;
export const toggleDef = (id: ToggleId) => TOGGLES.find((t) => t.id === id)!;

/** 저장된 스위치 → 형식 정리(모르는 키 버림, 잠긴 것은 늘 끔) */
export function normalizeToggles(raw: Partial<Record<string, unknown>> | null | undefined): Toggles {
  const out = defaultToggles();
  for (const t of TOGGLES) {
    const v = raw?.[t.id];
    if (typeof v === 'boolean' && !t.locked) out[t.id] = v;
  }
  return out;
}

/** 1억 단위 내림(만 원 → 억, 예: 47,000만 원 → 4). 값이 없으면 null */
export const budgetBandOf = (budgetMan: number | null | undefined): number | null =>
  typeof budgetMan === 'number' && Number.isFinite(budgetMan) && budgetMan >= 0 ? Math.floor(budgetMan / 10_000) : null;

const USE_TEXT: Record<IntakeUse, string> = {
  live: '직접 살 집을 찾고 있어요.',
  later: '나중에 들어가 살 집을 찾고 있어요.',
  rent: '세를 놓을 집을 찾고 있어요.',
};
const HOMES_TEXT: Record<IntakeHomes, string> = {
  none: '지금 집은 없어요.',
  one_sell: '지금 집이 한 채 있어요.',
  one_keep: '지금 집이 한 채 있어요.',
  two_plus: '지금 집이 두 채 이상 있어요.',
};
/** 주택 수 구간 코드(보낼 값 homes_band) */
export const HOMES_BAND: Record<IntakeHomes, '0' | '1' | '2+'> = { none: '0', one_sell: '1', one_keep: '1', two_plus: '2+' };

export interface ToggleLine {
  id: ToggleId;
  /** 대본에 들어갈 문장(들어가지 않으면 null) */
  text: string | null;
  /** 들어가지 않는 까닭 */
  why: 'off' | 'locked' | 'unconfirmed' | null;
}

/**
 * 스위치마다 대본 문장(켰고·잠기지 않았고·확인된 값이 있을 때만). 미리보기 문장도 같은 함수.
 * budgetMan = 확인된 조건으로 만든 예산 구간 아래쪽 끝(만 원, computeListupMoney) — 원값이 아니라 1억 단위로 내려 말한다.
 */
export function toggleLines(profile: ConfirmedProfile, toggles: Toggles, budgetMan: number | null): ToggleLine[] {
  return TOGGLES.map((t): ToggleLine => {
    if (t.locked) return { id: t.id, text: null, why: 'locked' };
    const sentence = sentenceOf(t.id, profile, budgetMan);
    if (!toggles[t.id]) return { id: t.id, text: null, why: 'off' };
    if (!sentence) return { id: t.id, text: null, why: 'unconfirmed' };
    return { id: t.id, text: speakable(sentence), why: null };
  });
}

/** 켰다면 말할 문장(확인된 값이 없으면 null) — 미리보기에도 씀 */
export function sentenceOf(id: ToggleId, profile: ConfirmedProfile, budgetMan: number | null): string | null {
  switch (id) {
    case 'budget': {
      const b = budgetBandOf(budgetMan);
      if (b === null) return null;
      return b === 0 ? '예산은 1억 원 아래예요.' : `예산은 ${b}억대예요.`;
    }
    case 'move_in': {
      const v = profile.move_in_by;
      const m = v && /^(\d{4})-(\d{2})$/.exec(v);
      return m ? `${m[1]}년 ${Number(m[2])}월쯤 입주를 생각해요.` : null;
    }
    case 'use':
      return profile.use ? USE_TEXT[profile.use] : null;
    case 'homes':
      return profile.homes ? HOMES_TEXT[profile.homes] : null;
    default:
      return null;
  }
}
