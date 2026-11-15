/**
 * P11 B-3·B-4 화면용 장소 조회: 단지 id → 넘길 지번 주소(placeForComplex). 순수 함수 + 훅.
 * 아파트 complexes.json, 오피스텔 officetels-complexes.json만 쓴다(좌표·사용자 입력 없음).
 */
import { useMemo } from 'react';
import type { Complex } from '../data/gangnam';
import type { OfficetelComplex } from '../data/officetel';
import { gangnamLoaders } from '../data/loadGangnam';
import { placeForComplex, type Place } from '../engine/placeAddress';

export const isOfficetelId = (id: string) => id.startsWith('OF-');

export function placeOfApartment(c: Pick<Complex, 'source' | 'pnu' | 'dong_name'>): Place {
  return placeForComplex({
    asset_type: 'apartment',
    source: c.source === 'kapt' ? 'kapt' : 'rtms_only',
    pnu: c.pnu ?? null,
    dong_name: c.dong_name,
  });
}

export function placeOfOfficetel(o: Pick<OfficetelComplex, 'pnu' | 'dong_name'>): Place {
  return placeForComplex({ asset_type: 'officetel', pnu: o.pnu ?? null, dong_name: o.dong_name });
}

export type PlaceLookup = (complexId: string) => Place;

export function makePlaceLookup(
  apts: readonly Pick<Complex, 'complex_id' | 'source' | 'pnu' | 'dong_name'>[],
  offis: readonly Pick<OfficetelComplex, 'officetel_id' | 'pnu' | 'dong_name'>[],
): PlaceLookup {
  const a = new Map(apts.map((c) => [c.complex_id, c]));
  const o = new Map(offis.map((c) => [c.officetel_id, c]));
  const cache = new Map<string, Place>();
  return (id) => {
    const hit = cache.get(id);
    if (hit) return hit;
    const ap = a.get(id);
    const of = o.get(id);
    const p: Place = ap
      ? placeOfApartment(ap)
      : of
        ? placeOfOfficetel(of)
        : { address: null, reason: 'no_pnu' };
    cache.set(id, p);
    return p;
  };
}

/** 화면 훅: 아파트·오피스텔 단지 목록을 읽어 조회 함수를 만든다(오피스텔은 needOffi일 때만 불러온다) */
export function usePlaceLookup(needOffi = true): PlaceLookup {
  const apts = gangnamLoaders.complexes.useData();
  const offis = gangnamLoaders.officetelComplexes.useData(needOffi);
  return useMemo(
    () => makePlaceLookup(apts.data?.complexes ?? [], offis.data?.complexes ?? []),
    [apts.data, offis.data],
  );
}
