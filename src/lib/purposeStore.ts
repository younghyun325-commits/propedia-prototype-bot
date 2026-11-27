/**
 * P53 목적 쓰기(앱 쪽, 화면 묶음과 함께 받는다 — 조건 프로필 쓰기를 쓰므로 첫 화면 묶음에 넣지 않음).
 *
 * setPurposeWithPreselect: 목적을 저장하고(store purpose), 사용자가 활용 방식을 직접 고른 적이 없으면(pathTouchedByUser false)
 * D176 표대로 활용 방식을 한 번 맞춘다(출처 '답에서 정함', via 'purpose' — 이 묶음은 '직접 고름'으로 세지 않음).
 * 목적 자체는 신호등 판정에 들어가지 않는다(D171). 활용 방식이 바뀌어 신호등이 달라지는 것은 활용 방식 때문이다.
 */
import { useAnalysisStore } from '../store/analysis';
import { normalizePurpose, preselectUse, type Purpose } from '../domain/purpose';
import type { UseKind } from '../store/analysis';
import { applyConditionChanges, ensureProfile } from './conditionProfileStore';
import { canOverwrite } from '../domain/conditionSources';
import { flashPath, showPurposeToast } from './conditionUiStore';
import { purposePreselectMessage } from './purposeCopy';

export interface PurposeApplied {
  purpose: Purpose;
  /** 활용 방식 값이 바뀌었으면 그 값(같은 값을 '답에서 정함'으로만 표시했거나 건드리지 않았으면 null) */
  useChanged: UseKind | null;
  /** 활용 방식 칸을 이 목적으로 맞췄는가(값이 같아도 출처를 '답에서 정함'으로) */
  preselected: boolean;
}

// P59F: 문장은 purposeCopy 한 곳(조건 패널이 같은 문장으로 '목적이 고른 값'을 알아본다 — D221)
export { purposePreselectMessage };

export function setPurposeWithPreselect(raw: Purpose): PurposeApplied {
  const p = normalizePurpose(raw);
  const st = useAnalysisStore.getState();
  st.setPurpose(p);
  const target = preselectUse(p, st.pathTouchedByUser);
  if (!target) return { purpose: p, useChanged: null, preselected: false };
  const cur = ensureProfile().fields['listing.use'];
  // 덮을 수 없는 칸(내가 말함·AI가 추론·잠김)은 그대로 둔다 — 그 값도 사람·AI가 정한 값이다
  if (cur && (cur.locked || !canOverwrite(cur.source, 'derived'))) return { purpose: p, useChanged: null, preselected: false };
  const before = cur?.value ?? null;
  if (cur && cur.source === 'derived' && before === target) return { purpose: p, useChanged: null, preselected: true };
  // '답에서 정함' 칸은 보통 섹션에 쓰지 않지만(섹션에서 다시 계산하는 칸), 활용 방식은 계산 원본이 섹션이라 같은 묶음에서 섹션에도 쓴다
  // (setSection을 거치지 않아 '직접 고름'으로 세지 않는다). 그래야 계산·판정이 미리 고른 활용 방식으로 돈다
  const out = applyConditionChanges([{ key: 'listing.use', value: target, source: 'derived', basis: purposePreselectMessage(p) }], 'purpose', {
    messages: { 'listing.use': purposePreselectMessage(p) },
    extraSections: (s) => ({ ...s, listing: { ...s.listing, use: target } }),
  });
  const applied = out.appliedKeys.includes('listing.use');
  return { purpose: p, useChanged: applied && before !== target ? target : null, preselected: applied };
}

const reducedMotion = (): boolean => {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/**
 * 목적 칩 팝오버에서 고른 뒤: 적용 + (활용 방식이 바뀌었으면) 활용 방식 줄 1.5초 강조(움직임 줄이기면 없음) + (목적이 바뀌었으면) 3초 알림.
 */
export function applyPurposeChoice(p: Purpose, opts: { toast: boolean }): PurposeApplied {
  const before = useAnalysisStore.getState().purpose;
  const r = setPurposeWithPreselect(p);
  if (r.useChanged && !reducedMotion()) flashPath();
  if (opts.toast && before !== r.purpose) showPurposeToast();
  return r;
}
