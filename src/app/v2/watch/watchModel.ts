/**
 * DS6-3 찜(`/watch`) 순수 규칙 — 찜 목록(store `favorites`, P14 v5 칸 그대로 — 저장 v19 바꾸지 않음)을 단지 마스터·엔진 결과와 맞춰 줄로.
 * 단지·오피스텔 찜만(필지 찜은 옛 지도 화면 것이라 여기서 보이지 않음). 마스터에서 사라졌거나(retired 포함) 못 찾은 단지는 gone(지울 수 있음).
 */
import type { MasterRow } from '../../../data/complexMaster';
import type { ExcludedItem, ListupItem } from '../../../engine/listup/types';
import type { Favorite } from '../../../store/favorites';

export interface WatchRow {
  fav: Favorite;
  row: MasterRow | null;
  item: ListupItem | null;
  excluded: ExcludedItem | null;
  gone: boolean;
}

export function watchRows(favorites: readonly Favorite[], rows: ReadonlyMap<string, MasterRow> | null, items: readonly ListupItem[], excluded: readonly ExcludedItem[]): WatchRow[] {
  return [...favorites]
    .filter((f) => f.kind === 'complex' || f.kind === 'officetel')
    .sort((a, b) => a.order - b.order)
    .map((fav) => {
      const r = rows?.get(fav.id) ?? null;
      const live = r && !r.retired ? r : null;
      return {
        fav,
        row: live,
        item: live ? (items.find((x) => x.cx_id === fav.id) ?? null) : null,
        excluded: live ? (excluded.find((x) => x.cx_id === fav.id) ?? null) : null,
        // 자료를 받은 뒤에만 gone을 정한다(받는 동안은 그대로 둠)
        gone: rows !== null && !live,
      };
    });
}
