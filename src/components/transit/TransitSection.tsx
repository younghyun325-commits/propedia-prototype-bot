/**
 * P62 D236·D237 단지 카드 "가까운 역" 한 줄(기본 정보 바로 아래, 접힌 섹션): 머리 = 첫 역 "대치역 · 직선 420m · 걸어서 약 6분(직선 기준)",
 * 펼치면 두 번째 역·노선·고정 설명. 직선거리 ÷ 분당 80m 올림(우회 계수 없음), 기준점 = 역 가까움 칩과 같은 단지 대표점(같은 숫자).
 * 판정·충족률·목적별 순서에 쓰지 않는다(D171·D221). 역 이름은 고유명사라 글자 예산 밖(data-role="name").
 * 카드 글자 예산 7단계(D190 줄이기)면 머리에서 거리 숫자를 빼고 이름·분만(거리는 펼친 곳에 그대로).
 */
import Accordion from '../dash/Accordion';
import { TRANSIT_COPY as C } from '../../config/station';
import { transitLoader } from '../../data/loadTransit';
import type { TransitStation } from '../../data/transit';

function StationText({ s, withDistance }: { s: TransitStation; withDistance: boolean }) {
  return (
    <>
      <span data-role="name">{s.name}역</span>
      {withDistance && <> · {C.distance(s.m)}</>} · {C.minutes(s.min)}
    </>
  );
}

export default function TransitSection({ complexId, hasLocation, short = false }: { complexId: string; hasLocation: boolean; short?: boolean }) {
  const state = transitLoader.useData();
  if (!hasLocation)
    return (
      <p className="text-xs text-ink-muted" data-testid="transit-line" data-transit="no-location">
        {C.title}: {C.noLocation}
      </p>
    );
  if (state.status !== 'ready' || !state.data)
    return (
      <p className="text-xs text-ink-muted" role="status" data-testid="transit-line" data-transit={state.status}>
        {C.title}: {state.status === 'error' ? C.failed : C.loading}
      </p>
    );
  const row = state.data.complexes[complexId];
  if (!row)
    return (
      <p className="text-xs text-ink-muted" data-testid="transit-line" data-transit="no-location">
        {C.title}: {C.noLocation}
      </p>
    );
  if (row.beyond_2km || !row.stations[0])
    return (
      <p className="text-xs text-ink-muted" data-testid="transit-line" data-transit="beyond">
        {C.beyond}
      </p>
    );
  const [first, second] = row.stations;
  return (
    <Accordion
      title={C.title}
      summary={
        <span data-testid="transit-line" data-transit="ok" data-m={first!.m} data-min={first!.min}>
          <StationText s={first!} withDistance={!short} />
        </span>
      }
      testId="dash-sec-transit"
      promote
    >
      <ul className="space-y-1" data-testid="transit-list">
        {row.stations.map((s) => (
          <li key={s.station_id} data-testid="transit-station">
            <StationText s={s} withDistance />
            <span className="block text-ink-muted" data-role="name">
              {C.lineLabel(s.line)}
            </span>
          </li>
        ))}
      </ul>
      {!second && (
        <p className="text-ink-muted" data-testid="transit-second-beyond">
          {C.secondBeyond}
        </p>
      )}
      <p className="mt-1 text-ink-muted" data-testid="transit-note">
        {C.note}
      </p>
    </Accordion>
  );
}
