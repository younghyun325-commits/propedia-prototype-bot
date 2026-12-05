/**
 * DS12-B B3(D591) 상세 "내 조건과 비교" 줄 = 조건 줄 + 그 주제의 정보(옛 따로 박스) — 순수 규칙.
 *  - 조건 줄: 교육(초등학교 거리·학원 수) → 교육 박스, 교통(역 거리·자주 가는 곳) → 교통 박스, 지은 해·세대 수·관리비 → 단지 정보,
 *    다시 짓는 계획 → 개발 계획, 허가 여부·구청 허가 → 규제(토지거래허가구역 + 이 땅에 걸린 구역).
 *  - 조건이 아니면 맨 아래에 "개발 계획"(사업 자료가 있을 때)·규제 줄을 더하고, 남은 정보는 "그 밖의 정보" 한 줄로.
 *  - 한 주제는 한 줄에만(먼저 나온 줄). 결과 글은 엔진 결과·리스트 이유 표 그대로(새 숫자 없음).
 */
import type { StatusKind } from '../../../ui/tokens';
import type { ComplexFactsFile } from '../../../engine/facts/types';
import type { MasterRow } from '../../../data/complexMaster';
import { plainDetail as D } from '../../../copy/plainDetail';
import { plainList as L } from '../../../copy/plainList';
import { plainGroups as G } from '../../../copy/plainGroups';
import { hasPermit } from './listV2Model';
import type { CmpRow } from './detailCompare';
import type { DetailSection } from './detailSections';

export interface Topic {
  key: string;
  label: string;
  /** 조건 판정(조건이 아닌 줄은 null — 기호 없음) */
  state: StatusKind | null;
  /** 굵은 결과 글(없으면 "자세히"만) */
  result: string | null;
  /** 펼친 곳 맨 위 한 줄(안 맞는 까닭) */
  why?: string;
  /** 빨강 글(토지거래허가구역) */
  danger?: boolean;
  parts: DetailSection[];
}

const PART_OF: Readonly<Record<string, DetailSection>> = {
  school_near: 'edu',
  academy: 'edu',
  station_near: 'transit',
  commute: 'transit',
  redevelopment: 'redev',
  large_complex: 'info',
  newish: 'info',
  fee_level: 'info',
  permit: 'zoning',
  outside_land_permit: 'zoning',
};
/** "그 밖의 정보"에 모을 구역(순서 = 상세 구역 순서) */
// "내 AI에게 묻기" 작은 링크도 여기(첫 화면 글을 절반 이하로 — S11 규칙)
const OTHER_PARTS: readonly DetailSection[] = ['life', 'edu', 'transit', 'info', 'official', 'brokers', 'where', 'layers', 'check', 'ai'];

const condCopy = (key: string) => (L.cond as Record<string, { ok: string; no: string; name: string } | undefined>)[key];

export function resultOf(r: CmpRow): string {
  if (r.key === 'budget' && r.state === 'no') return G.budgetOver;
  if (r.state === 'no') return r.why ?? D.state.no;
  if (r.state === 'unknown') return D.unknownMark;
  return condCopy(r.key)?.ok ?? D.state.ok;
}

export function topicRows(rows: readonly CmpRow[], row: MasterRow | undefined, facts: Pick<ComplexFactsFile, 'facts'> | null): Topic[] {
  const used = new Set<DetailSection>();
  const out: Topic[] = [];
  for (const r of rows) {
    const p = PART_OF[r.key];
    const parts = p && !used.has(p) ? [p] : [];
    for (const x of parts) used.add(x);
    out.push({
      key: r.key,
      label: r.label ?? D.cmp[r.key as keyof typeof D.cmp] ?? r.key,
      state: r.state,
      result: resultOf(r),
      why: r.state === 'no' ? r.why : undefined,
      danger: p === 'zoning' && r.state === 'no',
      parts,
    });
  }
  const hasRedev = !!facts?.facts.some((x) => x.id === 'redev.self' || x.id === 'redev.near');
  if (!used.has('redev') && hasRedev) {
    const b = row?.summary.redev_badge;
    used.add('redev');
    out.push({ key: 'plan', label: G.planTitle, state: null, result: b ? L.redevBadge(b.kind, b.stage) : G.planNoSelf, parts: ['redev'] });
  }
  if (!used.has('zoning')) {
    const permit = hasPermit(row);
    used.add('zoning');
    // 줄 이름은 쉬운 말 "규제"(전문 용어 "토지거래허가구역"은 펼친 안 제목에만 — 글 검사 규칙)
    out.push({ key: 'reg', label: G.regTitle, state: null, result: permit ? G.permitIn : G.regOut, danger: permit, parts: ['zoning'] });
  }
  const rest = OTHER_PARTS.filter((p) => !used.has(p));
  if (rest.length) out.push({ key: 'other', label: G.otherTitle, state: null, result: null, parts: rest });
  return out;
}
