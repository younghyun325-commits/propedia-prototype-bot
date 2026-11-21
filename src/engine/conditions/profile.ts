/**
 * P31 섹션 ↔ 조건 프로필. 순수 함수.
 *
 * - profileFromSections: v8 저장본(섹션)으로 프로필을 만든다(persist v9 마이그레이션·프리셋·최근 분석 복원).
 *   v8 기본값과 같으면 default, 다르면 user(내가 고름) + 잠금 + 확인. 고른 선호 조건은 '꼭'.
 *   검토 가격(S09에서 고름) → user + 잠금. 보유 자산 세부가 있으면 합계는 derived(세부의 합).
 *   평형대를 비워 두었고 S06에서 단지를 골랐으면 derived(그 단지 평형대). 가격 기준은 derived(값은 deriveProfile이 채움).
 *   이력은 "이전 저장값을 새 형식으로 옮겼어요" 한 묶음만(via 'migration', 줄 없음).
 * - reconcileProfile: 자세히 입력(S01~S09 setSection)으로 섹션 값이 바뀌었으면 그 필드를 user로(이력 via 'detail').
 *   P40: 규칙표가 '해당 없음'(na)으로 정한 칸은 섹션에 저장값이 없으면 건너뛴다(빈 칸이라 섹션 계산값과 달라도 같은 상태).
 * - sectionValueFor: 필드를 섹션에 쓸 값(자동값 출처면 저장값을 지워 자동으로 돌아가게 null).
 */
import { FIELD_DEFS, assetDetailSum, fieldDef, s06AptBand, s06OffiBand, sameValue, type Sections } from './fields';
import { capHistory } from './merge';
import type { ConditionField, ConditionProfile, HistoryBatch, HistoryLine, Source, Via } from './types';

export const MIGRATION_NOTE = '이전 저장값을 새 형식으로 옮겼어요';

export const BASIS = {
  default: '처음 정해 둔 값이에요',
  migrated: '이전에 직접 넣은 값이에요',
  detailSum: '보유 현금·처분할 자산·돌려받을 보증금을 더한 값이에요',
  s06Band: '주택담보대출 화면에서 고른 단지의 평형대예요',
  limitPending: '자금 계산이 끝나면 채워져요',
} as const;

export function emptyProfile(): ConditionProfile {
  return { fields: {}, history: [], suggestions: [], lastCount: null, quickStart: null };
}

const field = (value: unknown, source: Source, now: string, basis?: string, extra: Partial<ConditionField> = {}): ConditionField => {
  const locked = source === 'user';
  return {
    value: value ?? null,
    source,
    locked,
    confirmed: locked,
    ...(basis ? { basis } : {}),
    updatedAt: now,
    ...extra,
  };
};

/** 섹션 하나로 필드 하나의 처음 상태를 정한다 */
export function initialField(key: string, s: Sections, now: string): ConditionField {
  const def = fieldDef(key)!;
  const eff = def.effective(s);
  if (key === 'funding.totalAssetsMan') {
    const raw = def.raw(s);
    if (raw !== undefined && raw !== null) return field(raw, 'user', now, BASIS.migrated);
    const sum = assetDetailSum(s);
    if (sum !== null)
      return field(sum, 'derived', now, BASIS.detailSum, { derivedFrom: def.derivedFrom, calcRef: 'assets.detail_sum' });
    return field(null, 'default', now, BASIS.default);
  }
  if (key === 'price.limit') {
    const raw = def.raw(s);
    if (raw !== undefined && raw !== null) return field(raw, 'user', now, BASIS.migrated);
    return field(null, 'derived', now, BASIS.limitPending, { derivedFrom: def.derivedFrom });
  }
  const raw = def.raw(s);
  const isDefault = raw === undefined || raw === null || sameValue(raw, def.v8Default);
  if (!isDefault) return field(eff, 'user', now, BASIS.migrated);
  if (key === 'regions.band' && s06AptBand(s)) return field(eff, 'derived', now, BASIS.s06Band, { calcRef: 's06.selected_complex' });
  if (key === 'regions.officetelBand' && s06OffiBand(s))
    return field(eff, 'derived', now, BASIS.s06Band, { calcRef: 's06.selected_complex' });
  return field(eff, 'default', now, BASIS.default);
}

/** v8 섹션 → 프로필(마이그레이션 묶음 하나) */
export function profileFromSections(s: Sections, opts: { now: string; batchId: string; note?: boolean }): ConditionProfile {
  const fields: Record<string, ConditionField> = {};
  for (const d of FIELD_DEFS) fields[d.key] = initialField(d.key, s, opts.now);
  const history: HistoryBatch[] =
    opts.note === false ? [] : [{ id: opts.batchId, at: opts.now, via: 'migration', lines: [], note: MIGRATION_NOTE }];
  return { ...emptyProfile(), fields, history };
}

/** 이 필드를 섹션에 쓸 값. 자동값(default·derived) 출처면 저장값을 지워 자동으로 돌아가게 null */
export function sectionValueFor(f: Pick<ConditionField, 'value' | 'source'>): unknown {
  return f.source === 'default' || f.source === 'derived' ? null : f.value;
}

