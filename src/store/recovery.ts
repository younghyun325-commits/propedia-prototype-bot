/**
 * P20 C-6 저장 데이터(localStorage propedia-analysis-v1) 손상 복구. 앱이 하얗게 되지 않게 읽을 수 있는 부분만 살린다.
 *  (a) 깨진 JSON·형식이 아님 → 기본값으로 시작
 *  (b) 알 수 없는 필드 → 버림(지금 버전 저장값일 때만 "일부를 읽지 못함"으로 셈. 옛 버전 마이그레이션 중 남는 키는 조용히 버림)
 *  (c) 필수 섹션 누락·형식 틀림 → 그 섹션만 기본값
 *  (d) 미래 버전 번호 → 마이그레이션하지 않고 형식이 맞는 부분(즐겨찾기·담은 사무소·통화 준비·통화 기록·섹션)만 살림
 * 읽지 못한 원본은 지우지 않고 `propedia-backup-손상-<시각>` 키 하나에 둔다(이전 백업은 지워 최대 1개).
 * 화면 위에 "저장된 내용 일부를 읽지 못해 새로 시작했어요(…살렸어요)"를 한 번 보인다(useRecoveryNotice, 저장 안 함).
 */
import { create } from 'zustand';
import type { PersistStorage, StorageValue } from 'zustand/middleware';
import { sanitizeFavorites, sanitizeInterestAsked } from './favorites';
import { sanitizeCallLogs, sanitizeCallPrep, sanitizeContactPlan } from './contacts';
import { normalizePurpose } from '../domain/purpose';
import { cleanPurposeAnswers } from '../domain/purposeAnswers';
import { sanitizeIntake, sanitizeProfileHistory } from '../domain/intakeStored';
import { sanitizeCheckCart } from '../domain/checkCart';
import { sanitizeCheckDraft } from '../domain/checkDraft';

export const RECOVERY_BACKUP_PREFIX = 'propedia-backup-손상-';

export const useRecoveryNotice = create<{ message: string | null }>()(() => ({ message: null }));

export function recoveryMessage(kept: { favorites: number; callLogs: number }): string {
  const parts = [
    kept.favorites > 0 ? `즐겨찾기 ${kept.favorites}개` : null,
    kept.callLogs > 0 ? `통화 기록 ${kept.callLogs}건` : null,
  ].filter(Boolean);
  return `저장된 내용 일부를 읽지 못해 새로 시작했어요(${parts.length ? `${parts.join('·')}은 살렸어요` : '살릴 수 있는 기록은 없었어요'})`;
}

const safe = <T>(f: () => T, fallback: T): T => {
  try {
    return f();
  } catch {
    return fallback;
  }
};

/** 읽지 못한 원본을 백업 키 하나에 둔다(이전 백업은 지움) */
export function backupRaw(raw: string, now: Date = new Date()): string | null {
  return safe(() => {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(RECOVERY_BACKUP_PREFIX)) localStorage.removeItem(k);
    }
    const key = `${RECOVERY_BACKUP_PREFIX}${now.toISOString().replace(/[:.]/g, '-')}`;
    localStorage.setItem(key, raw);
    return key;
  }, null);
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

export interface Salvaged {
  state: Record<string, unknown>;
  /** 버리거나 기본값으로 바꾼 필드 */
  dropped: string[];
  kept: { favorites: number; callLogs: number };
}

/**
 * 저장값에서 형식이 맞는 부분만 남긴다(순수 함수). sectionKeys·defaults는 store가 넘긴다.
 * countUnknown이 거짓이면(옛 버전 마이그레이션 직후) 모르는 키는 조용히 버린다.
 */
