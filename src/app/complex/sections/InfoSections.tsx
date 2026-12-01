/**
 * A07-2 F-2~F-5 상세 아래쪽 정보 섹션(교육·교통·통근·단지 정보·관리비·고시 타임라인). 값은 단지 사실 파일 그대로(D283 — 카드와 같은 파일).
 * 거리는 "직선거리"만. 모르는 값은 '확인 불가 ?' 또는 '준비 중'. 가까운 역 줄은 기존 부품(components/transit/TransitSection) 그대로.
 */
import { Link } from 'react-router-dom';
import { PROJECT_STAGES, PROJECT_KINDS, stageIndex, type ProjectKind } from '../../../domain/projectStages';
import type { MasterRow } from '../../../data/complexMaster';
import type { Fact } from '../../../engine/facts/types';
import { commuteFact, type HubFile } from '../../../engine/facts/commute';
import { bandName } from '../../listup/listView';
import { useProjects } from '../../listup/useComplexFacts';
import { APP_PATHS } from '../../copy';
import { COMPLEX_COPY as C } from '../complexCopy';
import { factOf, okFact, yearsSinceApproved } from '../complexView';
import SectionShell from './SectionShell';

const num = (f: Fact | null): number | null => (f && typeof f.value === 'number' ? f.value : null);
const str = (f: Fact | null): string | null => (f && typeof f.value === 'string' ? f.value : null);

export function EducationSection({ facts }: { facts: readonly Fact[] | null }) {
  const school = str(okFact(facts, 'edu.school.assigned'));
  const middle = str(okFact(facts, 'edu.middle.nearest'));
  const academy = num(okFact(facts, 'edu.academy.r1km'));
  const lib = str(okFact(facts, 'edu.library.nearest'));
  const asOf = factOf(facts, 'edu.school.assigned')?.as_of ?? factOf(facts, 'edu.academy.r1km')?.as_of ?? null;
  const none = !school && !middle && academy == null && !lib;
  return (
    <SectionShell id="edu" title={C.sec.edu} source={C.sourceLine('전국초중등학교위치표준데이터 · 학구도 · 서울시 학원 교습소정보 · 전국도서관표준데이터', asOf)}>
      {none ? (
        <p className="text-sm text-ink-sub">{C.eduNone}</p>
      ) : (
        <ul className="space-y-1 text-sm" data-testid="edu-list">
          <li data-testid="edu-school">{school ? C.eduSchool(school, num(okFact(facts, 'edu.school.dist_m'))) : `배정 초등학교 ${C.unknownMark}`}</li>
          <li data-testid="edu-middle">{middle ? C.eduMiddle(middle, num(okFact(facts, 'edu.middle.dist_m'))) : `가까운 중학교 ${C.unknownMark}`}</li>
          <li data-testid="edu-academy">{academy != null ? C.eduAcademy(academy) : `1km 안 학원 ${C.unknownMark}`}</li>
          <li data-testid="edu-library">{lib ? C.eduLibrary(lib, num(okFact(facts, 'edu.library.dist_m'))) : `가까운 도서관 ${C.unknownMark}`}</li>
        </ul>
      )}
      {school && <p className="text-xs text-ink-muted">{C.eduZoneNote}</p>}
    </SectionShell>
  );
}

/** 통근 한 줄(세 상태: 목적지 없음 · 자료 준비 중 · 경로 결과 있음). 결과는 commute/<hub>.json(D291·D295 — 지금은 비어 있음) */
export function CommuteLine({ cxId, hub, hubFile }: { cxId: string; hub: { id: string; name: string } | null; hubFile: HubFile | null }) {
  if (!hub)
    return (
      <p className="text-sm" data-testid="commute-line" data-state="no_hub">
        {C.commuteNoHub} ·{' '}
        <Link to={APP_PATHS.profile} className="inline-flex min-h-11 items-center text-primary-ink underline">
          {C.commuteSetHub}
        </Link>
      </p>
    );
  const f = commuteFact(cxId, hub.id, hubFile);
  const v = f.status === 'ok' && f.value && typeof f.value === 'object' ? (f.value as { minutes?: number; transfers?: number | null }) : null;
  if (!v || typeof v.minutes !== 'number')
    return (
      <p className="text-sm text-ink-sub" data-testid="commute-line" data-state="preparing">
        {C.commutePreparing(hub.name)}
      </p>
    );
  return (
    <p className="text-sm" data-testid="commute-line" data-state="ready">
      {hub.name} · {C.commuteReady(v.minutes, v.transfers ?? 0)} <span className="text-xs text-ink-muted">({C.commuteSource(f.as_of)})</span>
    </p>
  );
}

