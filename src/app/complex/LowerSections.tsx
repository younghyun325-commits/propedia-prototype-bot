/**
 * A07-2 상세 아래쪽 섹션 묶음(5~11: 규칙·교육·교통·단지 정보·고시·중개사무소·위치) — 지연 묶음(위쪽 요약·가격·살 수 있나를 먼저 그린 뒤 받는다).
 * 이 묶음이 기존 자료 스키마(gosi·brokers·persona-rules·regulations 로더)를 싣고 있어 상세 정적 묶음(상한 80·160KB, D316) 밖에 둔다.
 */
import type { MasterRow } from '../../data/complexMaster';
import type { Fact } from '../../engine/facts/types';
import type { HubFile } from '../../engine/facts/commute';
import type { ListupItem, ListupMoney, ListupResult } from '../../engine/listup/types';
import type { UseKind } from '../../store/analysis';
import RulesSection from './sections/RulesSection';
import { EducationSection, GosiSection, InfoSection, TransitCommuteSection } from './sections/InfoSections';
import BrokersSection from './sections/BrokersSection';
import LocationSection from './sections/LocationSection';

export default function LowerSections(p: {
  row: MasterRow;
  rows: ReadonlyMap<string, MasterRow>;
  item: ListupItem | null;
  facts: readonly Fact[] | null;
  use: UseKind | null;
  hub: { id: string; name: string } | null;
  hubFile: HubFile | null;
  bands: readonly string[];
  today: string;
  result: ListupResult | null;
  money: ListupMoney | null;
}) {
  const st = p.row.summary.station;
  return (
    <>
      <RulesSection row={p.row} item={p.item} facts={p.facts} use={p.use} />
      <EducationSection facts={p.facts} />
      <TransitCommuteSection row={p.row} facts={p.facts} hub={p.hub} hubFile={p.hubFile} />
      <InfoSection row={p.row} facts={p.facts} bands={p.bands} today={p.today} />
      <GosiSection facts={p.facts} />
      <BrokersSection row={p.row} />
      <LocationSection row={p.row} rows={p.rows} result={p.result} money={p.money} station={st ? `${st.name}역 · 직선거리 ${st.dist_m.toLocaleString('ko-KR')}m` : null} />
    </>
  );
}