export function salvageState(
  persisted: unknown,
  opts: { sectionKeys: readonly string[]; defaults: Record<string, unknown>; countUnknown: boolean },
): Salvaged {
  const dropped: string[] = [];
  const p = isObj(persisted) ? persisted : (dropped.push('(전체)'), {});
  const state: Record<string, unknown> = {};
  for (const k of opts.sectionKeys) {
    if (isObj(p[k])) state[k] = p[k];
    else {
      state[k] = opts.defaults[k];
      if (isObj(persisted)) dropped.push(k);
    }
  }
  if (typeof p.analysisId === 'string') state.analysisId = p.analysisId;
  if (typeof p.updatedAt === 'number' || p.updatedAt === null) state.updatedAt = p.updatedAt;
  state.recent = Array.isArray(p.recent) ? p.recent.filter((r) => isObj(r) && isObj(r.sections) && typeof r.id === 'string') : [];
  if (Array.isArray(p.recent) && (state.recent as unknown[]).length !== p.recent.length) dropped.push('recent(일부)');
  state.nav = isObj(p.nav) ? p.nav : {};
  const favorites = sanitizeFavorites(p.favorites);
  const callLogs = sanitizeCallLogs(p.callLogs);
  state.favorites = favorites;
  state.contactPlan = sanitizeContactPlan(p.contactPlan);
  state.callPrep = sanitizeCallPrep(p.callPrep);
  state.callLogs = callLogs;
  state.interestAsked = sanitizeInterestAsked(p.interestAsked);
  // P53 D177 목적: 4종이 아니면 조용히 unset(버린 것으로 세지 않음 — 안내 띠 없음), 활용 방식 직접 고름 표시는 참·거짓만
  if ('purpose' in p) state.purpose = normalizePurpose(p.purpose);
  if ('pathTouchedByUser' in p) state.pathTouchedByUser = p.pathTouchedByUser === true;
  // P56 D194 목적별 답: 틀린 목적·질문 키·답 종류는 조용히 버림(버린 것으로 세지 않음 — 안내 띠 없음)
  if ('purposeAnswers' in p) {
    const now = new Date();
    state.purposeAnswers = cleanPurposeAnswers(p.purposeAnswers, { year: now.getFullYear(), month: now.getMonth() + 1 });
  }
  // A02 새 흐름 프로필: 형식이 맞는 칸만(돈은 구간 id만), 이력은 맞는 것만 최대 20개(버린 칸은 세지 않음 — 안내 띠 없음)
  if ('profile' in p) state.profile = sanitizeIntake(p.profile);
  if ('profileHistory' in p) state.profileHistory = sanitizeProfileHistory(p.profileHistory);
  // A05-2 확인 담기(형식이 틀린 줄만 버림)
  if ('checkCart' in p) state.checkCart = sanitizeCheckCart(p.checkCart);
  // A09a-2 확인 요청 임시 저장(형식이 틀리면 null — 안내 없음)
  if ('checkDraft' in p) state.checkDraft = sanitizeCheckDraft(p.checkDraft);
  // P31 조건 프로필: 큰 틀(fields 객체·history 배열)만 여기서 본다(첫 화면에 zod를 넣지 않음). 자세한 형식은 처음 쓸 때
  // lib/conditionProfileStore ensureProfile이 zod로 검사하고, 틀리면 섹션에서 다시 만든다(원본 백업·안내 한 번).
  if ('conditionProfile' in p) {
    const cp = p.conditionProfile;
    const ok = cp === null || (isObj(cp) && isObj(cp.fields) && Array.isArray(cp.history));
    state.conditionProfile = ok ? cp : null;
    if (!ok) dropped.push('conditionProfile');
  }
  for (const [k, arr] of [
    ['favorites', favorites],
    ['callLogs', callLogs],
  ] as const)
    if (Array.isArray(p[k]) && (p[k] as unknown[]).length !== arr.length) dropped.push(`${k}(일부)`);
  if (opts.countUnknown) {
    const known = new Set([...opts.sectionKeys, 'analysisId', 'updatedAt', 'recent', 'nav', 'favorites', 'contactPlan', 'callPrep', 'callLogs', 'interestAsked', 'conditionProfile', 'purpose', 'pathTouchedByUser', 'purposeAnswers', 'profile', 'profileHistory', 'checkCart', 'checkDraft']);
    for (const k of Object.keys(p)) if (!known.has(k)) dropped.push(k);
  }
  return { state, dropped, kept: { favorites: favorites.length, callLogs: callLogs.length } };
}

