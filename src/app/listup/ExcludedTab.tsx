/** A05-1 빠진 단지 보기 자리 — A05-2에서 이유별 목록을 채운다 */
import type { MasterRow } from '../../data/complexMaster';
import type { Regulation } from '../../data/regulations';
import type { ListupMoney, ListupResult } from '../../engine/listup/types';
import type { ListTab } from './defaultTab';
import type { ListQuery } from './listView';
import { LIST_COPY as C } from './listCopy';

export default function ExcludedTab({ setQ }: { result: ListupResult; tab: ListTab; rows: ReadonlyMap<string, MasterRow>; q: ListQuery; setQ: (p: Partial<ListQuery>, push?: boolean) => void; landPermit: Regulation | null; money: ListupMoney | null }) {
  return (
    <div className="space-y-2 text-sm" data-testid="excluded-tab">
      <p>{C.whyExcluded}</p>
      <button type="button" className="inline-flex min-h-11 items-center underline" onClick={() => setQ({ view: 'list' })}>
        {C.change}
      </button>
    </div>
  );
}
