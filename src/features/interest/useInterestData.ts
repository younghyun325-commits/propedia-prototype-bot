/**
 * P43 관심 탭·흐름 카드가 같이 쓰는 자료: P18 useContactData(관심 단지 장소 = 이름·동·PNU 목록·위치 + 중개사무소 등록 정보)를 그대로 쓰고,
 * 단지마다 근처 중개사무소(engine/brokersNear — 단지 안 → 같은 법정동, 인접 동은 넣지 않음)를 "가까운 순"으로 고른다.
 * 새 자료를 받지 않는다(같은 출처 정적 파일 /data/…만, 관심 단지는 요청에 싣지 않음).
 */
import { useMemo } from 'react';
import { useContactData } from '../../pages/analyze/contactData';
import { brokersNear, type BrokersNearResult } from '../../engine/brokersNear';
import { agentsByDistance } from '../../lib/interestCopy';
import type { Broker } from '../../data/brokers';
import type { FavoritePlace } from '../../lib/contactPlaces';

export interface InterestAgents {
  items: BrokersNearResult<Broker>['items'];
  counts: BrokersNearResult<Broker>['counts'];
}

export function agentsFor(place: FavoritePlace, brokers: readonly Broker[]): InterestAgents {
  const r = brokersNear(place, brokers, { includeAdjacent: false });
  return { items: agentsByDistance(r.items), counts: r.counts };
}

export function useInterestData() {
  const d = useContactData();
  const agentsByKey = useMemo(() => {
    const m = new Map<string, InterestAgents>();
    if (!d.ready || !d.brokersFile || d.brokersFile.status !== 'ok') return m;
    for (const p of d.places) if (p.kind !== 'parcel') m.set(p.key, agentsFor(p, d.brokers));
    return m;
  }, [d.ready, d.brokersFile, d.places, d.brokers]);
  const brokersReady = d.ready && !!d.brokersFile && d.brokersFile.status === 'ok';
  return { ...d, agentsByKey, brokersReady };
}