/** persist storage: 깨진 JSON·미래 버전을 잡아 백업하고 알린다. 마지막으로 읽은 원본·버전은 merge가 쓴다 */
/** 마지막으로 읽은 원본·버전(merge가 쓴다). backupKey = getItem이 이미 만든 백업 키(미래 버전) */
export interface RecoveryLast {
  raw: string | null;
  version: number | null;
  future: boolean;
  backupKey: string | null;
}

export function createRecoveringStorage<S>(currentVersion: number): PersistStorage<S> & { last: RecoveryLast } {
  const last: RecoveryLast = { raw: null, version: null, future: false, backupKey: null };
  const fail = (raw: string, reason: string, kept = { favorites: 0, callLogs: 0 }) => {
    logRecovery(reason, backupRaw(raw));
    useRecoveryNotice.setState({ message: recoveryMessage(kept) });
  };
  return {
    last,
    getItem: (name) => {
      const raw = safe(() => localStorage.getItem(name), null);
      last.raw = raw;
      last.version = null;
      last.future = false;
      last.backupKey = null;
      if (raw === null) return null;
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        fail(raw, 'broken-json');
        return null;
      }
      if (!isObj(parsed) || !isObj(parsed.state)) {
        fail(raw, 'not-object');
        return null;
      }
      const version = typeof parsed.version === 'number' ? parsed.version : 0;
      last.version = version;
      if (version > currentVersion) {
        // 미래 버전: 마이그레이션을 거치지 않게 지금 버전으로 표시하고 merge가 살릴 부분만 고른다
        last.backupKey = backupRaw(raw);
        last.raw = null;
        last.future = true;
        return { state: parsed.state as S, version: currentVersion } as StorageValue<S>;
      }
      return parsed as unknown as StorageValue<S>;
    },
    setItem: (name, value) => {
      safe(() => localStorage.setItem(name, JSON.stringify(value)), undefined);
    },
    removeItem: (name) => {
      safe(() => localStorage.removeItem(name), undefined);
    },
  };
}

/**
 * persist merge: 형식이 맞는 부분만 지금 상태 위에 얹는다. 버린 것이 있거나 미래 버전이면 원본을 백업하고 한 번 알린다.
 */
export function recoveringMerge<T extends object>(
  storage: { last: RecoveryLast },
  opts: { currentVersion: number; sectionKeys: readonly string[]; defaults: Record<string, unknown> },
) {
  return (persisted: unknown, current: T): T => {
    // P44R B2: zustand persist는 저장값이 없을 때도(처음 방문·저장소를 비운 브라우저) merge(undefined, …)를 부른다.
    // 그때는 버린 것이 없으니 안내하지 않는다. getItem이 깨진 JSON으로 null을 돌려준 경우도 여기로 오는데, 그 안내·백업은 getItem이 이미 했다.
    if (persisted === undefined && !storage.last.future) return current;
    const countUnknown = storage.last.future || storage.last.version === opts.currentVersion;
    const r = salvageState(persisted, { sectionKeys: opts.sectionKeys, defaults: opts.defaults, countUnknown });
    if (r.dropped.length || storage.last.future) {
      const key = storage.last.raw ? backupRaw(storage.last.raw) : storage.last.backupKey;
      logRecovery(
        storage.last.future ? `future-version v${storage.last.version}>v${opts.currentVersion}` : `dropped=${r.dropped.join(',')}`,
        key,
      );
      useRecoveryNotice.setState({ message: recoveryMessage(r.kept) });
    }
    return { ...current, ...r.state } as T;
  };
}

/** 안내가 뜬 까닭을 콘솔에 한 줄(키 이름·버전만, 저장된 값은 찍지 않는다). 다음에 원인을 알 수 있게 */
export function logRecovery(reason: string, backupKey: string | null): void {
  try {
    console.info(`[recovery] reason=${reason}${backupKey ? ` backup=${backupKey}` : ''}`);
  } catch {
    /* 콘솔이 없어도 그대로 */
  }
}
