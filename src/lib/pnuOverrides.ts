/**
 * P14 A-3 단지 대표 PNU·지도 연결 사람 결정(data-src/complex-pnu-overrides.yaml) 해석. 순수 함수(scripts와 화면이 같이 씀).
 * decision이 null이면 결과에 넣지 않는다(지금 그대로). 화면은 build:pnu-overrides가 만든
 * public/data/gangnam/complex-pnu-overrides.json(결정된 것만)을 읽는다.
 */
export type PnuOverrideEntry =
  | {
      kind: 'pnu';
      complex_id: string;
      current_pnu: string;
      origin_candidate_pnu: string;
      decision: string | null;
      note: string;
    }
  | {
      kind: 'link';
      complex_id: string;
      current_pnu: string;
      origin_candidates: string[];
      decision: string | null;
      note: string;
    };

/** 결정된 결과: pnu = 바꿀 대표 PNU, originId = 연결할 원본 단지(null이면 연결 안 함) */
export type ResolvedOverride = { complex_id: string; pnu?: string; originId?: string | null };

const PNU_RE = /^11680\d{14}$/;

export function parsePnuOverrides(raw: unknown): PnuOverrideEntry[] {
  if (!Array.isArray(raw)) throw new Error('complex-pnu-overrides.yaml: 맨 위가 목록이어야 해요');
  return raw.map((r: unknown, i): PnuOverrideEntry => {
    const e = (r ?? {}) as Record<string, unknown>;
    const at = `complex-pnu-overrides.yaml ${i + 1}번째`;
    if (typeof e.complex_id !== 'string' || !e.complex_id) throw new Error(`${at}: complex_id가 없어요`);
    if (typeof e.current_pnu !== 'string' || !PNU_RE.test(e.current_pnu))
      throw new Error(`${at}: current_pnu는 강남구 PNU 19자리`);
    const d = e.decision ?? null;
    const note = typeof e.note === 'string' ? e.note : '';
    if (e.kind === 'pnu') {
      if (typeof e.origin_candidate_pnu !== 'string' || !PNU_RE.test(e.origin_candidate_pnu))
        throw new Error(`${at}: origin_candidate_pnu는 강남구 PNU 19자리`);
      if (!(d === null || d === 'keep' || d === 'use_origin' || (typeof d === 'string' && PNU_RE.test(d))))
        throw new Error(`${at}: decision은 null | keep | use_origin | 강남구 PNU 19자리`);
      return {
        kind: 'pnu',
        complex_id: e.complex_id,
        current_pnu: e.current_pnu,
        origin_candidate_pnu: e.origin_candidate_pnu,
        decision: d as string | null,
        note,
      };
    }
    if (e.kind === 'link') {
      const c = Array.isArray(e.origin_candidates)
        ? e.origin_candidates.filter((x): x is string => typeof x === 'string')
        : [];
      if (c.length < 2) throw new Error(`${at}: origin_candidates는 원본 단지 id 2개 이상`);
      if (!(d === null || d === 'keep' || (typeof d === 'string' && c.includes(d))))
        throw new Error(`${at}: decision은 null | keep | origin_candidates 중 하나`);
      return {
        kind: 'link',
        complex_id: e.complex_id,
        current_pnu: e.current_pnu,
        origin_candidates: c,
        decision: d as string | null,
        note,
      };
    }
    throw new Error(`${at}: kind는 pnu | link`);
  });
}

/** 결정된 항목만 결과로(null은 빼서 지금 그대로) */
export function resolvePnuOverrides(entries: readonly PnuOverrideEntry[]): ResolvedOverride[] {
  const out: ResolvedOverride[] = [];
  for (const e of entries) {
    if (e.decision === null) continue;
    if (e.kind === 'pnu') {
      if (e.decision === 'keep') continue;
      out.push({
        complex_id: e.complex_id,
        pnu: e.decision === 'use_origin' ? e.origin_candidate_pnu : e.decision,
      });
    } else out.push({ complex_id: e.complex_id, originId: e.decision === 'keep' ? null : e.decision });
  }
  return out;
}

/** 단지 목록에 대표 PNU 결정을 적용(pnu만 바꾼다). 결정이 없는 행은 같은 객체 그대로 */
export function applyPnuOverrides<T extends { complex_id: string; pnu: string | null }>(
  rows: readonly T[],
  resolved: readonly ResolvedOverride[],
): T[] {
  const by = new Map<string, string>();
  for (const r of resolved) if (r.pnu) by.set(r.complex_id, r.pnu);
  return rows.map((r) => {
    const p = by.get(r.complex_id);
    return p ? { ...r, pnu: p } : r;
  });
}

/** 지도 연결 결정(complex_id → 원본 단지 id 또는 null=연결 안 함) */
export function forcedLinks(resolved: readonly ResolvedOverride[]): Map<string, string | null> {
  const m = new Map<string, string | null>();
  for (const r of resolved) if (r.originId !== undefined) m.set(r.complex_id, r.originId);
  return m;
}