/** 프로필 값을 섹션에 쓴다(여러 키) */
export function writeFields(s: Sections, entries: readonly { key: string; field: Pick<ConditionField, 'value' | 'source'> }[]): Sections {
  let out = s;
  for (const e of entries) {
    const d = fieldDef(e.key);
    if (d) out = d.write(out, sectionValueFor(e.field));
  }
  return out;
}

/** 자세히 입력으로 바뀐 줄을 같은 묶음에 이어 붙이는 시간(ms). 금액 칸을 한 글자씩 칠 때 묶음이 여러 개 생기지 않게 */
export const DETAIL_COALESCE_MS = 5000;

/**
 * 섹션과 프로필을 맞춘다(자세히 입력 = S01~S09 화면의 setSection으로 바뀐 값). 프로필 값과 섹션 계산값(effective)이 다른 필드만:
 *  - 보유 자산(합계): 합계 입력값이 없으면 derived(세부의 합), 있으면 그 출처 그대로(AI 대화에서 말함 said·AI가 채움 llm) 또는 user.
 *  - 평형대: 저장값이 없으면 S06 고른 단지(derived) 또는 기본값, 있으면 user.
 *  - 가격 기준(price.limit)은 deriveProfile이 맡는다(여기서 건너뜀).
 *  - 그 밖: user + 잠금 + 확인.
 * 바뀐 줄은 한 묶음(via). 직전 묶음이 같은 via·같은 키이고 DETAIL_COALESCE_MS 안이면 그 묶음의 after만 고친다.
 */
export function reconcileProfile(
  profile: ConditionProfile,
  s: Sections,
  opts: { now: string; nowMs: number; batchId: string; via: Via },
): ConditionProfile {
  const fields = { ...profile.fields };
  const lines: HistoryLine[] = [];
  for (const d of FIELD_DEFS) {
    if (d.key === 'price.limit') continue;
    const cur = fields[d.key] ?? initialField(d.key, s, opts.now);
    if (cur.na) {
      const r = d.raw(s);
      if (r === undefined || r === null) continue;
    }
    const b = d.effective(s);
    let after: ConditionField;
    if (d.key === 'funding.totalAssetsMan') {
      const raw = d.raw(s);
      const rawSet = raw !== undefined && raw !== null;
      const want: Source = rawSet ? (cur.source === 'said' || cur.source === 'llm' ? cur.source : 'user') : b === null ? 'default' : 'derived';
      if (sameValue(cur.value, b) && cur.source === want) continue;
      after =
        want === 'derived'
          ? field(b, 'derived', opts.now, BASIS.detailSum, { derivedFrom: d.derivedFrom, calcRef: 'assets.detail_sum' })
          : field(b, want, opts.now, want === 'default' ? BASIS.default : cur.basis);
    } else if (d.key === 'regions.band' || d.key === 'regions.officetelBand') {
      const rawSet = d.raw(s) !== undefined;
      const fromS06 = d.key === 'regions.band' ? s06AptBand(s) : s06OffiBand(s);
      const auto = cur.source === 'default' || cur.source === 'derived';
      if (rawSet && sameValue(cur.value, b) && !auto) continue;
      if (!rawSet && sameValue(cur.value, b) && cur.source === (fromS06 ? 'derived' : 'default')) continue;
      after = rawSet
        ? field(b, 'user', opts.now)
        : fromS06
          ? field(b, 'derived', opts.now, BASIS.s06Band, { calcRef: 's06.selected_complex' })
          : field(b, 'default', opts.now, BASIS.default);
    } else {
      if (sameValue(cur.value, b)) continue;
      after = field(b, 'user', opts.now);
    }
    if (sameValue(cur.value, after.value) && cur.source === after.source && cur.locked === after.locked) continue;
    fields[d.key] = after;
    lines.push({ key: d.key, before: cur, after });
  }
  if (!lines.length) return profile;
  const last = profile.history[profile.history.length - 1];
  const sameKeys =
    last &&
    last.via === opts.via &&
    !last.revertOf &&
    last.lines.length === lines.length &&
    last.lines.every((l, i) => l.key === lines[i]!.key) &&
    opts.nowMs - Date.parse(last.at) < DETAIL_COALESCE_MS;
  const history = sameKeys
    ? [
        ...profile.history.slice(0, -1),
        { ...last, at: opts.now, lines: last.lines.map((l, i) => ({ ...l, after: lines[i]!.after })) },
      ]
    : capHistory([...profile.history, { id: opts.batchId, at: opts.now, via: opts.via, lines }]);
  const touched = new Set(lines.map((l) => l.key));
  return { ...profile, fields, history, suggestions: profile.suggestions.filter((x) => !touched.has(x.key)) };
}

/** 프로필에 빠진 필드를 섹션으로 채운다(새 필드가 생긴 경우·손상 복구 뒤) */
export function completeProfile(p: ConditionProfile, s: Sections, now: string): ConditionProfile {
  const missing = FIELD_DEFS.filter((d) => !p.fields[d.key]);
  if (!missing.length) return p;
  const fields = { ...p.fields };
  for (const d of missing) fields[d.key] = initialField(d.key, s, now);
  return { ...p, fields };
}

/** 값 하나 읽기(없으면 null) */
export function fieldValue<T = unknown>(p: ConditionProfile, key: string): T | null {
  return (p.fields[key]?.value ?? null) as T | null;
}
