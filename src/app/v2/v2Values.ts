/**
 * DS3 새 화면용 칸 값 → 쉬운 글(plain.start·plain.profile 문구만). 옛 화면의 valueText(src/app/intake/intakeCopy)와 같은 칸을 같은 순서로 다루되
 * 전문 용어('입주' 등)를 쓰지 않는다. 돈은 구간 이름(예 "4~5억")만 — 원값은 없다(D276).
 */
import { plain } from '../../copy/plain';
import {
  MOVE_IN_CHOICES,
  bandById,
  bandGroupOf,
  bandLabel,
  bandsOfArea,
  hubById,
  moveInFromChoice,
  type Commute,
  type Household,
  type IntakeHomes,
  type IntakeKey,
  type IntakeUse,
  type MoveInChoice,
} from '../../domain/intakeProfile';

const S = plain.start;
const P = plain.profile;

export const kidsText = (n: number): string => S.kids[Math.min(Math.max(n, 1), 3) - 1]!;

/** 저장된 연-월 → 고른 선택지(오늘 기준으로 다시 맞춤 — 옛 질문 화면과 같은 규칙) */
export function moveInChoiceOf(v: string | undefined, today: string): MoveInChoice | undefined {
  if (!v) return undefined;
  if (v === 'any') return 'any';
  return MOVE_IN_CHOICES.find((c) => moveInFromChoice(c, today) === v);
}

export function valuePlainText(k: IntakeKey, v: unknown): string {
  const g = bandGroupOf(k);
  if (g) {
    const b = bandById(g, String(v));
    return b ? bandLabel(b) : '';
  }
  switch (k) {
    case 'use':
      return S.use[v as IntakeUse] ?? '';
    case 'loan':
      return v ? S.yes : S.no;
    case 'homes':
      return S.homes[v as IntakeHomes] ?? '';
    case 'commute': {
      const c = v as Commute;
      if ('any' in c) return S.any;
      const h = hubById(c.hubId);
      return h ? `${h.name} · ${c.minutes}분` : `${c.minutes}분`;
    }
    case 'household': {
      const h = v as Household;
      if (h.kind !== 'couple_kids') return S.household[h.kind];
      return `${S.household.couple_kids} ${kidsText(h.kids ?? 1)}`;
    }
    case 'move_in_by': {
      const s = String(v);
      if (s === 'any') return S.moveIn.any;
      const m = /^(\d{4})-(\d{2})/.exec(s);
      return m ? `${m[1]}년 ${Number(m[2])}월까지` : s;
    }
    case 'property_types':
      return (v as string[]).map((x) => P.types[x as 'apartment' | 'officetel'] ?? x).join('·');
    case 'area_m2': {
      const names = bandsOfArea(v as never)
        .map((b) => P.area[b as keyof typeof P.area])
        .filter(Boolean);
      if (names.length) return names.join('·');
      // 평형대와 경계가 다른 범위(가져오기 값 등)는 ㎡ 그대로
      const a = v as { min: number; max: number | null };
      return a.max === null ? `${a.min}㎡ 이상` : `${a.min}~${a.max}㎡`;
    }
    case 'must':
      return (v as string[]).map((x) => P.must[x as keyof typeof P.must] ?? x).join(', ');
    case 'commute_cutoff_min':
      return `${v as number}${P.inferred.commute_cutoff_min}`;
    case 'call_question_order':
      return P.inferred.call_question_order;
    case 'reg_exclude':
      return P.inferred.reg_exclude;
    default:
      return '';
  }
}
