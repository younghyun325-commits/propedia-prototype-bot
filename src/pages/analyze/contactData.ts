/**
 * P18 S15~S17 공용 데이터 훅: 즐겨찾기 장소(lib/contactPlaces) + 중개사무소(brokers.json + brokers-detail.json) + 인접 동.
 * 모두 같은 출처 정적 파일(/data/...)만 받는다. 즐겨찾기·담은 목록은 요청에 싣지 않는다.
 */
import { useMemo } from 'react';
import { gangnamLoaders } from '../../data/loadGangnam';
import { mapLoaders } from '../../data/mapData';
import { mergeBrokers, type Broker } from '../../data/brokers';
import { favoritePlaces, type FavoritePlace } from '../../lib/contactPlaces';
import { useAnalysisStore } from '../../store/analysis';

export function useContactData(opts: { brokers?: boolean } = {}) {
  const wantBrokers = opts.brokers ?? true;
  const favorites = useAnalysisStore((s) => s.favorites);
  const needOffi = favorites.some((f) => f.kind === 'officetel');
  const complexes = gangnamLoaders.complexes.useData();
  const oComplexes = gangnamLoaders.officetelComplexes.useData(needOffi);
  const oBuildings = gangnamLoaders.officetels.useData(needOffi);
  const pnuOv = gangnamLoaders.pnuOverrides.useData();
  const origin = mapLoaders.originApartments.useData();
  const brokersFile = gangnamLoaders.brokers.useData(wantBrokers);
  const detail = gangnamLoaders.brokersDetail.useData(wantBrokers);
  const adjacency = gangnamLoaders.bjdAdjacency.useData(wantBrokers);

  const settled = (s: string) => s !== 'loading';
  const ready =
    complexes.status === 'ready' &&
    settled(origin.status) &&
    settled(pnuOv.status) &&
    (!needOffi || (settled(oComplexes.status) && settled(oBuildings.status))) &&
    (!wantBrokers ||
      (settled(brokersFile.status) && settled(detail.status) && settled(adjacency.status)));

  const places = useMemo((): FavoritePlace[] => {
    if (complexes.status !== 'ready') return [];
    const dongNames = new Map<string, string>();
    for (const c of complexes.data?.complexes ?? []) dongNames.set(c.bjd_code, c.dong_name);
    return favoritePlaces({
      favorites,
      origin: (origin.data?.features ?? []).map((f) => f.properties),
      complexes: complexes.data ?? null,
      oComplexes: oComplexes.data ?? null,
      oBuildings: oBuildings.data ?? null,
      overrides: pnuOv.data?.overrides ?? [],
      dongNames,
    });
  }, [favorites, complexes.status, complexes.data, origin.data, oComplexes.data, oBuildings.data, pnuOv.data]);

  const brokers = useMemo(
    (): Broker[] => mergeBrokers(brokersFile.data?.brokers ?? [], detail.data ?? null),
    [brokersFile.data, detail.data],
  );
  const brokerById = useMemo(() => new Map(brokers.map((b) => [b.id, b])), [brokers]);
  const placeByKey = useMemo(() => new Map(places.map((p) => [p.key, p])), [places]);

  return {
    ready,
    error: complexes.error ?? null,
    places,
    placeByKey,
    brokers,
    brokerById,
    brokersFile: brokersFile.data ?? null,
    brokersError: brokersFile.error ?? null,
    adjacency: adjacency.data?.adjacency ?? {},
  };
}

/** 서울부동산정보광장 중개업소 조회(등록 확인). 페이지 주소만, 검색어는 넘기지 않는다 */
export const SEOUL_LAND_BROKER_URL = 'https://land.seoul.go.kr/land/broker/brokerInfo.do';
/** 인터넷등기소(등기부등본 열람). 첫 페이지 주소만 */
export const IROS_URL = 'https://www.iros.go.kr/';
