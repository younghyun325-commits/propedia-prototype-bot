/**
 * P40 C-2 조건 값의 출처 5가지와 덮어쓰기 규칙(0-C 표, D55). 순수 — 엔진·zod를 import하지 않아 store(첫 화면 묶음)의 persist 마이그레이션도 쓴다.
 *
 * | 값 | 화면 이름 | 뜻 | 덮어쓸 수 있는 출처 |
 * |---|---|---|---|
 * | user | 내가 고름 | 화면에서 직접 고르거나 바꿈 | 모두 |
 * | said | 내가 말함 | AI 대화에서 사용자가 직접 말한 값 | llm·derived·default |
 * | llm | AI가 추론 | AI가 대화·이전 대화·기억에서 추론한 값(사용자가 말하지 않음, 까닭 why, P42d) | derived·default |
 * | derived | 답에서 정함 | 규칙표·파생 계산이 다른 답으로 정한 값 | default |
 * | default | 기본값 | 앱 기본값(있는 항목만)·빈 칸 | 없음 |
 *
 * 같은 출처끼리는 새 값이 옛 값을 바꾼다(다시 계산한 답에서 정함, 다시 말한 값). user는 잠금(locked)이다.
 * 화면 이름은 lib/dashCopy SOURCE_BADGE_LABEL 하나(SourceBadge가 이 5가지만 받는다).
 */
import { QUICK3_RANGE_BASIS } from '../lib/quickStart';

export const SOURCES = ['user', 'said', 'llm', 'derived', 'default'] as const;
export type Source = (typeof SOURCES)[number];

/** 클수록 강함 */
export const SOURCE_RANK: Record<Source, number> = { user: 4, said: 3, llm: 2, derived: 1, default: 0 };

export const isSource = (x: unknown): x is Source => typeof x === 'string' && (SOURCES as readonly string[]).includes(x);

/** incoming 출처의 값이 current 출처의 값을 바꿀 수 있는지(0-C 표 + 같은 출처는 새 값) */
export function canOverwrite(current: Source, incoming: Source): boolean {
  return SOURCE_RANK[incoming] >= SOURCE_RANK[current];
}

/** 사용자가 직접 정한 값(잠금) */
export const isLockedSource = (s: Source): boolean => s === 'user';

// ── persist v9 → v10: 옛 출처 값 옮기기 ──────────────────────────────

/** P31 질문 3개 구간 값의 근거 문장(lib/quickStart). 이 값은 사용자가 질문에 직접 답한 것이라 user */
export const LEGACY_QUICK3_RANGE_BASIS = QUICK3_RANGE_BASIS;

/** 옛 값 → 새 값(docs/plan/P40-condition-survey.md 3절). user_stated는 근거 문장으로 나눈다(legacySource) */
export const LEGACY_SOURCE_MAP: Readonly<Record<string, Source>> = {
  user_edited: 'user',
  user_stated: 'said',
  llm_inferred: 'llm',
  derived: 'derived',
  default: 'default',
};

export interface SourceMigration {
  /** 옛 값 → 옮긴 개수 */
  moved: Record<string, number>;
  /** 알 수 없는 값(값은 그대로 두고 출처만 llm) */
  unknown: number;
}

/** 옛 출처 하나 → 새 출처. 알 수 없으면 null(부르는 쪽이 llm으로 두고 센다) */
export function legacySource(src: unknown, basis?: unknown): Source | null {
  if (isSource(src)) return src;
  if (src === 'user_stated' && basis === LEGACY_QUICK3_RANGE_BASIS) return 'user';
  if (typeof src === 'string' && src in LEGACY_SOURCE_MAP) return LEGACY_SOURCE_MAP[src]!;
  return null;
}

type Loose = Record<string, unknown>;
const isObj = (x: unknown): x is Loose => !!x && typeof x === 'object' && !Array.isArray(x);

function moveField(f: unknown, tally: SourceMigration): unknown {
  if (!isObj(f) || !('source' in f)) return f;
  const old = f.source;
  if (isSource(old) && old !== 'derived' && old !== 'default') return f;
  const next = legacySource(old, f.basis);
  const key = String(old);
  if (next === null) {
    tally.unknown += 1;
    return { ...f, source: 'llm', locked: false };
  }
  // 옛 형식(v9)의 모든 출처를 센다(derived·default는 이름이 같아도 옮긴 것으로 셈)
  tally.moved[key] = (tally.moved[key] ?? 0) + 1;
  return { ...f, source: next, locked: next === 'user' };
}

/**
 * 옛 출처 이름(user_edited·user_stated·llm_inferred)이 필드·이력·제안 어디든 남아 있는지. 알 수 없는 값은 세지 않는다
 * (v10 저장값의 알 수 없는 출처는 손상 — 처음 쓸 때 zod가 걸러 섹션에서 다시 만든다. 알 수 없는 값을 llm으로 옮기는 것은 v9 → v10 마이그레이션뿐).
 */
export function needsSourceMigration(profile: unknown): boolean {
  if (!isObj(profile)) return false;
  const bad = (f: unknown) => isObj(f) && 'source' in f && !isSource(f.source) && typeof f.source === 'string' && f.source in LEGACY_SOURCE_MAP;
  if (isObj(profile.fields) && Object.values(profile.fields).some(bad)) return true;
  if (Array.isArray(profile.history) && profile.history.some((b) => isObj(b) && Array.isArray(b.lines) && b.lines.some((l) => isObj(l) && (bad(l.before) || bad(l.after)))))
    return true;
  return Array.isArray(profile.suggestions) && profile.suggestions.some(bad);
}

/**
 * 프로필 안의 모든 출처(필드·이력 줄 전·후·제안)를 새 값으로. 순수 함수 — 값은 바꾸지 않는다.
 * 형식이 틀린 부분은 그대로 둔다(자세한 검사는 처음 쓸 때 zod, lib/conditionProfileStore).
 */
export function migrateProfileSources(profile: unknown): { profile: unknown; tally: SourceMigration } {
  const tally: SourceMigration = { moved: {}, unknown: 0 };
  if (!isObj(profile)) return { profile, tally };
  const out: Loose = { ...profile };
  if (isObj(profile.fields)) {
    const fields: Loose = {};
    for (const [k, f] of Object.entries(profile.fields)) fields[k] = moveField(f, tally);
    out.fields = fields;
  }
  if (Array.isArray(profile.history)) {
    // 이력 줄은 개수에 넣지 않는다(같은 필드를 여러 번 세지 않게)
    const quiet: SourceMigration = { moved: {}, unknown: 0 };
    out.history = profile.history.map((b) =>
      isObj(b) && Array.isArray(b.lines)
        ? {
            ...b,
            lines: b.lines.map((l) => (isObj(l) ? { ...l, before: l.before === null ? null : moveField(l.before, quiet), after: moveField(l.after, quiet) } : l)),
          }
        : b,
    );
  }
  if (Array.isArray(profile.suggestions)) {
    const quiet: SourceMigration = { moved: {}, unknown: 0 };
    out.suggestions = profile.suggestions.map((s) => {
      if (!isObj(s)) return s;
      const m = moveField({ ...s, basis: undefined }, quiet) as Loose;
      return { ...s, source: m.source };
    });
  }
  return { profile: out, tally };
}
