/**
 * DS5-4 B 상세 "개발 계획" 박스 순수 규칙 — 단지 사실 파일(redev.self · redev.near)을 **읽기만** 한다(D283).
 *  - self: 이 단지의 사업(맨 위) — 종류·쉬운 단계·그 단계 날짜·8칸 막대 자리·공식 자료 주소(허용 도메인만)
 *  - near: 1km 안 다른 사업 줄(가까운 순 최대 3 — 이 단지 사업이 있으면 2줄 보이고 나머지는 `자세히`)
 *  - 사실이 없으면(옛 사실 파일) 박스를 만들지 않는다. 단지 점이 없으면 근처 줄은 '확인 불가 ?'.
 */
import type { ComplexFactsFile } from '../../../engine/facts/types';
import { plainZoning as Z, asOfMonth, sourceLabels } from '../../../copy/plainZoning';
import { REDEV_BAR } from '../../../domain/redevelopmentStages';
import { isOfficialUrl } from '../../../domain/officialUrl';
import type { RedevFactNear, RedevFactSelf } from '../../../data/redev';
import type { InfoLine } from './infoBoxes';

export interface RedevView {
  self: {
    headline: string;
    stage: string | null;
    stageCode: string | null;
    stageLine: string;
    bar: number | null;
    explain: readonly [string, string] | null;
    url: string | null;
    /** DS10 S8(D536) 사업 이름(미래 모습 자료 찾기 · DS12-C C1 패널 열기 단추 글) */
    name: string;
    /** DS12-C C1(D598) 사업 id(개발 계획 패널) */
    id: string;
  } | null;
  /** 근처 줄(이름은 data-role="name"으로 따로) */
  near: (InfoLine & { name: string; url: string | null; id: string })[];
  /** 근처 줄이 없을 때 한 줄(1km 안에 없음 · 위치를 몰라 확인 불가) */
  empty: string | null;
  source: string;
  barSteps: number;
}

type Facts = Pick<ComplexFactsFile, 'facts'>;

export function redevView(facts: Facts | null): RedevView | null {
  const fSelf = facts?.facts.find((x) => x.id === 'redev.self');
  const fNear = facts?.facts.find((x) => x.id === 'redev.near');
  if (!fSelf && !fNear) return null;
  const s = (fSelf?.value ?? null) as RedevFactSelf | null;
  const near = Array.isArray(fNear?.value) ? (fNear!.value as unknown as RedevFactNear[]) : null;
  const at = (fSelf?.as_of ?? fNear?.as_of ?? null) as string | null;
  const when = asOfMonth(at);
  return {
    self:
      s && typeof s.name === 'string'
        ? {
            headline: Z.redev.self(s.kind),
            stage: s.stage,
            stageCode: s.stage_code,
            stageLine: s.stage ? Z.redev.stageValue(s.stage, s.date) : Z.redev.stageUnknown,
            bar: s.stage && typeof s.bar === 'number' ? s.bar : null,
            explain: s.stage_code ? (Z.redevStageExplain[s.stage_code] ?? null) : null,
            url: isOfficialUrl(s.url) ? s.url : null,
            name: s.name,
            id: s.id,
          }
        : null,
    near: (near ?? []).map((n, i) => ({ key: `near-${i}`, label: null, name: n.name, value: Z.redev.near(n.kind, n.stage, n.m), url: isOfficialUrl(n.url) ? n.url! : null, id: n.id })),
    empty: near === null ? Z.redev.noPoint : near.length === 0 ? (s && typeof s.name === 'string' ? Z.redev.noneOther : Z.redev.none) : null,
    source: when ? `${sourceLabels.redev.name} · ${when}` : sourceLabels.redev.name,
    barSteps: REDEV_BAR.length,
  };
}
