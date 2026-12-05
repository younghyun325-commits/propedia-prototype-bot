/**
 * DS13 H3(D608) 홈 검색 자료 — 검색창에 처음 포커스할 때 이 묶음을 늦게 받는다(`/` 첫 묶음·홈 묶음 밖).
 * 단지 마스터는 `/list`와 같은 로더(masterLoader — 한 번 받으면 캐시, 나중에 `/list`로 가도 다시 받지 않음).
 * 고른 단지 담기(goContact)도 여기 — 저장소 묶음을 홈 첫 그림에 싣지 않으려고.
 */
import { addToCart } from '../../../domain/checkCart';
import { useAnalysisStore } from '../../../store/analysis';
import { masterLoader } from '../../listup/loadListupData';
import { searchHome, type HomeSearchRow } from './searchMatch';

export async function loadHomeSearchRows(): Promise<HomeSearchRow[]> {
  const m = await masterLoader.load();
  return m.complexes.map((r) => ({ cx_id: r.cx_id, url_id: r.url_id, name: r.name, aliases: r.aliases, dong_name: r.dong_name, type: r.type, retired: r.retired }));
}

/** 고른 단지를 확인 담기에 넣고 기존 확인 요청 1단계로(D611 — 이미 담겼거나 5곳이 찼으면 담기는 그대로) */
export function goContact(row: HomeSearchRow, navigate: (to: string) => void): void {
  const st = useAnalysisStore.getState();
  const r = addToCart(st.checkCart, { cx_id: row.cx_id, url_id: row.url_id, name: row.name, areas: [] }, new Date().toISOString());
  if (r.ok) st.setCheckCart(r.cart);
  navigate('/check/new?step=1');
}

export { searchHome };
