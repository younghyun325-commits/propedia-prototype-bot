/**
 * DS6-1 새 단지 상세 순수 규칙 — 엔진 결과(ListupItem·ExcludedItem)와 단지 마스터 줄을 읽기만 한다(다시 판정·계산하지 않음).
 *  - 주소의 단지 → 상세 대상(리스트에 남은 단지 → 빠진 단지 → 마스터 줄) · 이름·id 꺼내기.
 *  - "내 조건과 비교" 줄 · 요약 숫자 · 허가 규칙 상태는 detailCompare.ts(DS14-A D625 — 상세를 열 때만 받는 덩어리로 옮김).
 *  - 가격은 리스트 카드와 같은 글(cardPrice — 새 가격 값을 만들지 않음, 단위값 비공개 H-67). 없으면 '확인 불가 ?'.
 */
import type { MasterRow } from '../../../data/complexMaster';
import type { ExcludedItem, ListupItem } from '../../../engine/listup/types';

export type DetailTarget =
  | { kind: 'item'; item: ListupItem; row: MasterRow | undefined }
  | { kind: 'excluded'; item: ExcludedItem; row: MasterRow | undefined }
  | { kind: 'master'; row: MasterRow };

/** 주소의 url_id → 상세 대상(리스트에 남은 단지 → 빠진 단지 → 마스터 줄). 못 찾으면 null */
export function resolveDetail(urlId: string | null, items: readonly ListupItem[], excluded: readonly ExcludedItem[], rows: ReadonlyMap<string, MasterRow>): DetailTarget | null {
  if (!urlId) return null;
  const it = items.find((x) => x.url_id === urlId);
  if (it) return { kind: 'item', item: it, row: rows.get(it.cx_id) };
  const ex = excluded.find((x) => x.url_id === urlId);
  if (ex) return { kind: 'excluded', item: ex, row: rows.get(ex.cx_id) };
  for (const r of rows.values()) if (r.url_id === urlId && !r.retired) return { kind: 'master', row: r };
  return null;
}

export const targetIds = (t: DetailTarget): { cx_id: string; url_id: string; name: string; type: MasterRow['type'] } =>
  t.kind === 'master' ? { cx_id: t.row.cx_id, url_id: t.row.url_id, name: t.row.name, type: t.row.type } : { cx_id: t.item.cx_id, url_id: t.item.url_id, name: t.item.name, type: t.item.type };
