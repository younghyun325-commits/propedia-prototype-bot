/**
 * A07-2 F-6 주변 중개사무소. 고르는 규칙은 기존 그대로(engine/brokersNear — 단지 안 / 같은 법정동 / 인접 동(bjd-adjacency.json), D97).
 * 그중 가까운 순(직선거리, `BrokerSort` 'distance' — 거리 모르는 곳은 뒤) 최대 10곳. 줄 = 사무소 이름 · 법정동 · 직선거리 · 전화(기존 화면과 같은 tel 링크).
 * **대표자명은 보이지 않는다**(D7 — brokers.json 핵심 파일만 읽고 대표자가 든 상세 파일은 받지 않음). 사용자가 사무소를 고르게 하지 않는다(A09).
 */
import { useMemo } from 'react';
import { gangnamLoaders } from '../../../data/loadGangnam';
import { telHref } from '../../../data/brokers';
import type { MasterRow } from '../../../data/complexMaster';
import { dongNameOf } from '../../../domain/dongNames';
import { brokersNear } from '../../../engine/brokersNear';
import { COMPLEX_COPY as C } from '../complexCopy';
import { BROKERS_MAX } from '../complexView';
import SectionShell from './SectionShell';

export default function BrokersSection({ row }: { row: MasterRow }) {
  const brokers = gangnamLoaders.brokers.useData();
  const adj = gangnamLoaders.bjdAdjacency.useData();
  const near = useMemo(() => {
    if (brokers.status !== 'ready') return null;
    const r = brokersNear(
      { bjd_code: row.bjd_code, pnus: row.pnu_list, lon: row.center?.lng ?? null, lat: row.center?.lat ?? null },
      brokers.data.brokers,
      { includeAdjacent: true, adjacency: adj.status === 'ready' ? adj.data.adjacency : {}, sort: 'distance' },
    );
    return r.items.slice(0, BROKERS_MAX);
  }, [brokers, adj, row]);
  const asOf = brokers.status === 'ready' ? brokers.data.source_as_of : null;
  return (
    <SectionShell id="brokers" title={C.sec.brokers} source={`${C.brokersSource}${asOf ? ` · 기준 ${asOf}` : ''}`}>
      <p className="text-sm text-ink-sub" data-testid="brokers-sort">
        {C.brokersSort}
      </p>
      {near && near.length === 0 && <p className="text-sm text-ink-sub">{C.brokersNone}</p>}
      {near && near.length > 0 && (
        <ul className="divide-y divide-border rounded-card border border-border" data-testid="brokers-list">
          {near.map(({ broker: b, dist_m }) => {
            const tel = telHref(b.phone);
            return (
              <li key={b.id} className="space-y-0.5 px-3 py-2 text-sm" data-testid="broker-row">
                <p className="font-medium" data-role="name">
                  {b.name}
                </p>
                <p className="text-ink-sub">{C.brokersRow(dongNameOf(b.bjd_code) ?? b.bjd_code, dist_m != null ? Math.round(dist_m) : null)}</p>
                {tel && (
                  <a href={tel} className="inline-flex min-h-11 items-center underline" data-testid="broker-tel">
                    {b.phone}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-ink-muted">{C.brokersLater}</p>
    </SectionShell>
  );
}