type NearStationFact = { name: string; lines: string[]; m: number };
const nearList = (f: Fact | null): NearStationFact[] | null => (f && Array.isArray(f.value) ? (f.value as unknown as NearStationFact[]) : null);

/**
 * 가장 가까운 역 한 줄 = 기존 값(transit.station.* — 리스트 조건 station_near와 같은 자료),
 * 2km 안 역 목록 = 새 값(transit.stations.r2km — 서울시 역사마스터 정보 전체 역, 가까운 순 최대 5곳, A07b D318 고침). 걷는 시간은 쓰지 않음(새 흐름은 직선거리만)
 */
function StationList({ row, facts }: { row: MasterRow; facts: readonly Fact[] | null }) {
  if (!row.center) return <p className="text-sm text-ink-sub">{C.mapNoLocation}</p>;
  if (!facts) return <p className="text-sm text-ink-sub">{C.loading}</p>;
  const nearestName = str(okFact(facts, 'transit.station.nearest'));
  const nearestM = num(okFact(facts, 'transit.station.dist_m'));
  const list = nearList(okFact(facts, 'transit.stations.r2km'));
  return (
    <div className="space-y-1">
      {nearestName && nearestM != null && nearestM <= 2000 ? (
        <p className="text-sm" data-testid="transit-nearest">
          {C.transitNearest(nearestName, nearestM)}
        </p>
      ) : (
        <p className="text-sm text-ink-sub" data-testid="transit-nearest">
          {C.transitBeyond}
        </p>
      )}
      {list === null ? (
        <p className="text-sm text-ink-sub" data-testid="transit-stations-unknown">{`2km 안 역 ${C.unknownMark}`}</p>
      ) : list.length === 0 ? (
        <p className="text-sm text-ink-sub" data-testid="transit-stations-none">
          {C.transitNone2km}
        </p>
      ) : (
        <>
          <h3 className="text-sm font-semibold">{C.transitStations(list.length)}</h3>
          <ul className="space-y-0.5 text-sm" data-testid="transit-stations">
            {list.map((s) => (
              <li key={s.name}>{C.transitStation(s.name, s.lines, s.m)}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function TransitCommuteSection({ row, facts, hub, hubFile }: { row: MasterRow; facts: readonly Fact[] | null; hub: { id: string; name: string } | null; hubFile: HubFile | null }) {
  const asOf = factOf(facts, 'transit.station.nearest')?.as_of ?? null;
  return (
    <SectionShell id="transit" title={C.sec.transit} source={C.sourceLine('서울시 지하철역 위치(OA-21232) · 직선거리', asOf)}>
      <StationList row={row} facts={facts} />
      <h3 className="text-sm font-semibold">{C.commuteTitle}</h3>
      <CommuteLine cxId={row.cx_id} hub={hub} hubFile={hubFile} />
    </SectionShell>
  );
}

/** 관리비(지금 받은 자료 0곳 → 준비 중). 자료가 생기면 기준 월·㎡당·세대당·장기수선충당금 적립요율, partial·stale 표시 */
export function FeeBlock({ facts }: { facts: readonly Fact[] | null }) {
  const perM2 = okFact(facts, 'fee.per_m2') ?? (factOf(facts, 'fee.per_m2')?.status === 'partial' || factOf(facts, 'fee.per_m2')?.status === 'stale' ? factOf(facts, 'fee.per_m2') : null);
  const asOf = str(factOf(facts, 'fee.as_of'));
  const perHh = factOf(facts, 'fee.per_household');
  const ltrf = factOf(facts, 'fee.ltrf.rate');
  const status = perM2?.status;
  return (
    <div className="space-y-1" data-testid="fee-block">
      <h3 className="text-sm font-semibold">{C.feeTitle}</h3>
      {!perM2 || num(perM2) == null ? (
        <p className="text-sm text-ink-sub" data-testid="fee-preparing">
          {C.feePreparing}
        </p>
      ) : (
        <ul className="space-y-0.5 text-sm" data-testid="fee-values" data-status={status}>
          {asOf && <li>{C.feeAsOf(asOf)}</li>}
          <li>{C.feePerM2(num(perM2)!)}</li>
          {num(perHh) != null && <li>{C.feePerHousehold(num(perHh)!)}</li>}
          {num(ltrf) != null && <li>{C.feeLtrf(num(ltrf)!)}</li>}
          {status === 'partial' && <li className="text-xs text-warn-text">{C.feePartial}</li>}
          {status === 'stale' && <li className="text-xs text-warn-text">{C.feeStale}</li>}
        </ul>
      )}
      <p className="text-xs text-ink-muted">{C.feeSource}</p>
    </div>
  );
}

export function InfoSection({ row, facts, bands, today }: { row: MasterRow; facts: readonly Fact[] | null; bands: readonly string[]; today: string }) {
  const since = yearsSinceApproved(row.approved_ym, today);
  const per = row.parking != null && row.households != null && row.households > 0 ? (Math.round((row.parking / row.households) * 100) / 100).toLocaleString('ko-KR') : null;
  const asOf = factOf(facts, 'complex.households')?.as_of ?? null;
  const dl = (k: string, v: string, id: string) => (
    <div className="flex gap-2" data-testid={id}>
      <dt className="w-24 shrink-0 text-ink-sub">{k}</dt>
      <dd className="min-w-0">{v}</dd>
    </div>
  );
  return (
    <SectionShell id="info" title={C.sec.info} source={C.sourceLine('국토교통부 공동주택 단지 정보(K-apt) · 건물 나이 자료', asOf)}>
      <dl className="space-y-1 text-sm">
        {dl(C.infoHouseholds, row.households != null ? C.households(row.households) : C.unknownMark, 'info-households')}
        {dl(C.infoApproved, row.approved_ym ? `${row.approved_ym.replace('-', '년 ')}월${since != null ? ` · ${C.sinceApproved(since)}` : ''}` : C.unknownMark, 'info-approved')}
        {dl(C.infoDongs, row.dong_count != null ? `${row.dong_count.toLocaleString('ko-KR')}동` : C.unknownMark, 'info-dongs')}
        {dl(C.infoParking, row.parking != null ? C.infoParkingValue(row.parking, per) : C.unknownMark, 'info-parking')}
        {dl(C.infoBands, bands.length ? bands.map((b) => C.infoBand(bandName(b), factOf(facts, `pub_price.${b}`)?.n ?? null)).join(' · ') : C.unknownMark, 'info-bands')}
      </dl>
      <FeeBlock facts={facts} />
    </SectionShell>
  );
}

/** 고시·사업 타임라인(사실 gosi.coverage·gosi.{사업}.stage + future-projects.json 사업 이름·원문) — 단계는 시간순 세로 목록 */
export function GosiSection({ facts }: { facts: readonly Fact[] | null }) {
  const coverage = str(factOf(facts, 'gosi.coverage'));
  const stages = (facts ?? []).filter((f) => /^gosi\.[^.]+\.stage$/.test(f.id) && f.status === 'ok');
  const projects = useProjects(stages.length > 0);
  const asOf = factOf(facts, 'gosi.coverage')?.as_of ?? null;
  return (
    <SectionShell id="gosi" title={C.sec.gosi} source={C.sourceLine('계획·사업 고시(서울시·강남구 고시 원문)', asOf)}>
      {coverage === 'out' ? (
        <p className="text-sm text-ink-sub" data-testid="gosi-state" data-state="out">
          {C.gosiOut}
        </p>
      ) : stages.length === 0 ? (
        <p className="text-sm text-ink-sub" data-testid="gosi-state" data-state="none">
          {C.gosiNone}
        </p>
      ) : (
        stages.map((g) => {
          const pid = g.id.split('.')[1]!;
          const p = projects?.find((x) => x.id === pid);
          const kind = (PROJECT_KINDS as readonly string[]).includes(String((p as { kind?: string } | undefined)?.kind)) ? ((p as unknown as { kind: ProjectKind }).kind) : null;
          const cur = String(g.value);
          const list = kind ? PROJECT_STAGES[kind] : [];
          const idx = kind ? stageIndex(kind, cur.replace(/^\d+\/\d+단계\s*/, '')) : null;
          const url = p?.sources.find((s) => s.url)?.url ?? null;
          return (
            <div key={g.id} className="space-y-1" data-testid="gosi-project" data-state="ready">
              <p className="text-sm font-medium">
                {p?.name ?? pid} · {cur}
              </p>
              {list.length > 0 && (
                <ol className="ml-1 space-y-0.5 border-l border-border pl-3 text-sm" data-testid="gosi-timeline">
                  {list.map((s, i) => (
                    <li key={s.name} aria-current={idx === i ? 'step' : undefined} className={idx === i ? 'font-semibold' : idx != null && i < idx ? 'text-ink-sub' : 'text-ink-muted'}>
                      {s.name}
                      {idx === i ? ` · ${C.gosiCurrent}` : ''}
                    </li>
                  ))}
                </ol>
              )}
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm underline" data-testid="gosi-original">
                  {C.gosiOriginal}
                </a>
              ) : (
                <p className="text-xs text-ink-muted">{C.gosiNoUrl}</p>
              )}
            </div>
          );
        })
      )}
    </SectionShell>
  );
}
