/**
 * DS7-1 요청 만들기 엔진 묶음(화면이 그려진 뒤 늦게 받음 — D437). 옛 요청 화면과 같은 함수만 모아 다시 내보낸다:
 * 질문·스위치(engine/check) · 단지별 사무소 고르기(selectForCheck — 중개사무소·인접 동 자료는 여기서 받음) · 대본·확인 번호(D368) · 보낼 값·보내기(buildPayload·submitCheck).
 * 화면 묶음(CheckNewV2)은 이 파일을 정적으로 가져오지 않는다 — 첫 그림까지 받는 양을 줄이려고.
 */
import type { CheckCartItem } from '../../../domain/checkCart';
import type { MasterRow } from '../../../data/complexMaster';
import { gangnamLoaders } from '../../../data/loadGangnam';
import { applyOff, buildQuestions, CHECK_TEXTS, isLockedQuestion, type CheckQuestion, type ConfirmedProfile } from '../../../engine/check/questions';
import { normalizeToggles, TOGGLES, type Toggles } from '../../../engine/check/toggles';
import { buildCheckScript } from '../../../engine/check/script';
import { selectForCheck } from '../../../engine/brokers/selectForCheck';
import { buildPayload, payloadScriptHashes } from '../../check/buildPayload';
import { submitCheck, type SubmitResult } from '../../check/submitCheck';

export { applyOff, buildQuestions, CHECK_TEXTS, isLockedQuestion, normalizeToggles, TOGGLES };
export type { CheckQuestion, ConfirmedProfile, Toggles };

const NO_OPT_OUT: ReadonlySet<string> = new Set();
const NO_CALLS: ReadonlyMap<string, { today: number; week: number }> = new Map();

/** 단지마다 물어볼 사무소 수(옛 요청 1단계와 같은 규칙 — 0곳이면 다음으로 못 감) */
export async function loadPicks(cart: readonly CheckCartItem[], rows: ReadonlyMap<string, MasterRow>): Promise<Map<string, number>> {
  const [b, a] = await Promise.all([gangnamLoaders.brokers.load(), gangnamLoaders.bjdAdjacency.load().catch(() => null)]);
  const adjacency = a?.adjacency ?? {};
  return new Map(
    cart.map((it) => {
      const row = rows.get(it.cx_id);
      const n = row ? selectForCheck({ cx: row, brokers: b.brokers, adjacency, optOut: NO_OPT_OUT, callCounts: NO_CALLS }).selected.length : 0;
      return [it.cx_id, n] as const;
    }),
  );
}

export interface ScriptInput {
  cart: readonly CheckCartItem[];
  profile: ConfirmedProfile;
  toggles: Toggles;
  budgetMan: number | null;
  questions: readonly CheckQuestion[];
}

/** 단지마다 대본 1장(사무소 이름은 글 밖) + 확인 번호(서버가 같은 함수로 다시 계산 — D368) */
export async function scriptsOf(x: ScriptInput): Promise<{ cx_id: string; lines: string[]; version: string; hash: string }[]> {
  const hashes = await payloadScriptHashes({
    items: x.cart.map((it) => ({ cxId: it.cx_id, area: it.areas[0] ?? null })),
    profile: x.profile,
    budgetMan: x.budgetMan,
    toggles: x.toggles,
    questions: x.questions,
    scriptVersion: CHECK_TEXTS.script.version,
  });
  return x.cart.map((it) => {
    const s = buildCheckScript({ cxName: it.name, areaBand: it.areas[0] ?? null, profile: x.profile, toggles: x.toggles, budgetMan: x.budgetMan, questions: x.questions });
    return { cx_id: it.cx_id, lines: s.lines.map((l) => l.text), version: s.version, hash: hashes.get(it.cx_id) ?? '' };
  });
}

/** 보내기(옛 요청 5단계와 같은 값·같은 함수) */
export async function sendRequest(x: ScriptInput, hashes: ReadonlyMap<string, string>, consentIds: readonly string[]): Promise<SubmitResult> {
  const p = buildPayload({
    items: x.cart.map((it) => ({ cxId: it.cx_id, area: it.areas[0] ?? null, scriptHash: hashes.get(it.cx_id)! })),
    profile: x.profile,
    budgetMan: x.budgetMan,
    toggles: x.toggles,
    questions: x.questions,
    scriptVersion: CHECK_TEXTS.script.version,
  });
  return submitCheck(p, consentIds);
}
