/**
 * 골드셋 YAML(evals/goldset/complexes.yaml) 읽기·옮기기·화면용 데이터. node 쪽(yaml 파서 사용).
 * 형식·쓰기·정확도는 src/data/goldset.ts(화면과 같이 씀).
 */
import YAML from 'yaml';
import {
  GoldsetItemSchema,
  goldsetToYaml,
  type GoldsetContext,
  type GoldsetItem,
  type GoldsetPageData,
} from '../../src/data/goldset';

export type GoldsetPick = Omit<GoldsetItem, 'human_checked' | 'note'>;

/** 새 골드셋(확인 전 = null) */
export function goldsetYaml(picked: readonly GoldsetPick[]): string {
  return goldsetToYaml(picked.map((p) => ({ ...p, human_checked: null, note: '' })));
}

/** P5.1 형식(확인 전을 false로 둔 파일)인지: 헤더에 null 설명이 없다 */
export function isLegacyGoldset(text: string): boolean {
  return !text.includes('null = 확인 전');
}

/**
 * 기존 골드셋 읽기 + (P5.1 형식이면) 메모 없는 false → null(확인 전) + 새 항목 추가.
 * 이미 있는 apt_seq는 건드리지 않는다. 추가는 전체가 maxTotal개가 될 때까지만.
 */
export function updateGoldset(
  text: string,
  additions: readonly GoldsetPick[],
  maxTotal = 60,
): { items: GoldsetItem[]; added: number; migrated: number } {
  const doc = YAML.parse(text) as { items?: unknown[] } | null;
  const legacy = isLegacyGoldset(text);
  let migrated = 0;
  const items: GoldsetItem[] = (doc?.items ?? []).map((raw) => {
    const r = raw as Record<string, unknown>;
    let checked = r.human_checked === true ? true : r.human_checked === false ? false : null;
    const note = typeof r.note === 'string' ? r.note : '';
    if (legacy && checked === false && note === '') {
      checked = null;
      migrated++;
    }
    return GoldsetItemSchema.parse({
      apt_seq: String(r.apt_seq),
      trade_name: String(r.trade_name ?? ''),
      kapt_name: String(r.kapt_name ?? ''),
      kapt_code: String(r.kapt_code),
      pnu: r.pnu === null || r.pnu === undefined ? null : String(r.pnu),
      match_method: String(r.match_method),
      trade_count: Number(r.trade_count),
      human_checked: checked,
      note,
    });
  });
  const have = new Set(items.map((i) => i.apt_seq));
  let added = 0;
  for (const a of additions) {
    if (items.length >= maxTotal) break;
    if (have.has(a.apt_seq)) continue;
    items.push({ ...a, human_checked: null, note: '' });
    have.add(a.apt_seq);
    added++;
  }
  return { items, added, migrated };
}

/** YAML 글 + 맥락(match:complexes가 만든 goldset-context.json) → /dev/goldset 화면 데이터 */
export function goldsetPageData(
  yamlText: string,
  context: readonly GoldsetContext[],
  now = new Date().toISOString(),
): GoldsetPageData {
  const { items } = updateGoldset(yamlText, []);
  const ctx = new Map(context.map((c) => [c.apt_seq, c]));
  return {
    generated_at: now,
    items: items.map((item) => ({ item, context: ctx.get(item.apt_seq) ?? null })),
  };
}

export const UNLINK_NOTE_A3 = 'A-3 규칙 변경으로 연결 해제';

/**
 * 지금 매칭 결과에서 골드셋 항목의 K-apt 연결이 사라졌거나 바뀌었으면 human_checked를 null로 되돌리고 메모를 단다.
 * 이미 같은 메모가 있으면 그대로 둔다(다시 실행해도 같은 결과).
 */
export function markUnlinked(
  items: readonly GoldsetItem[],
  currentKapt: (aptSeq: string) => string | null,
  note = UNLINK_NOTE_A3,
): { items: GoldsetItem[]; changed: string[] } {
  const changed: string[] = [];
  const out = items.map((it) => {
    if (currentKapt(it.apt_seq) === it.kapt_code) return it;
    if (it.note === note && it.human_checked === null) return it;
    changed.push(it.apt_seq);
    return { ...it, human_checked: null, note };
  });
  return { items: out, changed };
}
