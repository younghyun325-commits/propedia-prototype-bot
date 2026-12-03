/**
 * /dev/map-status — 원본 지도 좌측 '상태' 탭(StatusTab)을 옮긴 개발 확인 화면(P13). 사이드바에 넣지 않고, 운영 빌드에 없다.
 * 지도 스냅샷(public/data/map)의 manifest·health와 SNAPSHOT.json 요약을 본다.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useHealth, useManifest } from '../../features/map/api/map';
import { StatusTab } from '../../features/map/panel/StatusTab';
import { mapLoaders } from '../../data/mapData';
import '../../features/map/map.css';

const qc = new QueryClient();

function Body() {
  const manifest = useManifest();
  const health = useHealth();
  const snap = mapLoaders.snapshot.useData();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">지도 데이터 상태(개발 확인)</h1>
      {snap.data && (
        <p className="text-sm text-ink-muted">
          스냅샷 {snap.data.as_of} · 원본 {snap.data.origin.repo}@{snap.data.origin.commit_short} · 추출{' '}
          {snap.data.extracted_at}
        </p>
      )}
      <div className="map-scope max-w-md rounded-card border border-border p-4 text-sm">
        {manifest.data ? (
          <StatusTab manifest={manifest.data} health={health.data} />
        ) : (
          <p>{manifest.error ? `불러오지 못했어요 (${manifest.error.message})` : '불러오는 중'}</p>
        )}
      </div>
    </div>
  );
}

export default function MapStatusPage() {
  return (
    <main className="p-8">
      <QueryClientProvider client={qc}>
        <Body />
      </QueryClientProvider>
    </main>
  );
}
